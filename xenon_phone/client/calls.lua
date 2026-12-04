-- ============================================================================
--  Calls – voice integration
-- ============================================================================

local voice = Config.Voice.System
local currentChannel

CreateThread(function()
    if voice == 'auto' then
        if GetResourceState('pma-voice') == 'started' then voice = 'pma-voice'
        elseif GetResourceState('saltychat') == 'started' then voice = 'saltychat' -- handled on the server
        elseif GetResourceState('mumble-voip') == 'started' then voice = 'mumble-voip'
        else voice = 'none' end
    end
end)

local function joinChannel(id)
    currentChannel = id
    if voice == 'pma-voice' then
        exports['pma-voice']:setCallChannel(id)
    elseif voice == 'mumble-voip' then
        exports['mumble-voip']:SetCallChannel(id)
    end
end

local function leaveChannel()
    if not currentChannel then return end
    currentChannel = nil
    if voice == 'pma-voice' then
        exports['pma-voice']:setCallChannel(0)
    elseif voice == 'mumble-voip' then
        exports['mumble-voip']:SetCallChannel(0)
    end
end

Phone.OnPush('call:incoming', function()
    Phone.inCall = true
end)

Phone.OnPush('call:connected', function(call)
    Phone.inCall = true
    Phone.callActive = true
    joinChannel(call.id)
    Phone.RefreshAnim()
end)

Phone.OnPush('call:ended', function()
    Phone.inCall = false
    Phone.callActive = false
    leaveChannel()
    Phone.RefreshAnim()
end)

-- the callee accepts through a server callback, the server answers with the call info
RegisterNUICallback('callAccepted', function(data, cb)
    if data and data.id then
        Phone.inCall = true
        Phone.callActive = true
        joinChannel(data.id)
        Phone.RefreshAnim()
    end
    cb(true)
end)

AddEventHandler('onResourceStop', function(res)
    if res == GetCurrentResourceName() then leaveChannel() end
end)
