-- Spotlight: the operator streams the beam direction (~10x per second) through the server,
-- every nearby client draws it from the aircraft position and smooths the movement.
HC.Spotlight = {}
local Spotlight = HC.Spotlight
local cfg = Config.Spotlight

local localSpot = nil     -- { veh, netId, dir }
local remote = {}         -- [netId] = { dir, target, t }
local lastSent, lastSentDir = 0, nil

local SEND_INTERVAL = 100
local KEEPALIVE = 500
local STALE_AFTER = 1500

local function drawBeam(veh, netId, dir)
    local o = GetOffsetFromEntityInWorldCoords(veh, 0.0, 0.0, -1.8)
    local c = cfg.Color
    DrawSpotLightWithShadow(o.x, o.y, o.z, dir.x, dir.y, dir.z, c[1], c[2], c[3],
        cfg.Distance, cfg.Brightness, cfg.Hardness, cfg.Radius, cfg.Falloff, netId)
end

function Spotlight.SetLocal(veh, enabled)
    if enabled then
        localSpot = { veh = veh, netId = NetworkGetNetworkIdFromEntity(veh), dir = nil }
        lastSent, lastSentDir = 0, nil
        HC.Notify('spotlight_on', 'info')
    elseif localSpot then
        TriggerServerEvent('xenon_helicam:spotlight:off', localSpot.netId)
        localSpot = nil
        HC.Notify('spotlight_off', 'info')
    end
end

function Spotlight.Update(dir)
    if not localSpot then return end
    localSpot.dir = dir

    local now = GetGameTimer()
    if now - lastSent < SEND_INTERVAL then return end
    local changed = not lastSentDir or #(dir - lastSentDir) > 0.002
    if changed or now - lastSent > KEEPALIVE then
        TriggerServerEvent('xenon_helicam:spotlight:update', localSpot.netId, dir)
        lastSent, lastSentDir = now, dir
    end
end

RegisterNetEvent('xenon_helicam:spotlight:set', function(netId, dir)
    if localSpot and localSpot.netId == netId then return end
    if not dir then
        remote[netId] = nil
        return
    end
    local entry = remote[netId]
    if entry then
        entry.target, entry.t = dir, GetGameTimer()
    else
        remote[netId] = { dir = dir, target = dir, t = GetGameTimer() }
    end
end)

RegisterNetEvent('xenon_helicam:spotlight:denied', function()
    localSpot = nil
    if HC.CamState then HC.CamState.spotlight = false end
    HC.Notify('spotlight_taken', 'error')
end)

CreateThread(function()
    while true do
        local sleep = 500
        local now = GetGameTimer()

        if localSpot and localSpot.dir and DoesEntityExist(localSpot.veh) then
            drawBeam(localSpot.veh, localSpot.netId, localSpot.dir)
            sleep = 0
        end

        if next(remote) then
            local myPos = GetEntityCoords(PlayerPedId())
            for netId, e in pairs(remote) do
                if now - e.t > STALE_AFTER then
                    remote[netId] = nil
                elseif NetworkDoesNetworkIdExist(netId) then
                    local veh = NetworkGetEntityFromNetworkId(netId)
                    if veh ~= 0 and DoesEntityExist(veh) and #(GetEntityCoords(veh) - myPos) < cfg.Distance + 200.0 then
                        local d = e.dir + (e.target - e.dir) * 0.15
                        local len = #d
                        if len > 0.0001 then e.dir = d / len end
                        drawBeam(veh, netId, e.dir)
                        sleep = 0
                    end
                end
            end
        end

        Wait(sleep)
    end
end)
