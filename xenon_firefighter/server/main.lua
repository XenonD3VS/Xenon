local ESX
if Config.UseESX then ESX = exports['es_extended']:getSharedObject() end

local function hasAccess(src)
    if not Config.UseESX then return true end
    local xPlayer = ESX.GetPlayerFromId(src)
    if not xPlayer then return false end
    local job = xPlayer.getJob()
    if job.grade < Config.MinGrade then return false end
    for _, j in ipairs(Config.Jobs) do if job.name == j then return true end end
    return false
end


-- ===== Discord log =====
local WEBHOOK = GetConvar('xenon_ff_webhook', '')

local function discordLog(kind, title, desc, src)
    if WEBHOOK == '' or not Config.Log.events[kind] then return end
    local who = 'systém'
    if src and src > 0 then
        local lic = 'n/a'
        for _, id in ipairs(GetPlayerIdentifiers(src)) do
            if id:sub(1, 8) == 'license:' then lic = id break end
        end
        who = ('%s (ID %d, %s)'):format(GetPlayerName(src) or '?', src, lic)
    end
    PerformHttpRequest(WEBHOOK, function() end, 'POST', json.encode({
        username = Config.Log.botName,
        embeds = {{
            title = title, description = desc, color = Config.Log.color,
            fields = {{ name = 'Hráč', value = who, inline = false }},
            footer = { text = os.date('%d.%m.%Y %H:%M:%S') },
        }},
    }), { ['Content-Type'] = 'application/json' })
end

-- Stav čerpadla na serveru (klíč = netId vozidla)
local trucks = {}

local function getTruck(netId)
    if not trucks[netId] then
        trucks[netId] = {
            pump = false, pressure = Config.DefaultPressure, rpm = Config.IdleRpm,
            tank = Config.Tank, foam = Config.Foam,
            valves = { outA = true, outB = true, tankToPump = true, hydrant = false, fillTank = false, foam = false },
            hydrantConnected = false,
        }
    end
    return trucks[netId]
end

local function push(netId)
    TriggerClientEvent('xenon_ff:sync', -1, netId, trucks[netId])
end

RegisterNetEvent('xenon_ff:request', function(netId)
    local src = source
    if not hasAccess(src) then return TriggerClientEvent('xenon_ff:notify', src, Config.Lang.noAccess) end
    TriggerClientEvent('xenon_ff:sync', src, netId, getTruck(netId))
end)

RegisterNetEvent('xenon_ff:set', function(netId, key, value, sub)
    if not hasAccess(source) then return end
    local t = getTruck(netId)
    if key == 'pump' then
        t.pump = value and true or false
        discordLog('pump', 'Čerpadlo', ('Čerpadlo **%s** (vozidlo netId %d)'):format(t.pump and 'zapnuto' or 'vypnuto', netId), source)
        t.rpm = t.pump and Config.WorkRpm or Config.IdleRpm
    elseif key == 'pressure' then
        t.pressure = math.max(0, math.min(Config.MaxPressure, tonumber(value) or t.pressure))
    elseif key == 'valve' and t.valves[sub] ~= nil then
        t.valves[sub] = value and true or false
    elseif key == 'hydrantConnected' then
        t.hydrantConnected = value and true or false
        discordLog('hydrant', 'Hydrant', ('Hydrant **%s** (vozidlo netId %d)'):format(t.hydrantConnected and 'připojen' or 'odpojen', netId), source)
        if not t.hydrantConnected then t.valves.hydrant = false; t.valves.fillTank = false end
    elseif key == 'foamRefill' then
        t.foam = math.min(Config.Foam, t.foam + Config.FoamRefill)
        discordLog('foam', 'Pěna', ('Doplněn kanystr pěny, nyní %d l (netId %d)'):format(t.foam, netId), source)
    end
    push(netId)
end)

-- Klient hlásí spotřebu (litry)
RegisterNetEvent('xenon_ff:consume', function(netId, water, foam)
    if not hasAccess(source) then return end
    local t = getTruck(netId)
    t.tank = math.max(0, t.tank - (tonumber(water) or 0))
    t.foam = math.max(0, t.foam - (tonumber(foam) or 0))
    push(netId)
end)

-- Plnění nádrže z hydrantu (1x za sekundu)
CreateThread(function()
    while true do
        Wait(1000)
        for id, t in pairs(trucks) do
            if t.hydrantConnected and t.valves.hydrant and t.valves.fillTank and t.tank < Config.Tank then
                t.tank = math.min(Config.Tank, t.tank + 60)
                push(id)
            end
        end
    end
end)

-- Admin: vytvoření požáru před sebou
RegisterCommand('spawnfire', function(src)
    if src ~= 0 and not IsPlayerAceAllowed(src, Config.AdminAce) then return end
    if src == 0 then return end
    TriggerClientEvent('xenon_ff:spawnFire', src)
end, false)

-- klient se ptá, zda je hasič (pro zobrazení nápovědy)
RegisterNetEvent('xenon_ff:checkAccess', function()
    local src = source
    TriggerClientEvent('xenon_ff:access', src, hasAccess(src))
end)

-- Odměna za uhašený požár
local rate = {}
RegisterNetEvent('xenon_ff:extinguished', function(count)
    local src = source
    if not Config.Reward.enabled or not hasAccess(src) then return end
    count = math.floor(tonumber(count) or 0)
    if count < 1 or count > 10 then return end
    local now = os.time()
    local r = rate[src]
    if not r or now - r.t >= 60 then r = { t = now, n = 0 }; rate[src] = r end
    count = math.min(count, Config.Reward.maxFiresPerMinute - r.n)
    if count < 1 then return end
    r.n = r.n + count
    local soc = Config.Reward.society
    local amount = count * Config.Reward.perFire
    local socAmount = (soc and soc.enabled) and count * soc.amountPerFire or 0
    local paidPlayer = true
    if Config.UseESX then
        local xPlayer = ESX.GetPlayerFromId(src)
        if not xPlayer then return end
        if socAmount > 0 and soc.playerShare == false then paidPlayer = false end
        if paidPlayer then
            xPlayer.addAccountMoney(Config.Reward.account, amount, 'Odměna za uhašený požár')
        end
        if socAmount > 0 then
            TriggerEvent('esx_addonaccount:getSharedAccount', soc.account, function(account)
                if account then account.addMoney(socAmount) end
            end)
        end
    end
    discordLog('reward', 'Uhašený požár', ('Uhašeno plamenů: **%d**\nHráč: **$%d** (%s)\nSpolečnost: **$%d**'):format(
        count, paidPlayer and amount or 0, Config.Reward.account, socAmount), src)
    if paidPlayer then
        TriggerClientEvent('xenon_ff:notify', src, (Config.Lang.rewarded):format(amount))
    end
    if socAmount > 0 then
        TriggerClientEvent('xenon_ff:notify', src, (Config.Lang.rewardedSociety):format(socAmount))
    end
end)

AddEventHandler('playerDropped', function() rate[source] = nil end)

RegisterNetEvent('xenon_ff:hoseLog', function(action, size, length)
    local src = source
    if not hasAccess(src) then return end
    discordLog('hose', 'Hadice', ('Hadice **%s**%s'):format(action == 'lay' and 'položena' or 'sbalena',
        action == 'lay' and (' (%s, %s m)'):format(tostring(size), tostring(length)) or ''), src)
end)
