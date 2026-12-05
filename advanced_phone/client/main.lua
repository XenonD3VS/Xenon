-- ============================================================================
--  Xenon Phone – client core (state, open/close, prop + animations)
-- ============================================================================

Phone = {
    open = false,
    loaded = false,
    nuiReady = false,
    focus = true,
    typing = false,
    inCall = false,
    callActive = false,
    camera = false,
    battery = 100,
    charging = false,
    dead = false,
    signal = 4,
    settings = {},
    number = nil,
}

local requests, nextRequest = {}, 1

-- ------------------------------------------------------------ server calls
function Phone.Server(name, data, cb)
    local id = nextRequest
    nextRequest = nextRequest + 1
    requests[id] = cb or function() end
    local payload = data or {}
    -- big payloads (photos) are sent as latent events so they don't hitch the connection
    if name == 'media:upload' then
        TriggerLatentServerEvent('xphone:server:cb', 250000, id, name, payload)
    else
        TriggerServerEvent('xphone:server:cb', id, name, payload)
    end
    SetTimeout(30000, function()
        if requests[id] then
            requests[id]({ error = 'timeout' })
            requests[id] = nil
        end
    end)
end

function Phone.Await(name, data)
    local p = promise.new()
    Phone.Server(name, data, function(res) p:resolve(res) end)
    return Citizen.Await(p)
end

RegisterNetEvent('xphone:client:cbr', function(id, result)
    local cb = requests[id]
    if cb then
        requests[id] = nil
        cb(result)
    end
end)

function Phone.Send(action, data)
    SendNUIMessage({ action = action, data = data })
end

-- ------------------------------------------------------------- loading
local loadToken = 0
function Phone.Load()
    if not Phone.nuiReady then return end
    loadToken = loadToken + 1
    local token = loadToken
    CreateThread(function()
        while not NetworkIsPlayerActive(PlayerId()) do Wait(500) end
        local tries = 0
        while token == loadToken do
            local data = Phone.Await('phone:load')
            if token ~= loadToken then return end
            if data and data.error == 'not_loaded' then
                -- character not selected yet (multichar): the server sends 'reload' once it is
                Wait(5000)
            elseif data and not data.error then
                Phone.loaded = true
                Phone.number = data.number
                Phone.settings = data.settings or {}
                Phone.battery = Config.Battery.Enabled and (data.battery or 100) or 100
                Phone.Send('boot', { phone = data, config = Phone.UIConfig() })
                Phone.Send('battery', { level = Phone.battery, charging = Phone.charging })
                return
            else
                tries = tries + 1
                if tries > 30 then
                    print('^1[' .. GetCurrentResourceName() .. '] ' .. L('load_failed', tostring(data and data.error)) .. '^7')
                    return
                end
                Wait(2000)
            end
        end
    end)
end

-- the parts of the config the UI needs
function Phone.UIConfig()
    local stations = {}
    for i, s in ipairs(Config.Music.Stations) do stations[i] = s end
    local places = {}
    for i, l in ipairs(Config.Maps.Locations) do
        places[i] = { name = l.name, x = l.coords.x, y = l.coords.y, z = l.coords.z, icon = l.icon, color = l.color }
    end
    return {
        locale = Config.Locale,
        dateLocale = Config.DateLocale,
        use24 = Config.Use24Hour,
        realTime = Config.RealTime,
        city = Config.CityName,
        currency = Config.Wallet.Currency,
        cardName = Config.Wallet.CardName,
        maxTransfer = Config.Wallet.MaxTransfer,
        numberFormat = Config.PhoneNumber.Format,
        hidePrefix = Config.Calls.HideNumberPrefix,
        allowFrameColor = Config.AllowFrameColorChange,
        ui = {
            size = (Config.UI or {}).Size or 0.55,
            right = (Config.UI or {}).Right or 2.5,
            bottom = (Config.UI or {}).Bottom or 2.5,
            playerResize = (Config.UI or {}).PlayerResize ~= false,
        },
        allowExternal = Config.AllowExternalImages,
        battery = Config.Battery.Enabled,
        mailDomain = Config.Mail.Domain,
        chirpMax = Config.Social.ChirpMaxLength,
        stations = stations,
        places = places,
        mapImage = Config.Maps.MapImage,
        mapBounds = Config.Maps.Bounds,
        downloadTime = Config.Apps.DownloadTime,
        dock = Config.Apps.Dock,
        cameraHint = Config.Camera.ShowControlsHint,
        camera = {
            preview = Config.Camera.Preview or 'auto',
            fps = Config.Camera.PreviewFps or 10,
            screenshot = GetResourceState('screenshot-basic') == 'started',
        },
        crypto = Config.Crypto.Enabled,
        adsCost = { pages = Config.Ads.PagesCost, market = Config.Ads.MarketCost },
        serviceCategories = Config.ServiceCategories or {},
        requestCooldown = (Config.ServiceSettings or {}).Cooldown or 30,
        resource = GetCurrentResourceName(),
    }
