local access = { veh = 0, allowed = false }
local rappelArmedUntil = 0

RegisterNetEvent('xenon_helicam:access', function(allowed)
    access.allowed = allowed == true
end)

local function onEnterAircraft(veh)
    access.veh = veh
    access.allowed = not Config.Access.Enabled
    if Config.Access.Enabled then
        TriggerServerEvent('xenon_helicam:requestAccess')
    end
    if Config.Markers.Enabled then HC.Markers.Enter(veh) end
end

local function onLeaveAircraft()
    access.veh = 0
    access.allowed = false
    rappelArmedUntil = 0
    HC.Markers.Leave()
end

local function tryOpenCamera(veh, ped)
    if not access.allowed then
        HC.Notify('no_access', 'error')
    elseif not HC.IsAllowedSeat(veh, ped) then
        HC.Notify('bad_seat', 'error')
    elseif GetEntityHeightAboveGround(veh) < Config.Aircraft.MinHeight then
        HC.Notify('not_airborne', 'error')
    else
        HC.Sound()
        HC.Cam.Start(veh)
    end
end

local function tryRappel(veh, ped)
    if not IsThisModelAHeli(GetEntityModel(veh)) then return end
    if GetPedInVehicleSeat(veh, 1) ~= ped and GetPedInVehicleSeat(veh, 2) ~= ped then
        HC.Notify('rappel_seat', 'error')
        HC.Sound('5_Second_Timer', 'DLC_HEISTS_GENERAL_FRONTEND_SOUNDS')
        return
    end
    if GetEntityHeightAboveGround(veh) < Config.Aircraft.MinHeight then return end

    local now = GetGameTimer()
    if now < rappelArmedUntil then
        rappelArmedUntil = 0
        HC.Sound()
        TaskRappelFromHeli(ped, 1)
    else
        rappelArmedUntil = now + 3000
        HC.Notify('rappel_confirm', 'info')
    end
end

CreateThread(function()
    while true do
        local sleep = 500
        local ped = PlayerPedId()
        local veh = GetVehiclePedIsIn(ped, false)

        if veh ~= 0 and HC.IsSupportedAircraft(veh) then
            if access.veh ~= veh then onEnterAircraft(veh) end
            sleep = 0

            if not HC.CamState.active and GetGameTimer() - HC.CamState.lastStop > 500 then
                if HC.Pressed('toggle') and not IsControlPressed(0, 25) then
                    tryOpenCamera(veh, ped)
                end
                if Config.Rappel.Enabled and HC.Pressed('rappel') then
                    tryRappel(veh, ped)
                end
            end
        elseif access.veh ~= 0 then
            onLeaveAircraft()
        end

        Wait(sleep)
    end
end)

RegisterCommand(Config.Command, function(_, args)
    local sub = (args[1] or ''):lower()
    if sub == 'help' then
        HC.Hud.Help()
    elseif sub == 'clear' then
        HC.Cam.ClearMeasurement()
        local veh = GetVehiclePedIsIn(PlayerPedId(), false)
        if veh ~= 0 and access.veh == veh and Config.Markers.Enabled then
            HC.Markers.Clear(veh)
        end
    elseif sub == 'exit' or sub == 'reset' then
        HC.Cam.Stop()
    else
        TriggerEvent('chat:addMessage', {
            color = { 124, 92, 255 },
            args = { 'HeliCam', _L('cmd_usage', Config.Command) },
        })
    end
end, false)

TriggerEvent('chat:addSuggestion', '/' .. Config.Command, _L('cmd_help'), {
    { name = 'option', help = 'help | clear | exit' },
})
