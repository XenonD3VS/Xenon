local trucks = {}          -- netId -> stav ze serveru
local activeTruck          -- vehicle entity, u kterého stojím
local panelOpen = false
local hose = nil           -- { veh, netId, rope, length, size }
local spraying = false
local fx = nil
local allowed = not Config.UseESX
local consumed = { water = 0.0, foam = 0.0 }

local truckHashes = {}
for _, m in ipairs(Config.Trucks) do truckHashes[GetHashKey(m)] = true end

local function notify(msg)
    BeginTextCommandThefeedPost('STRING'); AddTextComponentSubstringPlayerName(msg)
    EndTextCommandThefeedPostTicker(false, true)
end
RegisterNetEvent('xenon_ff:notify', notify)

local function helpText(msg)
    BeginTextCommandDisplayHelp('STRING'); AddTextComponentSubstringPlayerName(msg)
    EndTextCommandDisplayHelp(0, false, false, -1)
end

local function netOf(veh) return NetworkGetNetworkIdFromEntity(veh) end
local function sizeOf(id) for _, s in ipairs(Config.HoseSizes) do if s.id == id then return s end end return Config.HoseSizes[2] end

local function nearestTruck()
    local p = GetEntityCoords(PlayerPedId())
    local best, bd
    for _, veh in ipairs(GetGamePool('CVehicle')) do
        if truckHashes[GetEntityModel(veh)] then
            local d = #(p - GetEntityCoords(veh))
            if d < Config.PanelDistance + 3.0 and (not bd or d < bd) then best, bd = veh, d end
        end
    end
    return best, bd
end

local function nearestHydrant(coords)
    for _, name in ipairs(Config.Hydrants) do
        local obj = GetClosestObjectOfType(coords.x, coords.y, coords.z, Config.HydrantDistance, GetHashKey(name), false, false, false)
        if obj ~= 0 then return obj end
    end
end

-- ===== ESX přístup =====
RegisterNetEvent('xenon_ff:access', function(ok) allowed = ok end)
if Config.UseESX then
    CreateThread(function() Wait(2000) TriggerServerEvent('xenon_ff:checkAccess') end)
    RegisterNetEvent('esx:playerLoaded', function() TriggerServerEvent('xenon_ff:checkAccess') end)
    RegisterNetEvent('esx:setJob', function() Wait(500) TriggerServerEvent('xenon_ff:checkAccess') end)
end

-- ===== NUI =====
local function pushUI(netId)
    local t = trucks[netId]; if not t then return end
    local hy = t.hydrantConnected and t.valves.hydrant
    SendNUIMessage({ action = 'state', state = {
        pump = t.pump, rpm = t.rpm, set = t.pressure, tank = t.tank, tankMax = Config.Tank,
        foam = t.foam, foamMax = Config.Foam,
        suction = hy and 60 or 0, outlet = (t.pump and t.tank > 0) and t.pressure or 0,
        valves = t.valves, hydrantConnected = t.hydrantConnected, maxPressure = Config.MaxPressure,
        outA = hose and 'Hadice připojena' or 'Nic nepřipojeno',
        outB = 'Nic nepřipojeno',
    }})
end

RegisterNetEvent('xenon_ff:sync', function(netId, state)
    trucks[netId] = state
    if panelOpen and activeTruck and netOf(activeTruck) == netId then pushUI(netId) end
end)

local function openPanel(veh)
    panelOpen = true; activeTruck = veh
    SetNuiFocus(true, true)
    TriggerServerEvent('xenon_ff:request', netOf(veh))
    SendNUIMessage({ action = 'open', screen = 'panel', title = GetVehicleNumberPlateText(veh) })
end

local function openHoseMenu(veh)
    panelOpen = true; activeTruck = veh
    SetNuiFocus(true, true)
    SendNUIMessage({ action = 'open', screen = 'hose', sizes = Config.HoseSizes, lengths = Config.HoseLengths })
end

local function closeUI()
    panelOpen = false
    SetNuiFocus(false, false)
    SendNUIMessage({ action = 'close' })
end