end

-- --------------------------------------------------------- prop + anims
local PROP_MODEL = GetHashKey('prop_npc_phone_02')
local propEntity
local currentAnim

local function loadDict(dict)
    if HasAnimDictLoaded(dict) then return true end
    RequestAnimDict(dict)
    local t = GetGameTimer()
    while not HasAnimDictLoaded(dict) do
        if GetGameTimer() - t > 3000 then return false end
        Wait(10)
    end
    return true
end

local function animDict()
    local ped = PlayerPedId()
    if IsPedInAnyVehicle(ped, false) then return 'anim@cellphone@in_car@ps' end
    return 'cellphone@'
end

local function attachProp()
    if propEntity and DoesEntityExist(propEntity) then return end
    RequestModel(PROP_MODEL)
    local t = GetGameTimer()
    while not HasModelLoaded(PROP_MODEL) do
        if GetGameTimer() - t > 3000 then return end
        Wait(10)
    end
    local ped = PlayerPedId()
    local coords = GetEntityCoords(ped)
    propEntity = CreateObject(PROP_MODEL, coords.x, coords.y, coords.z + 0.2, true, true, false)
    SetEntityCollision(propEntity, false, false)
    AttachEntityToEntity(propEntity, ped, GetPedBoneIndex(ped, 28422), 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, true, true, false, true, 1, true)
    SetModelAsNoLongerNeeded(PROP_MODEL)
end

local function removeProp()
    if propEntity and DoesEntityExist(propEntity) then
        DetachEntity(propEntity, true, false)
        DeleteEntity(propEntity)
    end
    propEntity = nil
end

-- kind = 'text' | 'call' | nil (stop)
function Phone.Animate(kind)
    local ped = PlayerPedId()
    if kind == currentAnim then return end
    if IsPedRagdoll(ped) or IsEntityDead(ped) then kind = nil end
    local dict = animDict()
    if not kind then
        if currentAnim then
            if loadDict(dict) then
                local out = currentAnim == 'call' and 'cellphone_call_out' or 'cellphone_text_out'
                TaskPlayAnim(ped, dict, out, 3.0, 3.0, 750, 50, 0, false, false, false)
            end
            SetTimeout(600, function()
                if not currentAnim then
                    StopAnimTask(ped, dict, 'cellphone_text_read_base', 1.0)
                    StopAnimTask(ped, dict, 'cellphone_call_listen_base', 1.0)
                    removeProp()
                end
            end)
        end
        currentAnim = nil
        return
    end
    if not loadDict(dict) then return end
    attachProp()
    if kind == 'text' then
        if currentAnim == 'call' then
            TaskPlayAnim(ped, dict, 'cellphone_call_to_text', 3.0, 3.0, -1, 50, 0, false, false, false)
            Wait(300)
        else
            TaskPlayAnim(ped, dict, 'cellphone_text_in', 4.0, 3.0, -1, 50, 0, false, false, false)
            Wait(250)
        end
        TaskPlayAnim(ped, dict, 'cellphone_text_read_base', 3.0, 3.0, -1, 49, 0, false, false, false)
    else
        TaskPlayAnim(ped, dict, 'cellphone_text_to_call', 3.0, 3.0, -1, 50, 0, false, false, false)
        Wait(300)
        TaskPlayAnim(ped, dict, 'cellphone_call_listen_base', 3.0, 3.0, -1, 49, 0, false, false, false)
    end
    currentAnim = kind
end

function Phone.RefreshAnim()
    if Phone.camera then return end
    local want
    if Phone.callActive then want = 'call' elseif Phone.open then want = 'text' end
    if want ~= currentAnim then CreateThread(function() Phone.Animate(want) end) end
end

-- keep the animation alive (it gets cancelled by jumping, entering vehicles ...)
CreateThread(function()
    while true do
        Wait(700)
        if currentAnim and not Phone.camera then
            local ped = PlayerPedId()
            local dict = animDict()
            local base = currentAnim == 'call' and 'cellphone_call_listen_base' or 'cellphone_text_read_base'
            if IsEntityDead(ped) then
                if Phone.open then Phone.Close() end
            elseif not IsEntityPlayingAnim(ped, dict, base, 3) and not IsPedRagdoll(ped) and not IsPedFalling(ped) and not IsPedClimbing(ped) then
                if loadDict(dict) then
                    attachProp()
                    TaskPlayAnim(ped, dict, base, 3.0, 3.0, -1, 49, 0, false, false, false)
                end
            end
        end
    end
end)

-- ------------------------------------------------------------ open / close
local function applyFocus()
    if not Phone.open then
        SetNuiFocus(false, false)
        SetNuiFocusKeepInput(false)
        return
    end
    if Phone.camera then
        SetNuiFocus(Phone.focus, Phone.focus)
        SetNuiFocusKeepInput(true)
        return
    end
    SetNuiFocus(Phone.focus, Phone.focus)
    SetNuiFocusKeepInput(Config.KeepInput and not Phone.typing)
