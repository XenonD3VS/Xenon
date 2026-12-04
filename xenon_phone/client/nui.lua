-- ============================================================================
--  NUI callbacks
-- ============================================================================

RegisterNUICallback('ready', function(_, cb)
    Phone.nuiReady = true
    cb(true)
    Phone.Load()
end)

RegisterNUICallback('close', function(_, cb)
    Phone.Close()
    cb(true)
end)

-- generic proxy: UI -> server callback -> UI
RegisterNUICallback('server', function(req, cb)
    if type(req) ~= 'table' or type(req.name) ~= 'string' then return cb(false) end
    Phone.Server(req.name, req.data, function(res) cb(res) end)
end)

-- an input field got / lost focus – stop walking while typing
RegisterNUICallback('typing', function(data, cb)
    Phone.typing = data.value == true
    Phone.ApplyFocus()
    cb(true)
end)

RegisterNUICallback('settings', function(data, cb)
    if type(data) == 'table' then
        for k, v in pairs(data) do Phone.settings[k] = v end
    end
    cb(true)
end)

RegisterNUICallback('setWaypoint', function(data, cb)
    if tonumber(data.x) and tonumber(data.y) then
        SetNewWaypoint(tonumber(data.x) + 0.0, tonumber(data.y) + 0.0)
    end
    cb(true)
end)

RegisterNUICallback('location', function(_, cb)
    cb(Phone.GetLocation())
end)

RegisterNUICallback('world', function(_, cb)
    cb(Phone.GetWorldInfo())
end)

RegisterNUICallback('flashlight', function(data, cb)
    Phone.SetFlashlight(data.value == true)
    cb(true)
end)

RegisterNUICallback('camera', function(data, cb)
    if data.action == 'open' then
        Phone.CameraOpen(data.selfie == true)
    elseif data.action == 'close' then
        Phone.CameraClose()
    elseif data.action == 'flip' then
        Phone.CameraFlip()
    end
    cb(true)
end)

RegisterNUICallback('callState', function(data, cb)
    -- UI tells us when a call screen is active so the animation can follow
    Phone.inCall = data.inCall == true
    Phone.callActive = data.active == true
    Phone.RefreshAnim()
    cb(true)
end)

RegisterNUICallback('battery', function(data, cb)
    if data.lowPower ~= nil then Phone.settings.lowPower = data.lowPower == true end
    cb({ level = Phone.battery, charging = Phone.charging })
end)

RegisterNUICallback('playerName', function(_, cb)
    cb(GetPlayerName(PlayerId()))
end)