local function progress(label, ms)
    SendNUIMessage({ action = 'progress', label = label, ms = ms })
    Wait(ms)
    SendNUIMessage({ action = 'progress', stop = true })
end

RegisterNUICallback('close', function(_, cb) closeUI(); cb(1) end)

RegisterNUICallback('set', function(d, cb)
    if activeTruck then TriggerServerEvent('xenon_ff:set', netOf(activeTruck), d.key, d.value, d.sub) end
    cb(1)
end)

RegisterNUICallback('hydrant', function(d, cb)
    if activeTruck then
        local h = nearestHydrant(GetEntityCoords(activeTruck))
        if h then TriggerServerEvent('xenon_ff:set', netOf(activeTruck), 'hydrantConnected', not trucks[netOf(activeTruck)].hydrantConnected)
        else notify(Config.Lang.hydrantNo) end
    end
    cb(1)
end)

-- ===== Hadice =====
local function removeHose()
    if hose then
        if hose.rope then DeleteRope(hose.rope) end
        hose = nil
    end
    spraying = false
end

local function layHose(veh, sizeId, length)
    closeUI()
    local ped = PlayerPedId()
    TaskStartScenarioInPlace(ped, 'PROP_HUMAN_BUM_BIN', 0, true)
    progress(Config.Lang.unpacking, Config.UnpackTime)
    ClearPedTasks(ped)
    RopeLoadTextures()
    while not RopeAreTexturesLoaded() do Wait(0) end
    local vp, pp = GetOffsetFromEntityInWorldCoords(veh, 0.0, -4.0, 0.0), GetEntityCoords(ped)
    local rope = AddRope(vp.x, vp.y, vp.z, 0.0, 0.0, 0.0, length + 0.0, 4, length + 0.0, 0.5, 0.0, false, true, false, 5.0, false, 0)
    AttachEntitiesToRope(rope, veh, ped, vp.x, vp.y, vp.z, pp.x, pp.y, pp.z, length + 0.0, false, false, nil, nil)
    StartRopeUnwinding(rope)
    hose = { veh = veh, rope = rope, length = length, size = sizeOf(sizeId) }
    notify(Config.Lang.hoseOn)
    TriggerServerEvent('xenon_ff:hoseLog', 'lay', sizeId, length)
end

RegisterNUICallback('hoseConfirm', function(d, cb)
    cb(1)
    if activeTruck and not hose then layHose(activeTruck, d.size, tonumber(d.length) or 40) else closeUI() end
end)

local function packHose()
    local ped = PlayerPedId()
    TaskStartScenarioInPlace(ped, 'PROP_HUMAN_BUM_BIN', 0, true)
    progress(Config.Lang.packing, Config.PackTime)
    ClearPedTasks(ped)
    removeHose()
    notify(Config.Lang.hoseOff)
    TriggerServerEvent('xenon_ff:hoseLog', 'pack')
end

-- ===== Stříkání =====
local function camDir()
    local rot = GetGameplayCamRot(2)
    local z, x = math.rad(rot.z), math.rad(rot.x)
    local c = math.abs(math.cos(x))
    return vector3(-math.sin(z) * c, math.cos(z) * c, math.sin(x))
end

local function stopFx() if fx then StopParticleFxLooped(fx, false); RemoveParticleFx(fx, false); fx = nil end end

local function canSpray()
    local t = hose and trucks[netOf(hose.veh)]
    return t and t.pump and t.tank > 0 and t.pressure > 0 and t.valves.outA and t.valves.tankToPump or false, t
end

