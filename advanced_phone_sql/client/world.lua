-- ============================================================================
--  World: battery, signal, flashlight, nearby ringtones, weather + location
-- ============================================================================

-- ------------------------------------------------------------------ battery
local lastReported = 100

local function reportState(force)
    if force or math.abs(lastReported - Phone.battery) >= 5 or Phone.battery == 0 then
        lastReported = Phone.battery
        Phone.Server('phone:state', { battery = Phone.battery, signal = Phone.signal })
    end
end

function Phone.SetBattery(value, charging)
    if not Config.Battery.Enabled then value, charging = 100, false end
    value = math.floor(XPhone.Clamp(tonumber(value) or 0, 0, 100))
    local wasDead = Phone.dead
    Phone.battery = value
    Phone.dead = value <= 0
    if charging ~= nil then Phone.charging = charging end
    Phone.Send('battery', { level = value, charging = Phone.charging })
    if Phone.dead and not wasDead then
        if Phone.inCall then Phone.Server('call:end', {}) end
        if Phone.camera then Phone.CameraClose() end
        Phone.SetFlashlight(false)
    end
    reportState(Phone.dead ~= wasDead)
end

RegisterNetEvent('xphone:client:setBattery', function(value) Phone.SetBattery(value) end)

exports('GetBattery', function() return Phone.battery end)
exports('SetBattery', function(v) Phone.SetBattery(v) end)
exports('ChargePhone', function(amount) Phone.SetBattery(Phone.battery + (tonumber(amount) or 100)) end)
exports('IsPhoneDead', function() return Phone.dead end)

CreateThread(function()
    if not Config.Battery.Enabled then return end
    local acc = 0
    while true do
        Wait(1000)
        if Phone.loaded then
            local ped = PlayerPedId()
            local charging = Config.Battery.ChargeInVehicle and IsPedInAnyVehicle(ped, false) and GetIsVehicleEngineRunning(GetVehiclePedIsIn(ped, false))
            if charging ~= Phone.charging then
                Phone.charging = charging
                acc = 0
                Phone.Send('battery', { level = Phone.battery, charging = charging })
            end
            acc = acc + 1
            if charging then
                if acc >= Config.Battery.ChargeRate and Phone.battery < 100 then
                    acc = 0
                    Phone.SetBattery(Phone.battery + 1)
                end
            elseif Phone.battery > 0 then
                local interval = Phone.open and Config.Battery.DrainOpen or Config.Battery.DrainClosed
                if Phone.inCall or Phone.camera then interval = interval * 0.6 end
                if Phone.settings.lowPower then interval = interval * Config.Battery.LowPowerMultiplier end
                if acc >= interval then
                    acc = 0
                    Phone.SetBattery(Phone.battery - 1)
                end
            end
        end
    end
end)

-- ------------------------------------------------------------------- signal
CreateThread(function()
    while true do
        Wait(4000)
        if Phone.loaded then
            local bars = 4
            if Config.Signal.Enabled then
                local pos = GetEntityCoords(PlayerPedId())
                local best = 99999.0
                for _, t in ipairs(Config.Signal.Towers) do
                    local d = #(pos - t)
                    if d < best then best = d end
                end
                bars = 0
                for b = 4, 1, -1 do
                    if best <= Config.Signal.Ranges[b] then bars = b break end
                end
                -- inside interiors / underground the signal gets weaker
                if GetInteriorFromEntity(PlayerPedId()) ~= 0 then bars = bars - 1 end
                if pos.z < -10.0 then bars = bars - 2 end
                bars = XPhone.Clamp(bars, Config.Signal.MinBars or 0, 4)
            end
            if bars ~= Phone.signal then
                Phone.signal = bars
                Phone.Send('signal', { bars = bars })
                reportState(true)
            end
        end
    end
end)

-- --------------------------------------------------------------- flashlight
local flashOn = false

function Phone.SetFlashlight(value)
    flashOn = value == true and not Phone.dead
    LocalPlayer.state:set('xphoneFlash', flashOn, true)
    Phone.Send('flashlight', { value = flashOn })
end