end
Phone.ApplyFocus = applyFocus

-- same rule as Bridge.ItemRequired on the server (Config.Item.Require = true / false / 'auto')
local function itemRequired()
    local r = Config.Item.Require
    if r == 'auto' then
        return GetResourceState('ox_inventory') == 'started' or GetResourceState('qs-inventory') == 'started'
    end
    return r == true
end

function Phone.Open()
    if Phone.open or not Phone.loaded then return end
    local ped = PlayerPedId()
    if Config.DisableOpenWhenDead and (IsEntityDead(ped) or IsPedDeadOrDying(ped, true)) then return end
    if IsPauseMenuActive() then return end
    if itemRequired() then
        local has = Phone.Await('phone:hasItem')
        if not has then
            if Phone.GameNotify then Phone.GameNotify(L('no_phone'), 'error') end
            return
        end
    end
    Phone.open = true
    Phone.focus = true
    Phone.typing = false
    applyFocus()
    Phone.Send('open', {})
    Phone.RefreshAnim()
    Phone.Server('phone:state', { open = true })
    CreateThread(Phone.ControlLoop)
end

function Phone.Close()
    if not Phone.open then return end
    if Phone.camera then Phone.CameraClose() end
    Phone.open = false
    Phone.typing = false
    applyFocus()
    Phone.Send('close', {})
    Phone.RefreshAnim()
    Phone.Server('phone:state', { open = false })
end

function Phone.Toggle()
    if Phone.open then Phone.Close() else Phone.Open() end
end

-- disable shooting / camera look while the phone has the cursor
function Phone.ControlLoop()
    while Phone.open do
        if Phone.focus and not Phone.camera then
            DisableControlAction(0, 1, true)   -- look LR
            DisableControlAction(0, 2, true)   -- look UD
            DisableControlAction(0, 24, true)  -- attack
            DisableControlAction(0, 25, true)  -- aim
            DisableControlAction(0, 257, true) -- attack 2
            DisableControlAction(0, 263, true) -- melee
            DisableControlAction(0, 140, true)
            DisableControlAction(0, 141, true)
            DisableControlAction(0, 142, true)
            DisableControlAction(0, 37, true)  -- weapon wheel
            DisableControlAction(0, 199, true) -- pause
            DisableControlAction(0, 200, true) -- pause alt
            DisableControlAction(0, 245, true) -- chat
            DisableControlAction(0, 14, true)  -- weapon scroll
            DisableControlAction(0, 15, true)
            DisableControlAction(0, 16, true)
            DisableControlAction(0, 17, true)
            DisableControlAction(0, 106, true) -- vehicle mouse control
        end
        if IsPauseMenuActive() then Phone.Close() end
        Wait(0)
    end
end

RegisterCommand(Config.OpenCommand, function() Phone.Toggle() end, false)
RegisterKeyMapping(Config.OpenCommand, L('key_open'), 'keyboard', Config.Keys.Open)

RegisterCommand('+xphonefocus', function()
    if not Phone.open then return end
    Phone.focus = not Phone.focus
    applyFocus()
    Phone.Send('focus', { value = Phone.focus })
end, false)
RegisterCommand('-xphonefocus', function() end, false)
RegisterKeyMapping('+xphonefocus', L('key_focus'), 'keyboard', Config.Keys.Focus)

-- ------------------------------------------------------------- server push
local pushHandlers = {}
function Phone.OnPush(event, fn) pushHandlers[event] = fn end

RegisterNetEvent('xphone:client:push', function(event, payload)
    local h = pushHandlers[event]
    if h then h(payload) end
    if event == 'reload' then
        Phone.Load()
        return
    end
    if event == 'unload' then
        if Phone.open then Phone.Close() end
        Phone.loaded = false
        return
    end
    Phone.Send('push', { event = event, payload = payload })
end)

AddEventHandler('onResourceStop', function(res)
    if res ~= GetCurrentResourceName() then return end
    removeProp()
    if Phone.open then
        SetNuiFocus(false, false)
        ClearPedTasks(PlayerPedId())
    end
end)

-- ---------------------------------------------------------------- exports
exports('IsOpen', function() return Phone.open end)
exports('OpenPhone', function() Phone.Open() end)
exports('ClosePhone', function() Phone.Close() end)
exports('TogglePhone', function() Phone.Toggle() end)
exports('IsInCall', function() return Phone.inCall end)
exports('GetPhoneNumber', function() return Phone.number end)
exports('SendNotification', function(data)
    if type(data) ~= 'table' then return end
    data.created_at = data.created_at or GetCloudTimeAsInt()
    Phone.Send('push', { event = 'notification', payload = data })
end)