CreateThread(function()
    while true do
        if hose then
            Wait(0)
            local ped = PlayerPedId()
            local ok, t = canSpray()
            -- hadice se drží, nesmí se utáhnout (sebereš ji dál než délka)
            local d = #(GetEntityCoords(ped) - GetEntityCoords(hose.veh))
            if d > hose.length + 2.0 then
                notify('Hadice je příliš krátká.'); removeHose()
            else
                if ok and IsControlPressed(0, Config.Keys.spray) and not panelOpen then
                    if not spraying then spraying = true end
                    local origin = GetPedBoneCoords(ped, 28422, 0.0, 0.0, 0.0)
                    local dir = camDir()
                    local pressureMul = t.pressure / 180.0
                    local range = Config.MaxSprayRange * pressureMul * hose.size.rangeMul
                    local rot = GetGameplayCamRot(2)
                    if not fx then
                        UseParticleFxAsset('core')
                        fx = StartParticleFxLoopedAtCoord(t.valves.foam and 'water_cannon_spray' or 'water_cannon_jet',
                            origin.x, origin.y, origin.z, rot.x, rot.y, rot.z, 1.0, false, false, false, false)
                    end
                    SetParticleFxLoopedOffsets(fx, origin.x, origin.y, origin.z, rot.x, rot.y, rot.z)
                    SetParticleFxLoopedScale(fx, 0.6 + 0.6 * math.min(pressureMul, 1.6) * hose.size.rangeMul)
                    local dest = origin + dir * range
                    local ray = StartShapeTestRay(origin.x, origin.y, origin.z, dest.x, dest.y, dest.z, -1, ped, 0)
                    local _, hit, hc, _, ent = GetShapeTestResult(ray)
                    if hit == 1 then dest = hc end
                    local fr = Config.ExtinguishRadius * hose.size.rangeMul
                    local before = GetNumberOfFiresInRange(dest.x, dest.y, dest.z, fr)
                    StopFireInRange(dest.x, dest.y, dest.z, fr)
                    if before > 0 then
                        local after = GetNumberOfFiresInRange(dest.x, dest.y, dest.z, fr)
                        if before > after then TriggerServerEvent('xenon_ff:extinguished', before - after) end
                    end
                    if ent ~= 0 and IsEntityAVehicle(ent) then
                        StopEntityFire(ent)
                        if GetVehicleEngineHealth(ent) < 400.0 then SetVehicleEngineHealth(ent, 400.0) end
                    end
                    local dt = GetFrameTime()
                    consumed.water = consumed.water + Config.WaterPerSecondBase * hose.size.flow * pressureMul * dt
                    if t.valves.foam and t.foam > 0 then consumed.foam = consumed.foam + Config.FoamPerSecond * dt end
                else
                    spraying = false; stopFx()
                end
                if IsControlJustPressed(0, Config.Keys.hose) and not panelOpen and d < Config.PanelDistance + 3.0 then packHose() end
            end
        else
            stopFx(); Wait(500)
        end
    end
end)

-- hlášení spotřeby serveru
CreateThread(function()
    while true do
        Wait(1000)
        if hose and (consumed.water > 0.5 or consumed.foam > 0.1) then
            TriggerServerEvent('xenon_ff:consume', netOf(hose.veh), consumed.water, consumed.foam)
            consumed.water, consumed.foam = 0.0, 0.0
        end
    end
end)

-- ===== Interakce u vozu =====
CreateThread(function()
    while true do
        local veh, dist = nearestTruck()
        if veh and allowed and not panelOpen and not IsPedInAnyVehicle(PlayerPedId(), false) then
            Wait(0)
            helpText(Config.Lang.openPanel .. '\n' .. (hose and Config.Lang.packHose or Config.Lang.openHose) .. (hose and ('\n' .. Config.Lang.spray) or ''))
            if IsControlJustPressed(0, Config.Keys.panel) then openPanel(veh) end
            if not hose and IsControlJustPressed(0, Config.Keys.hose) then openHoseMenu(veh) end
        else
            Wait(veh and 100 or 500)
        end
    end
end)

-- ===== Požár (admin příkaz /spawnfire) =====
RegisterNetEvent('xenon_ff:spawnFire', function()
    local ped = PlayerPedId()
    local base = GetOffsetFromEntityInWorldCoords(ped, 0.0, 12.0, 0.0)
    for i = 1, 6 do
        local o = vector3(base.x + math.random(-30, 30) / 10.0, base.y + math.random(-30, 30) / 10.0, base.z)
        StartScriptFire(o.x, o.y, o.z, 3, false)
    end
end)

AddEventHandler('onResourceStop', function(r)
    if r == GetCurrentResourceName() then removeHose(); stopFx(); SetNuiFocus(false, false) end
end)
