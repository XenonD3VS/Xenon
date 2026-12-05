-- ============================================================================
--  Xenon Phone – server core
-- ============================================================================

Phone = {
    players = {},   -- src -> session
    numbers = {},   -- number -> src
    callbacks = {},
    latent = {},
    duty = {},      -- src -> { companyId = true }
}

local RES = GetCurrentResourceName()

-- ------------------------------------------------------------------ helpers
function Phone.Callback(name, fn, latent)
    Phone.callbacks[name] = fn
    if latent then Phone.latent[name] = true end
end

function Phone.Push(src, event, payload)
    if not src then return end
    TriggerClientEvent('xphone:client:push', src, event, payload)
end

function Phone.PushNumber(number, event, payload)
    local src = Phone.numbers[number]
    if src then Phone.Push(src, event, payload) end
    return src
end

function Phone.Get(src) return Phone.players[src] end
function Phone.GetSource(number) return Phone.numbers[XPhone.CleanNumber(number)] end

function Phone.Now() return os.time() end

-- Config.Services (keyed by id, advanced_phone format) -> ordered list Config.Companies
local function buildCompanies()
    local catOrder = {}
    for i, cat in ipairs(Config.ServiceCategories or {}) do catOrder[cat.id] = i end
    local list = {}
    for id, svc in pairs(Config.Services or {}) do
        if type(svc) == 'table' and (svc.label or svc.name) then
            local jobs = svc.jobs or (svc.job and { svc.job }) or {}
            local number = svc.number and tostring(svc.number) or nil
            local dial = XPhone.CleanNumber(number)
            if dial == '' then dial = nil end
            local category = svc.category
            if not catOrder[category] then
                category = (svc.app == 'police' or svc.app == 'ems' or svc.app == 'lsfd') and 'emergency' or 'business'
                if not catOrder[category] then category = (Config.ServiceCategories or {})[1] and Config.ServiceCategories[1].id or 'business' end
            end
            list[#list + 1] = {
                id = id, name = svc.label or svc.name, description = svc.description,
                number = number, dial = dial,
                color = svc.color or '#0a84ff', icon = svc.icon or 'services',
                jobs = jobs, job = jobs[1],
                canCall = svc.calls ~= false and dial ~= nil, canMessage = svc.sms ~= false, staff = svc.staff ~= false,
                anonymous = svc.allowAnonymous, category = category, presets = svc.presets or {},
                address = svc.address, location = svc.location, grades = svc.grades, bossRanks = svc.bossRanks,
            }
        end
    end
    table.sort(list, function(a, b)
        local ca, cb = catOrder[a.category] or 99, catOrder[b.category] or 99
        if ca ~= cb then return ca < cb end
        local na, nb = tonumber(a.dial or '') or math.huge, tonumber(b.dial or '') or math.huge
        if na ~= nb then return na < nb end
        return a.name < b.name
    end)
    Config.Companies = list
end
buildCompanies()

function Phone.IsCompanyNumber(number)
    number = XPhone.CleanNumber(number)
    if not number or number == '' then return nil end
    for _, c in ipairs(Config.Companies) do
        if c.dial == number then return c end
    end
end

function Phone.HasCompanyJob(c, jobName)
    if not jobName then return false end
    for _, j in ipairs(c.jobs or {}) do if j == jobName then return true end end
    return false
end

function Phone.GetCompany(id)
    for _, c in ipairs(Config.Companies) do
        if c.id == id then return c end
    end
end

-- display name of `number` as seen by `viewer` (contact name, else formatted number)
function Phone.DisplayName(viewer, number)
    if not number then return '' end
    local contact = DB.FindOne('phone_contacts', { owner = viewer, number = number })
    if contact then return contact.name end
    return XPhone.FormatNumber(number)
end

