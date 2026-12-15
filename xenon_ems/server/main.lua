local ESX = exports['es_extended']:getSharedObject()
local WEBHOOK = GetConvar('xenon_ems_webhook', '')
local downAt, lastCall, lastHeal = {}, {}, {}

local function isEms(src)
    local x = ESX.GetPlayerFromId(src)
    if not x then return false end
    local j = x.getJob()
    return j.name == Config.Job and j.grade >= Config.MinGrade
end

local function log(title, desc, src)
    if WEBHOOK == '' then return end
    local who = 'systém'
    if src and src > 0 then
        local lic = 'n/a'
        for _, id in ipairs(GetPlayerIdentifiers(src)) do if id:sub(1, 8) == 'license:' then lic = id break end end
        who = ('%s (ID %d, %s)'):format(GetPlayerName(src) or '?', src, lic)
    end
    PerformHttpRequest(WEBHOOK, function() end, 'POST', json.encode({ username = Config.Log.botName, embeds = {{
        title = title, description = desc, color = Config.Log.color,
        fields = {{ name = 'Hráč', value = who }}, footer = { text = os.date('%d.%m.%Y %H:%M:%S') } }} }),
        { ['Content-Type'] = 'application/json' })
end

local function pay(src, kind)
    local x = ESX.GetPlayerFromId(src); if not x then return 0 end
    local amount = Config.Reward[kind] or 0
    if amount > 0 then x.addAccountMoney(Config.Reward.account, amount, 'EMS ' .. kind) end
    local s = Config.SocietyReward
    if s.enabled and (s[kind] or 0) > 0 then
        TriggerEvent('esx_addonaccount:getSharedAccount', s.account, function(acc) if acc then acc.addMoney(s[kind]) end end)
    end
    return amount
end

local function near(src, target)
    local a, b = GetPlayerPed(src), GetPlayerPed(target)
    if a == 0 or b == 0 then return false end
    return #(GetEntityCoords(a) - GetEntityCoords(b)) <= Config.InteractDistance + 2.0
end

-- klient hlásí zraněný stav
RegisterNetEvent('xenon_ems:setDown', function(down)
    local src = source
    Player(src).state:set('xemsDown', down and true or false, true)
    downAt[src] = down and os.time() or nil
    if down then log('Hráč zraněn', 'Hráč upadl do bezvědomí.', src) end
end)

-- volání záchranky
RegisterNetEvent('xenon_ems:call', function(coords)
    local src = source
    if not Player(src).state.xemsDown then return end
    if lastCall[src] and os.time() - lastCall[src] < Config.CallCooldown then
        return TriggerClientEvent('esx:showNotification', src, Config.Lang.cooldown)
    end
    local count = 0
    for _, id in ipairs(GetPlayers()) do
        id = tonumber(id)
        if isEms(id) then
            count = count + 1
            TriggerClientEvent('xenon_ems:alert', id, src, coords)
        end
    end
    if count == 0 then return TriggerClientEvent('esx:showNotification', src, Config.Lang.noEms) end
    lastCall[src] = os.time()
    TriggerClientEvent('esx:showNotification', src, Config.Lang.called)
    log('Volání EMS', ('Přivoláno záchranářů: **%d**'):format(count), src)
end)

-- oživení
RegisterNetEvent('xenon_ems:revive', function(target)
    local src = source
    if not isEms(src) then return TriggerClientEvent('esx:showNotification', src, Config.Lang.noAccess) end
    if src == target or not GetPlayerName(target) or not near(src, target) then return end
    if not Player(target).state.xemsDown then return end
    TriggerClientEvent('xenon_ems:doRevive', target, Config.ReviveHealth)
    local paid = pay(src, 'revive')
    if paid > 0 then TriggerClientEvent('esx:showNotification', src, Config.Lang.paid:format(paid)) end
    log('Oživení', ('Oživen hráč **%s** (ID %d), odměna $%d'):format(GetPlayerName(target), target, paid), src)
end)

-- ošetření
RegisterNetEvent('xenon_ems:heal', function(target)
    local src = source
    if not isEms(src) then return end
    if not GetPlayerName(target) or not near(src, target) then return end
    if lastHeal[src] and os.time() - lastHeal[src] < Config.HealCooldown then return end
    lastHeal[src] = os.time()
    TriggerClientEvent('xenon_ems:doHeal', target)
    local paid = pay(src, 'heal')
    if paid > 0 then TriggerClientEvent('esx:showNotification', src, Config.Lang.paid:format(paid)) end
    log('Ošetření', ('Ošetřen hráč **%s** (ID %d), odměna $%d'):format(GetPlayerName(target), target, paid), src)
end)

-- respawn v nemocnici
RegisterNetEvent('xenon_ems:respawn', function()
    local src = source
    if not Player(src).state.xemsDown or not downAt[src] then return end
    if os.time() - downAt[src] < Config.RespawnWait - 3 then return end
    local x = ESX.GetPlayerFromId(src)
    local fee = 0
    if x then
        local have = x.getAccount(Config.RespawnAccount).money
        fee = math.min(have, Config.RespawnFee)
        if fee > 0 then x.removeAccountMoney(Config.RespawnAccount, fee, 'Nemocnice') end
    end
    TriggerClientEvent('xenon_ems:doRespawn', src, Config.Hospital.coords, Config.Hospital.heading)
    log('Respawn v nemocnici', ('Poplatek: $%d'):format(fee), src)
end)

-- Admin /revive [id] (ACE xenon.ems.admin), bez id = sám sebe
RegisterCommand('revive', function(src, args)
    if src ~= 0 and not IsPlayerAceAllowed(src, 'xenon.ems.admin') then return end
    local target = tonumber(args[1]) or src
    if target and target > 0 and GetPlayerName(target) then
        TriggerClientEvent('xenon_ems:doRevive', target, 200)
        log('Admin revive', ('Oživen ID %d'):format(target), src)
    end
end, false)

AddEventHandler('playerDropped', function()
    downAt[source], lastCall[source], lastHeal[source] = nil, nil, nil
end)
