local markers = {}      -- [netId] = { nextId, list = { { id, coords, label } } }
local spotlights = {}   -- [netId] = src
local lastSpotUpdate = {}
local accessCache = {}  -- [src] = { ok, expires }

local ACCESS_TTL = 15000

---------------------------------------------------------------------------
-- Helpers
---------------------------------------------------------------------------
local function hasAccess(src, fresh)
    local now = GetGameTimer()
    local cached = accessCache[src]
    if not fresh and cached and cached.expires > now then return cached.ok end
    local ok = Bridge.HasAccess(src)
    accessCache[src] = { ok = ok, expires = now + ACCESS_TTL }
    return ok
end

local function vehicleOf(src)
    local ped = GetPlayerPed(src)
    if not ped or ped == 0 then return 0 end
    return GetVehiclePedIsIn(ped, false)
end

-- player must sit in the aircraft with this network id
local function aircraftOf(src, netId)
    if type(netId) ~= 'number' then return nil end
    local veh = vehicleOf(src)
    if veh == 0 or NetworkGetNetworkIdFromEntity(veh) ~= netId then return nil end
    return veh
end

local function occupants(veh)
    local list = {}
    for _, id in ipairs(GetPlayers()) do
        local src = tonumber(id)
        if vehicleOf(src) == veh then list[#list + 1] = src end
    end
    return list
end

local function syncMarkers(netId, veh, target, reason)
    local list = markers[netId] and markers[netId].list or {}
    if target then
        TriggerClientEvent('xenon_helicam:markers:sync', target, netId, list, reason)
        return
    end
    for _, src in ipairs(occupants(veh)) do
        TriggerClientEvent('xenon_helicam:markers:sync', src, netId, list, reason)
    end
end

local function broadcastSpotlight(netId, veh, dir, except)
    local origin = GetEntityCoords(veh)
    local range = Config.Spotlight.SyncDistance
    for _, id in ipairs(GetPlayers()) do
        local src = tonumber(id)
        if src ~= except then
            local ped = GetPlayerPed(src)
            if ped ~= 0 and #(GetEntityCoords(ped) - origin) < range then
                TriggerClientEvent('xenon_helicam:spotlight:set', src, netId, dir)
            end
        end
    end
end

---------------------------------------------------------------------------
-- Access
---------------------------------------------------------------------------
RegisterNetEvent('xenon_helicam:requestAccess', function()
    local src = source
    TriggerClientEvent('xenon_helicam:access', src, hasAccess(src, true))
end)

---------------------------------------------------------------------------
-- Markers
---------------------------------------------------------------------------
RegisterNetEvent('xenon_helicam:markers:request', function(netId)
    local src = source
    local veh = aircraftOf(src, netId)
    if veh then syncMarkers(netId, veh, src) end
end)

RegisterNetEvent('xenon_helicam:markers:add', function(netId, coords)
    local src = source
    if not Config.Markers.Enabled or type(coords) ~= 'vector3' then return end
    local veh = aircraftOf(src, netId)
    if not veh or not hasAccess(src) then return end
    if #(coords - GetEntityCoords(veh)) > Config.Camera.MaxDistance + 500.0 then return end

    local entry = markers[netId]
    if not entry then
        entry = { nextId = 1, list = {} }
        markers[netId] = entry
    end
    if #entry.list >= Config.Markers.Limit then
        TriggerClientEvent('xenon_helicam:notify', src, 'marker_limit', 'error')
        return
    end

    local id = entry.nextId
    entry.nextId = id + 1
    entry.list[#entry.list + 1] = { id = id, coords = coords, label = _L('marker_label', id, os.date('%H:%M')) }
    syncMarkers(netId, veh, nil, 'marker_added')
end)

RegisterNetEvent('xenon_helicam:markers:removeLast', function(netId)
    local src = source
    local veh = aircraftOf(src, netId)
    local entry = markers[netId]
    if not veh or not entry or #entry.list == 0 or not hasAccess(src) then return end
    entry.list[#entry.list] = nil
    syncMarkers(netId, veh, nil, 'marker_removed')
end)

RegisterNetEvent('xenon_helicam:markers:clear', function(netId)
    local src = source
    local veh = aircraftOf(src, netId)
    if not veh or not hasAccess(src) then return end
    markers[netId] = nil
    syncMarkers(netId, veh, nil, 'markers_cleared')
end)

---------------------------------------------------------------------------
-- Spotlight
---------------------------------------------------------------------------
RegisterNetEvent('xenon_helicam:spotlight:update', function(netId, dir)
    local src = source
    if not Config.Spotlight.Enabled or type(dir) ~= 'vector3' then return end

    local now = GetGameTimer()
    if lastSpotUpdate[src] and now - lastSpotUpdate[src] < 50 then return end
    lastSpotUpdate[src] = now

    local veh = aircraftOf(src, netId)
    if not veh or not hasAccess(src) then return end

    local owner = spotlights[netId]
    if owner and owner ~= src and aircraftOf(owner, netId) then
        TriggerClientEvent('xenon_helicam:spotlight:denied', src)
        return
    end

    local len = #dir
    if len < 0.5 or len > 1.5 then return end

    spotlights[netId] = src
    broadcastSpotlight(netId, veh, dir / len, src)
end)

local function spotlightOff(netId)
    spotlights[netId] = nil
    TriggerClientEvent('xenon_helicam:spotlight:set', -1, netId, false)
end

RegisterNetEvent('xenon_helicam:spotlight:off', function(netId)
    if spotlights[netId] == source then spotlightOff(netId) end
end)

---------------------------------------------------------------------------
-- Cleanup
---------------------------------------------------------------------------
AddEventHandler('playerDropped', function()
    local src = source
    accessCache[src] = nil
    lastSpotUpdate[src] = nil
    for netId, owner in pairs(spotlights) do
        if owner == src then spotlightOff(netId) end
    end
end)

-- forget markers of aircraft that no longer exist
CreateThread(function()
    while true do
        Wait(60000)
        for netId in pairs(markers) do
            local veh = NetworkGetEntityFromNetworkId(netId)
            if not veh or veh == 0 or not DoesEntityExist(veh) then markers[netId] = nil end
        end
        for netId, owner in pairs(spotlights) do
            if not aircraftOf(owner, netId) then spotlightOff(netId) end
        end
    end
end)
