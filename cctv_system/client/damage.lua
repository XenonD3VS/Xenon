-- Detekce zásahů (klient hlásí, server ověřuje) + efekty poškozených kamer
local D = Config.Damage
local weaponDamage, meleeSet = {}, {}
for name in pairs(D.weapons) do weaponDamage[U.H32(joaat(name))] = true end
for _, name in ipairs(D.meleeWeapons) do meleeSet[U.H32(joaat(name))] = true end

local loopRunning = false
local lastReport = 0

local function nearestStreamed(x, y, z, radius)
    local best, bestD
    for id in pairs(Client.streamed) do
        local e = Client.GetStreamed(id)
        if e then
            local c = GetEntityCoords(e)
            local d = #(vec3(x, y, z) - c)
            if d <= radius and (not bestD or d < bestD) then best, bestD = id, d end
        end
    end
    return best
end

local function report(id, weapon, x, y, z)
    local now = GetGameTimer()
    if now - lastReport < 250 then return end
    lastReport = now
    TriggerServerEvent('cctv_system:server:hit', id, weapon, x, y, z)
end

-- Rychlá smyčka běží jen když je hráč ozbrojený a je poblíž streamovaná kamera
local function ensureLoop()
    if loopRunning or not D.enabled or not cache.weapon or not next(Client.streamed) then return end
    loopRunning = true
    CreateThread(function()
        while cache.weapon and next(Client.streamed) do
            Wait(0)
            local ped = cache.ped
            local weapon = U.H32(cache.weapon)
            if weaponDamage[weapon] then
                if meleeSet[weapon] then
                    if IsControlJustPressed(0, 24) then
                        local c = GetEntityCoords(ped)
                        local id = nearestStreamed(c.x, c.y, c.z, D.meleeRange)
                        if id then
                            local e = Client.GetStreamed(id)
                            local ec = GetEntityCoords(e)
                            report(id, cache.weapon, ec.x, ec.y, ec.z)
                        end
                    end
                elseif IsPedShooting(ped) then
                    local ok, coords = GetPedLastWeaponImpactCoord(ped)
                    if ok then
                        local id = nearestStreamed(coords.x, coords.y, coords.z, 1.2)
                        if id then report(id, cache.weapon, coords.x, coords.y, coords.z) end
                    end
                end
            else
                Wait(250)
            end
        end
        loopRunning = false
    end)
end

lib.onCache('weapon', function() ensureLoop() end)
AddEventHandler('cctv_system:internal:streamedIn', function() ensureLoop() end)

---------------------------------------------------------------------
-- Efekty (jiskry) u poškozených a zničených kamer
---------------------------------------------------------------------
local fx = {}          -- id -> { handle, entity, status }
local watching = false

local function stopFx(id)
    local f = fx[id]
    if f then
        StopParticleFxLooped(f.handle, false)
        RemoveParticleFx(f.handle, false)
        fx[id] = nil
    end
end

local function watch()
    if watching then return end
    watching = true
    CreateThread(function()
        while next(fx) do
            Wait(3000)
            for id, f in pairs(fx) do
                if not DoesEntityExist(f.entity) then stopFx(id) end
            end
        end
        watching = false
    end)
end

local function applyEffect(id, entity, status)
    stopFx(id)
    if not D.effects or not status or status == 'ok' or not DoesEntityExist(entity) then return end
    RequestNamedPtfxAsset('core')
    local t = 0
    while not HasNamedPtfxAssetLoaded('core') and t < 50 do Wait(20); t = t + 1 end
    UseParticleFxAsset('core')
    local handle = StartParticleFxLoopedOnEntity('ent_amb_sparking_wires', entity, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        status == 'destroyed' and 0.8 or 0.4, false, false, false)
    fx[id] = { handle = handle, entity = entity, status = status }
    watch()
end

AddEventHandler('cctv_system:internal:streamedIn', function(id, entity)
    local status = Entity(entity).state.cctvStatus
    if status and status ~= 'ok' then CreateThread(function() applyEffect(id, entity, status) end) end
end)

AddStateBagChangeHandler('cctvStatus', nil, function(bagName, _, value)
    CreateThread(function()
        local entity, tries = 0, 0
        while entity == 0 and tries < 30 do
            entity = GetEntityFromStateBagName(bagName)
            if entity == 0 then Wait(100) end
            tries = tries + 1
        end
        if entity ~= 0 then
            local id = Entity(entity).state.cctvId
            if id then applyEffect(id, entity, value) end
        end
    end)
end)

AddEventHandler('onClientResourceStop', function(res)
    if res ~= GetCurrentResourceName() then return end
    for id in pairs(fx) do stopFx(id) end
end)