-- small salted string hash (fnv-1a 32) – good enough for game accounts
function Phone.Hash(str)
    str = 'xphone$' .. tostring(str)
    local h = 2166136261
    for i = 1, #str do
        h = h ~ str:byte(i)
        h = (h * 16777619) & 0xffffffff
    end
    return ('%08x'):format(h) .. ('%x'):format(#str)
end

-- ------------------------------------------------------------ notifications
-- data = { app, title, content, data, persist (default true), sound (default true) }
function Phone.Notify(number, data)
    number = XPhone.CleanNumber(number)
    if not number then return end
    local notif = {
        app = data.app or 'system',
        title = XPhone.Limit(data.title or '', 120) or '',
        content = XPhone.Limit(data.content or '', 500) or '',
        data = data.data,
        created_at = Phone.Now(),
    }
    if data.persist ~= false then
        notif.owner = number
        notif.id = DB.Insert('phone_notifications', notif)
        notif.owner = nil
        local max = Config.Notifications.Max or 60
        local count = DB.Count('phone_notifications', { owner = number })
        if count > max then
            local old = DB.Find('phone_notifications', { owner = number }, { order = { 'created_at', 'asc' }, limit = count - max })
            local ids = {}
            for i, r in ipairs(old) do ids[i] = r.id end
            DB.Delete('phone_notifications', { id = DB.IN(ids) })
        end
    end
    notif.silent = data.sound == false
    notif.icon = data.icon
    Phone.PushNumber(number, 'notification', notif)
end

-- ----------------------------------------------------------- phone numbers
local function generateNumber()
    local prefixes = Config.PhoneNumber.Prefixes
    for _ = 1, 200 do
        local n = prefixes[math.random(#prefixes)]
        for _ = 1, Config.PhoneNumber.Length do n = n .. math.random(0, 9) end
        if not Phone.IsCompanyNumber(n) and not DB.FindOne('phone_phones', { number = n }) then
            return n
        end
    end
    error('[' .. XPhone.Tag .. '] could not generate a free phone number, add more prefixes')
end

local function slug(str)
    str = tostring(str or ''):lower()
    local map = { ['á']='a',['č']='c',['ď']='d',['é']='e',['ě']='e',['í']='i',['ň']='n',['ó']='o',['ř']='r',['š']='s',['ť']='t',['ú']='u',['ů']='u',['ý']='y',['ž']='z' }
    for k, v in pairs(map) do str = str:gsub(k, v) end
    str = str:gsub('%s+', '.'):gsub('[^%w%.]', ''):gsub('%.+', '.'):gsub('^%.', ''):gsub('%.$', '')
    if str == '' then str = 'user' end
    return str:sub(1, 24)
end

function Phone.CreateEmail(name)
    local base = slug(name)
    local email = base .. '@' .. Config.Mail.Domain
    local i = 1
    while DB.FindOne('phone_phones', { email = email }) do
        i = i + 1
        email = base .. i .. '@' .. Config.Mail.Domain
    end
    return email
end

-- ------------------------------------------------------------------ settings
local function defaultLayout()
    local apps = {}
    local dock = {}
    for _, a in ipairs(Config.Apps.Dock) do dock[a] = true end
    for _, a in ipairs(Config.Apps.Default) do
        if not dock[a] then apps[#apps + 1] = a end
    end
    return { apps }
end

function Phone.DefaultSettings()
    return {
        setupDone = not Config.SetupScreen,
        darkMode = Config.DefaultDarkMode,
        wallpaper = Config.DefaultWallpaper,
        frameColor = Config.FrameColor,
        ringtone = 'ripple',
        notificationTone = 'chime',
        volume = 0.6,
        silent = false,
        dnd = false,
        airplane = false,
        wifi = true,
        bluetooth = true,
        brightness = 1.0,
        passcode = false,
        faceId = true,
        lowPower = false,
        batteryPercent = true,
        layout = defaultLayout(),
        dock = Config.Apps.Dock,
        installed = {},
        disabledNotifications = {},
        accounts = {},
        blocked = {},
        worldClocks = { 'Europe/Prague', 'America/Los_Angeles', 'Asia/Tokyo' },
        alarms = {},
        places = {},
        callsClearedAt = 0,
        callsSeenAt = 0,
    }
end

local function mergeDefaults(settings)
    settings = type(settings) == 'table' and settings or {}
    for k, v in pairs(Phone.DefaultSettings()) do
        if settings[k] == nil then settings[k] = v end
    end
    return settings
end

function Phone.SaveSettings(src)
    local p = Phone.players[src]
    if not p then return end
    DB.Update('phone_phones', { id = p.id }, { settings = p.settings })
end

-- -------------------------------------------------------------- app access
function Phone.AvailableApps(src)
    local list = {}
    local function allowed(app)
        local ace = Config.Apps.Ace[app]
        return not ace or IsPlayerAceAllowed(src, ace)
    end
    for _, a in ipairs(Config.Apps.Default) do
        if allowed(a) then list[#list + 1] = { id = a, default = true } end
    end
    for _, a in ipairs(Config.Apps.Store) do
        if allowed(a) then list[#list + 1] = { id = a, default = false } end
    end
    return list
end

-- Phone.CompaniesFor(src) lives in server/apps/services.lua

-- --------------------------------------------------------------- load phone
local function loadPhone(src)
    local identifier = Bridge.GetIdentifier(src)
    -- with a framework the phone belongs to the character: wait until it is selected
    if not identifier then return nil, Bridge.Framework() and 'not_loaded' or 'no_identifier' end

    local row = DB.FindOne('phone_phones', { identifier = identifier })
    if not row then
        local name = Bridge.GetName(src)
        local number = generateNumber()
        local id = DB.Insert('phone_phones', {
            identifier = identifier,
            number = number,
            name = name,
            email = Config.Mail.AutoCreate and Phone.CreateEmail(name) or nil,
            balance = Config.Wallet.StartingBalance,
            battery = 100,
            settings = Phone.DefaultSettings(),
            created_at = Phone.Now(),
        })
        row = DB.FindOne('phone_phones', { id = id })
        print('^2[' .. XPhone.Tag .. ']^7 ' .. L('new_phone', name, XPhone.FormatNumber(number)))
        if Config.Wallet.StartingBalance > 0 and Bridge.BankProvider() == 'phone' then
            DB.Insert('phone_transactions', { number = number, amount = Config.Wallet.StartingBalance, label = L('welcome_bonus'), counterparty = Config.Wallet.CardName })
        end
    end
    row.settings = mergeDefaults(row.settings)
    return row
end

local function badges(p)
    local b = {}
    local members = DB.Find('phone_conversation_members', { number = p.number, hidden = false })
    local unread = 0
    for _, m in ipairs(members) do unread = unread + (m.unread or 0) end
    b.messages = unread
    if p.email then
        b.mail = DB.Count('phone_mails', { owner = p.email, box = 'inbox', is_read = false })
    end
    b.phone = DB.Count('phone_calls', { callee = p.number, status = 'missed', created_at = DB.GT(p.settings.callsSeenAt or 0) })
    return b
end

Phone.Callback('phone:load', function(src)
    if not DB.ready then return { error = 'not_ready' } end
    local row, err = loadPhone(src)
    if not row then return { error = err } end

    local old = Phone.players[src]
    if old and old.number ~= row.number then Phone.numbers[old.number] = nil end

    local p = {
        src = src,
        id = row.id,
        identifier = row.identifier,
        number = row.number,
        name = row.name,
        email = row.email,
        settings = row.settings,
        battery = Config.Battery.Enabled and (row.battery or 100) or 100,
        signal = 4,
        open = false,
    }
    Phone.players[src] = p
    Phone.numbers[p.number] = src
    Player(src).state:set('phoneNumber', p.number, true)
    DB.Update('phone_phones', { id = p.id }, { last_seen = Phone.Now() })

    -- jobs / ACE / employee table -> companies the player works for (+ duty)
    Phone.RefreshMembership(src)

    local notifications = DB.Find('phone_notifications', { owner = p.number }, { order = { 'created_at', 'desc' }, limit = Config.Notifications.Max })
    for _, n in ipairs(notifications) do n.owner = nil end

    return {
        number = p.number,
        name = p.name,
        email = p.email,
        battery = p.battery,
        settings = p.settings,
        contacts = DB.Find('phone_contacts', { owner = p.number }, { order = { 'name', 'asc' } }),
        notifications = notifications,
        badges = badges(p),
        apps = Phone.AvailableApps(src),
        companies = Phone.CompaniesFor(src),
        serverTime = Phone.Now(),
        hasItem = Bridge.HasPhoneItem(src),
    }
end)

Phone.Callback('phone:hasItem', function(src)
    return Bridge.HasPhoneItem(src)
end)

Phone.Callback('settings:save', function(src, data, p)
    if type(data) ~= 'table' then return false end
    local encoded = json.encode(data)
    if #encoded > 64000 then return false end
    for k, v in pairs(data) do
        if k ~= 'accounts' then p.settings[k] = v end -- accounts are managed server side
    end
    Phone.SaveSettings(src)
    return true
end)

Phone.Callback('phone:setName', function(src, data, p)
    local name = XPhone.Limit(data.name, 48)
    if not name or name == '' then return false end
    p.name = name
    local changes = { name = name }
    if Config.Mail.AutoCreate and data.updateEmail and p.email then
        -- regenerate the e-mail during the setup screen so it matches the chosen name
        local mails = DB.Count('phone_mails', { owner = p.email })
        if mails == 0 then
            p.email = Phone.CreateEmail(name)
            changes.email = p.email
        end
    end
    DB.Update('phone_phones', { id = p.id }, changes)
    -- the employee lists show the new name too
    Phone.RefreshMembership(src)
    return { name = p.name, email = p.email }
end)

-- with Config.Battery.Enabled = false a phone never runs flat
function Phone.HasBattery(p)
    if not Config.Battery.Enabled then return true end
    return (p and p.battery or 100) > 0
end

Phone.Callback('phone:state', function(src, data, p)
    if type(data.battery) == 'number' and Config.Battery.Enabled then
        p.battery = XPhone.Clamp(math.floor(data.battery), 0, 100)
    end
    if type(data.signal) == 'number' then p.signal = data.signal end
    if data.open ~= nil then p.open = data.open == true end
    return true
end)

Phone.Callback('notifications:clear', function(src, data, p)
    if data and data.id then
        DB.Delete('phone_notifications', { owner = p.number, id = data.id })
    elseif data and data.app then
        DB.Delete('phone_notifications', { owner = p.number, app = data.app })
    else
        DB.Delete('phone_notifications', { owner = p.number })
    end
    return true
end)

Phone.Callback('phone:badges', function(src, data, p)
    return badges(p)
end)

Phone.Callback('phone:companies', function(src)
    return Phone.CompaniesFor(src)
end)

-- --------------------------------------------------------- callback router
local rate = {}

RegisterNetEvent('xphone:server:cb', function(reqId, name, data)
    local src = source
    local now = GetGameTimer()
    local r = rate[src]
    if not r or now - r.t > 1000 then
        r = { t = now, n = 0 }
        rate[src] = r
    end
    r.n = r.n + 1
    if r.n > 40 then
        TriggerClientEvent('xphone:client:cbr', src, reqId, { error = 'rate_limited' })
        return
    end

    local fn = Phone.callbacks[name]
    local p = Phone.players[src]
    local result
    if not fn then
        result = { error = 'unknown_callback' }
    elseif not p and name ~= 'phone:load' then
        result = { error = 'not_loaded' }
    else
        local ok, res = pcall(fn, src, type(data) == 'table' and data or {}, p)
        if ok then
            result = res
        else
            print(('^1[' .. XPhone.Tag .. '] callback %s:^7 %s'):format(name, tostring(res)))
            result = { error = 'server_error' }
        end
    end
    if result == nil then result = false end

    if Phone.latent[name] then
        TriggerLatentClientEvent('xphone:client:cbr', src, 400000, reqId, result)
    else
        TriggerClientEvent('xphone:client:cbr', src, reqId, result)
    end
end)

-- ---------------------------------------------------------------- lifecycle
local dropHandlers = {}
function Phone.OnDrop(fn) dropHandlers[#dropHandlers + 1] = fn end

-- ends the phone session of `src` (player left, or switched character)
function Phone.Unload(src)
    local p = Phone.players[src]
    for _, fn in ipairs(dropHandlers) do pcall(fn, src, p) end
    if p then
        DB.Update('phone_phones', { id = p.id }, { battery = p.battery, last_seen = Phone.Now() })
        if Phone.numbers[p.number] == src then Phone.numbers[p.number] = nil end
    end
    Phone.players[src] = nil
    Phone.duty[src] = nil
    rate[src] = nil
end

AddEventHandler('playerDropped', function()
    Phone.Unload(source)
end)

-- multicharacter: the phone follows the selected character (ESX identifier / QBCore citizenid)
local function characterLoaded(src)
    src = tonumber(src)
    if not src or src <= 0 then return end
    local p = Phone.players[src]
    if p and p.identifier == Bridge.GetIdentifier(src) then return end
    if p then Phone.Unload(src) end
    Phone.Push(src, 'reload')
end
local function characterUnloaded(src)
    src = tonumber(src)
    if not src or not Phone.players[src] then return end
    Phone.Unload(src)
    Phone.Push(src, 'unload')
end
AddEventHandler('esx:playerLoaded', function(src) characterLoaded(src) end)
AddEventHandler('esx:playerLogout', function(src) characterUnloaded(src) end)
AddEventHandler('QBCore:Server:PlayerLoaded', function(player)
    characterLoaded(type(player) == 'table' and player.PlayerData and player.PlayerData.source or player)
end)
AddEventHandler('QBCore:Server:OnPlayerUnload', function(src) characterUnloaded(src) end)

CreateThread(function()
    math.randomseed(os.time())
    DB.Init()

    -- housekeeping: old notifications / ads
    while true do
        local now = Phone.Now()
        if Config.Notifications.DeleteAfterHours then
            DB.Delete('phone_notifications', { created_at = DB.LT(now - Config.Notifications.DeleteAfterHours * 3600) })
        end
        if Config.Ads.DeleteAfterHours then
            DB.Delete('phone_ads', { created_at = DB.LT(now - Config.Ads.DeleteAfterHours * 3600) })
        end
        Wait(30 * 60 * 1000)
    end
end)

-- --------------------------------------------------------------- commands
RegisterCommand('phonenumber', function(src)
    local p = Phone.players[src]
    if not p then return end
    TriggerClientEvent('chat:addMessage', src, { args = { L('cmd_phone'), L('cmd_your_number', XPhone.FormatNumber(p.number)) } })
end, false)

local function isAdmin(src)
    return src == 0 or IsPlayerAceAllowed(src, Config.AdminAce)
end

local function reply(src, msg)
    if src == 0 then print('[' .. GetCurrentResourceName() .. '] ' .. msg) else
        TriggerClientEvent('chat:addMessage', src, { args = { L('cmd_phone'), msg } })
    end
end

-- moves everything that belongs to the number of `src` to `number`
function Phone.ChangeNumber(src, number)
    local p = Phone.players[src]
    if not p or not number then return false end
    local old = p.number
    DB.Update('phone_phones', { id = p.id }, { number = number })
    for _, t in ipairs({ { 'phone_contacts', 'owner' }, { 'phone_photos', 'owner' }, { 'phone_notes', 'owner' }, { 'phone_notifications', 'owner' },
        { 'phone_conversation_members', 'number' }, { 'phone_transactions', 'number' }, { 'phone_crypto', 'number' },
        { 'phone_social_accounts', 'owner' }, { 'phone_flame_profiles', 'owner' }, { 'phone_ads', 'owner' }, { 'phone_shadow_members', 'number' },
        { 'phone_company_employees', 'number' }, { 'phone_company_threads', 'number' } }) do
        if Schema[t[1]] then DB.Update(t[1], { [t[2]] = old }, { [t[2]] = number }) end
    end
    Phone.numbers[old] = nil
    p.number = number
    Phone.numbers[number] = src
    Player(src).state:set('phoneNumber', number, true)
    Phone.Push(src, 'reload', {})
    return true
end

RegisterCommand('phonesetnumber', function(src, args)
    if not isAdmin(src) then return end
    local target, number = tonumber(args[1]), XPhone.CleanNumber(args[2])
    local p = target and Phone.players[target]
    if not p or not number or #number < 3 then return reply(src, L('cmd_usage_number')) end
    if DB.FindOne('phone_phones', { number = number }) or Phone.IsCompanyNumber(number) then return reply(src, L('cmd_number_taken')) end
    Phone.ChangeNumber(target, number)
    reply(src, L('cmd_number_set', XPhone.FormatNumber(number)))
end, false)

-- ---------------------------------------------------- inventory items
-- SIM card: a new phone number (the item is used up)
Phone.Callback('phone:useSim', function(src, data, p)
    if not Bridge.HasPhoneItem(src) then return { error = 'no_phone' } end
    if not Bridge.RemoveItem(src, Config.Item.Sim or 'phone_sim', tonumber(data.slot)) then return { error = 'no_item' } end
    local number = generateNumber()
    Phone.ChangeNumber(src, number)
    return { number = number }
end)

-- power bank: charges the phone to 100 % (the item is used up)
Phone.Callback('phone:usePowerbank', function(src, data, p)
    if not Bridge.HasPhoneItem(src) then return { error = 'no_phone' } end
    if not Config.Battery.Enabled then return { error = 'battery_disabled' } end
    if not Bridge.RemoveItem(src, Config.Item.Powerbank or 'powerbank', tonumber(data.slot)) then return { error = 'no_item' } end
    p.battery = 100
    DB.Update('phone_phones', { id = p.id }, { battery = 100 })
    return { battery = 100 }
end)

RegisterCommand('phonemoney', function(src, args)
    if not isAdmin(src) then return end
    local target, amount = tonumber(args[1]), tonumber(args[2])
    local p = target and Phone.players[target]
    if not p or not amount then return reply(src, L('cmd_usage_money')) end
    amount = math.floor(amount)
    if amount >= 0 then Bridge.AddMoney(p.number, target, amount, 'admin') else Bridge.RemoveMoney(p.number, target, -amount, 'admin') end
    DB.Insert('phone_transactions', { number = p.number, amount = amount, label = amount >= 0 and L('deposit') or L('withdrawal'), counterparty = Config.Wallet.CardName })
    Phone.Push(target, 'wallet:update', { balance = Bridge.GetBalance(p.number, target) })
    reply(src, L('cmd_done'))
end, false)

RegisterCommand('phonebattery', function(src, args)
    if not isAdmin(src) or not Config.Battery.Enabled then return end
    local target, value = tonumber(args[1]) or src, tonumber(args[2]) or 100
    if not Phone.players[target] then return end
    TriggerClientEvent('xphone:client:setBattery', target, value)
end, false)

print('^2[' .. XPhone.Tag .. ']^7 ' .. L('loaded', GetResourceMetadata(RES, 'version', 0) or '?'))
