HC = HC or {}

---------------------------------------------------------------------------
-- Controls
---------------------------------------------------------------------------
local camActions = {
    'toggle', 'vision', 'lock', 'reset', 'zoomIn', 'zoomOut',
    'marker', 'removeMarker', 'speed', 'streets', 'spotlight',
}

-- Game controls that would interfere with the camera (weapons, radio, phone, cinematic cam, ...)
local blockedControls = {
    24, 25, 26, 27, 37, 45, 68, 69, 70, 80, 81, 82, 85, 91, 92,
    99, 100, 114, 140, 141, 142, 257, 263, 264, 331,
}

function HC.ControlIndex(action)
    local c = Config.Controls[action]
    if not c then return nil end
    if IsUsingKeyboard(0) then return c.key end
    return c.pad or c.key
end

function HC.Pressed(action)
    local idx = HC.ControlIndex(action)
    return idx ~= nil and IsDisabledControlJustPressed(0, idx)
end

function HC.Held(action)
    local idx = HC.ControlIndex(action)
    return idx ~= nil and IsDisabledControlPressed(0, idx)
end

function HC.DisableCameraControls()
    for i = 1, #blockedControls do
        DisableControlAction(0, blockedControls[i], true)
    end
    for i = 1, #camActions do
        local c = Config.Controls[camActions[i]]
        if c then
            DisableControlAction(0, c.key, true)
            if c.pad then DisableControlAction(0, c.pad, true) end
        end
    end
end

function HC.IsFeatureEnabled(action)
    if action == 'marker' or action == 'removeMarker' then return Config.Markers.Enabled end
    if action == 'lock' then return Config.Lock.Enabled end
    if action == 'speed' then return Config.Speed.Enabled end
    if action == 'streets' then return Config.Streets.Enabled end
    if action == 'spotlight' then return Config.Spotlight.Enabled end
    if action == 'rappel' then return Config.Rappel.Enabled end
    if action == 'vision' then return Config.Vision.NightVision or Config.Vision.Thermal end
    return true
end

---------------------------------------------------------------------------
-- Maths / formatting
---------------------------------------------------------------------------
function HC.RotToDir(rot)
    local rx, rz = math.rad(rot.x), math.rad(rot.z)
    local c = math.abs(math.cos(rx))
    return vector3(-math.sin(rz) * c, math.cos(rz) * c, math.sin(rx))
end

-- GTA heading (0 = north, counter-clockwise) -> compass bearing (0 = north, clockwise)
function HC.Bearing(heading)
    return (360.0 - heading) % 360.0
end

local travelKeys = { 'travel_n', 'travel_e', 'travel_s', 'travel_w' }
function HC.TravelDir(heading)
    local b = HC.Bearing(heading)
    return _L(travelKeys[math.floor((b + 45.0) / 90.0) % 4 + 1])
end

local metric = Config.Units == 'metric'

function HC.Speed(ms)
    if metric then return ms * 3.6, 'km/h' end
    return ms * 2.236936, 'mph'
end

function HC.Length(m)
    if metric then return m, 'm' end
    return m * 3.28084, 'ft'
end

function HC.Round(n)
    return math.floor(n + 0.5)
end

---------------------------------------------------------------------------
-- Aircraft checks
---------------------------------------------------------------------------
local extraModels, blacklist = {}, {}
for _, m in ipairs(Config.Aircraft.Models or {}) do extraModels[GetHashKey(m)] = true end
for _, m in ipairs(Config.Aircraft.Blacklist or {}) do blacklist[GetHashKey(m)] = true end

function HC.IsSupportedAircraft(veh)
    local model = GetEntityModel(veh)
    if blacklist[model] then return false end
    if extraModels[model] then return true end
    return Config.Aircraft.AllHelicopters and IsThisModelAHeli(model)
end

function HC.IsAllowedSeat(veh, ped)
    local seats = Config.Aircraft.Seats
    if GetPedInVehicleSeat(veh, -1) == ped then return seats.pilot end
    if GetPedInVehicleSeat(veh, 0) == ped then return seats.copilot end
    return seats.rear
end

---------------------------------------------------------------------------
-- Misc
---------------------------------------------------------------------------
function HC.Sound(name, set)
    PlaySoundFrontend(-1, name or 'SELECT', set or 'HUD_FRONTEND_DEFAULT_SOUNDSET', true)
end

function HC.Notify(key, kind, ...)
    HC.Hud.Toast(_L(key, ...), kind)
end

function HC.SetBlipName(blip, text)
    BeginTextCommandSetBlipName('STRING')
    AddTextComponentSubstringPlayerName(text)
    EndTextCommandSetBlipName(blip)
end

function HC.DrawText3D(pos, text, scale)
    SetDrawOrigin(pos.x, pos.y, pos.z, 0)
    SetTextFont(4)
    SetTextScale(0.0, scale or 0.3)
    SetTextColour(255, 255, 255, 235)
    SetTextOutline()
    SetTextCentre(true)
    BeginTextCommandDisplayText('STRING')
    AddTextComponentSubstringPlayerName(text)
    EndTextCommandDisplayText(0.0, 0.0)
    ClearDrawOrigin()
end

RegisterNetEvent('xenon_helicam:notify', function(key, kind, ...)
    HC.Notify(key, kind, ...)
end)
