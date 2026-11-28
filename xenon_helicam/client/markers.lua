-- Markers are stored on the server per aircraft and synced to everyone sitting in it.
HC.Markers = {}
local Markers = HC.Markers

local current = { netId = nil, list = {}, blips = {} }

local function clearBlips()
    for _, blip in ipairs(current.blips) do
        if DoesBlipExist(blip) then RemoveBlip(blip) end
    end
    current.blips = {}
end

local function rebuildBlips()
    clearBlips()
    for _, m in ipairs(current.list) do
        local blip = AddBlipForCoord(m.coords.x, m.coords.y, m.coords.z)
        SetBlipSprite(blip, Config.Markers.BlipSprite)
        SetBlipColour(blip, Config.Markers.BlipColor)
        SetBlipScale(blip, 0.8)
        SetBlipDisplay(blip, 2)
        HC.SetBlipName(blip, m.label)
        current.blips[#current.blips + 1] = blip
    end
end

function Markers.Count()
    return #current.list
end

function Markers.Enter(veh)
    current.netId = NetworkGetNetworkIdFromEntity(veh)
    TriggerServerEvent('xenon_helicam:markers:request', current.netId)
end

function Markers.Leave()
    current.netId = nil
    current.list = {}
    clearBlips()
end

function Markers.Add(veh, pos)
    TriggerServerEvent('xenon_helicam:markers:add', NetworkGetNetworkIdFromEntity(veh), pos)
end

function Markers.RemoveLast(veh)
    if #current.list == 0 then
        HC.Notify('no_markers', 'error')
        return
    end
    TriggerServerEvent('xenon_helicam:markers:removeLast', NetworkGetNetworkIdFromEntity(veh))
end

function Markers.Clear(veh)
    TriggerServerEvent('xenon_helicam:markers:clear', NetworkGetNetworkIdFromEntity(veh))
end

RegisterNetEvent('xenon_helicam:markers:sync', function(netId, list, reason)
    if netId ~= current.netId then return end
    current.list = list or {}
    rebuildBlips()
    if reason then HC.Notify(reason, 'success') end
end)

-- 3D rings (+ labels while looking through the camera)
CreateThread(function()
    while true do
        if current.netId and #current.list > 0 then
            local myPos = GetEntityCoords(PlayerPedId())
            local c = Config.Markers.Color
            local inCam = HC.CamState and HC.CamState.active
            for _, m in ipairs(current.list) do
                local p = m.coords
                if #(p - myPos) < Config.Markers.DrawDistance then
                    DrawMarker(25, p.x, p.y, p.z + 0.05, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
                        10.0, 10.0, 10.0, c[1], c[2], c[3], 200, false, false, 2, false, nil, nil, false)
                    if inCam then
                        HC.DrawText3D(vector3(p.x, p.y, p.z + 2.0), ('#%s'):format(m.id), 0.35)
                    end
                end
            end
            Wait(0)
        else
            Wait(500)
        end
    end
end)

AddEventHandler('onResourceStop', function(res)
    if res == GetCurrentResourceName() then clearBlips() end
end)