CreateThread(function()
    while true do
        local sleep = 500
        local myPed = PlayerPedId()
        local myPos = GetEntityCoords(myPed)
        for _, player in ipairs(GetActivePlayers()) do
            local ped = GetPlayerPed(player)
            local state = Player(GetPlayerServerId(player)).state
            if state and state.xphoneFlash and DoesEntityExist(ped) then
                local pos = GetEntityCoords(ped)
                if #(pos - myPos) < 60.0 then
                    sleep = 0
                    local hand = GetPedBoneCoords(ped, 28422, 0.0, 0.0, 0.0)
                    local dir = GetEntityForwardVector(ped)
                    if player == PlayerId() and IsPlayerFreeAiming(player) then
                        local rot = GetGameplayCamRot(2)
                        local z, x = math.rad(rot.z), math.rad(rot.x)
                        dir = vector3(-math.sin(z) * math.abs(math.cos(x)), math.cos(z) * math.abs(math.cos(x)), math.sin(x))
                    end
                    DrawSpotLight(hand.x, hand.y, hand.z + 0.05, dir.x, dir.y, dir.z - 0.12, 255, 250, 235, 18.0, 6.0, 0.0, 28.0, 25.0)
                end
            end
        end
        Wait(sleep)
    end
end)

-- -------------------------------------------------------- nearby ringtones
local ringing = {}

RegisterNetEvent('xphone:client:ringNearby', function(src, ringtone, playing)
    if not playing then
        ringing[src] = nil
        Phone.Send('nearbyRing', { id = src, stop = true })
        return
    end
    if src == GetPlayerServerId(PlayerId()) then return end
    ringing[src] = ringtone or 'ripple'
    CreateThread(function()
        local maxDist = Config.Calls.NearbyRingDistance
        while ringing[src] do
            local player = GetPlayerFromServerId(src)
            local volume = 0.0
            if player ~= -1 then
                local d = #(GetEntityCoords(GetPlayerPed(player)) - GetEntityCoords(PlayerPedId()))
                volume = math.max(0.0, 1.0 - d / maxDist)
            end
            Phone.Send('nearbyRing', { id = src, ringtone = ringing[src], volume = volume * volume * 0.8 })
            Wait(300)
        end
        Phone.Send('nearbyRing', { id = src, stop = true })
    end)
    -- safety stop
    SetTimeout((Config.Calls.RingTime + 5) * 1000, function() ringing[src] = nil end)
end)

-- -------------------------------------------------------- weather + location
local weatherNames = {
    'EXTRASUNNY', 'CLEAR', 'NEUTRAL', 'SMOG', 'FOGGY', 'OVERCAST', 'CLOUDS', 'CLEARING',
    'RAIN', 'THUNDER', 'SNOW', 'BLIZZARD', 'SNOWLIGHT', 'XMAS', 'HALLOWEEN',
}
local weatherHashes = {}
for _, n in ipairs(weatherNames) do weatherHashes[GetHashKey(n)] = n end

function Phone.GetWorldInfo()
    local current = weatherHashes[GetPrevWeatherTypeHashName()] or 'CLEAR'
    local nextW = weatherHashes[GetNextWeatherTypeHashName()] or current
    return {
        weather = current,
        nextWeather = nextW,
        hour = GetClockHours(),
        minute = GetClockMinutes(),
        city = Config.CityName,
    }
end

function Phone.GetLocation()
    local pos = GetEntityCoords(PlayerPedId())
    local s1, s2 = GetStreetNameAtCoord(pos.x, pos.y, pos.z)
    local street = GetStreetNameFromHashKey(s1)
    local cross = s2 ~= 0 and GetStreetNameFromHashKey(s2) or nil
    local zone = GetLabelText(GetNameOfZone(pos.x, pos.y, pos.z))
    return {
        x = pos.x, y = pos.y, z = pos.z,
        heading = GetEntityHeading(PlayerPedId()),
        street = street, cross = cross, zone = zone ~= 'NULL' and zone or nil,
    }
end

-- game clock for the status bar when Config.RealTime = false
CreateThread(function()
    if Config.RealTime then return end
    while true do
        if Phone.loaded then
            Phone.Send('gameTime', { hour = GetClockHours(), minute = GetClockMinutes() })
        end
        Wait(2000)
    end
end)
