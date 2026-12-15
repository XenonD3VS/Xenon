local ESX = exports['es_extended']:getSharedObject()
local downed, downSince, respawnHeld = false, 0, 0
local isEms, busy = false, false
local DEAD_DICT, DEAD_ANIM = 'dead', 'dead_a'

local function updateJob(job)
    isEms = job and job.name == Config.Job and job.grade >= Config.MinGrade
end
CreateThread(function()
    while not ESX.IsPlayerLoaded() do Wait(500) end
    updateJob(ESX.GetPlayerData().job)
end)
RegisterNetEvent('esx:playerLoaded', function(data) updateJob(data.job) end)
RegisterNetEvent('esx:setJob', function(job) updateJob(job) end)

local function drawText(txt, x, y, scale, r, g, b)
    SetTextFont(4); SetTextScale(scale, scale); SetTextColour(r or 255, g or 255, b or 255, 255)
    SetTextOutline(); SetTextCentre(true)
    BeginTextCommandDisplayText('STRING'); AddTextComponentSubstringPlayerName(txt)
    EndTextCommandDisplayText(x, y)
end
local function helpText(msg)
    BeginTextCommandDisplayHelp('STRING'); AddTextComponentSubstringPlayerName(msg)
    EndTextCommandDisplayHelp(0, false, false, -1)
end
local function fmt(s) return ('%d:%02d'):format(s // 60, s % 60) end
local function notify(m) ESX.ShowNotification(m) end

local function loadAnim(d)
    RequestAnimDict(d); while not HasAnimDictLoaded(d) do Wait(0) end
end

-- ===== Zraněný stav =====
local function enterDown()
    downed, downSince = true, GetGameTimer()
    local ped = PlayerPedId()
    local c, h = GetEntityCoords(ped), GetEntityHeading(ped)
    NetworkResurrectLocalPlayer(c.x, c.y, c.z, h, true, false)
    ped = PlayerPedId()
    SetEntityHealth(ped, 150)
    SetEntityInvincible(ped, true)
    ClearPedTasksImmediately(ped)
    TriggerServerEvent('xenon_ems:setDown', true)
end

local function leaveDown(health)
    downed = false
    local ped = PlayerPedId()
    SetEntityInvincible(ped, false)
    ClearPedTasksImmediately(ped)
    SetEntityHealth(ped, health or 150)
    TriggerServerEvent('xenon_ems:setDown', false)
end

CreateThread(function()
    while true do
        Wait(250)
        if not downed and IsEntityDead(PlayerPedId()) then enterDown() end
    end
end)

CreateThread(function()
    loadAnim(DEAD_DICT)
    while true do
        if downed then
            Wait(0)
            local ped = PlayerPedId()
            if IsPedInAnyVehicle(ped, false) then
                TaskLeaveVehicle(ped, GetVehiclePedIsIn(ped, false), 4160)
            elseif not IsEntityPlayingAnim(ped, DEAD_DICT, DEAD_ANIM, 3) then
                TaskPlayAnim(ped, DEAD_DICT, DEAD_ANIM, 8.0, -8.0, -1, 1, 0, false, false, false)
            end
            DisableAllControlActions(0)
            for _, k in ipairs({ 1, 2, 245, 249, Config.Keys.primary, Config.Keys.call }) do EnableControlAction(0, k, true) end

            local left = Config.RespawnWait - (GetGameTimer() - downSince) // 1000
            drawText(Config.Lang.downed, 0.5, 0.80, 0.9, 220, 40, 40)
            helpText(Config.Lang.callEms .. '\n' ..
                (left > 0 and Config.Lang.respawnIn:format(fmt(left)) or Config.Lang.respawn:format(Config.RespawnFee)))
            if IsControlJustPressed(0, Config.Keys.call) then
                local c = GetEntityCoords(ped)
                TriggerServerEvent('xenon_ems:call', c)
            end
            if left <= 0 and IsDisabledControlPressed(0, Config.Keys.primary) or (left <= 0 and IsControlPressed(0, Config.Keys.primary)) then
                respawnHeld = respawnHeld + GetFrameTime() * 1000
                local w = math.min(respawnHeld / Config.RespawnHold, 1.0)
                DrawRect(0.5, 0.86, 0.15, 0.012, 30, 30, 30, 200)
                DrawRect(0.5 - 0.075 * (1 - w), 0.86, 0.15 * w, 0.012, 224, 168, 46, 230)
                if respawnHeld >= Config.RespawnHold then respawnHeld = 0; TriggerServerEvent('xenon_ems:respawn') end
            else
                respawnHeld = 0
            end
        else
            Wait(500)
        end
    end
end)

RegisterNetEvent('xenon_ems:doRevive', function(health)
    if downed then leaveDown(health); notify(Config.Lang.revived) end
end)
RegisterNetEvent('esx_ambulancejob:revive', function() if downed then leaveDown(200) end end) -- kompatibilita
RegisterNetEvent('xenon_ems:doHeal', function()
    SetEntityHealth(PlayerPedId(), GetEntityMaxHealth(PlayerPedId())); notify(Config.Lang.healed)
end)
RegisterNetEvent('xenon_ems:doRespawn', function(coords, heading)
    DoScreenFadeOut(800); while not IsScreenFadedOut() do Wait(0) end
    local ped = PlayerPedId()
    SetEntityCoords(ped, coords.x, coords.y, coords.z, false, false, false, false)
    SetEntityHeading(ped, heading)
    leaveDown(200)
    Wait(500); DoScreenFadeIn(800)
end)

-- ===== Záchranář: nejbližší pacient =====
local function nearestPatient()
    local me, best, bd = GetEntityCoords(PlayerPedId()), nil, Config.InteractDistance
    for _, pid in ipairs(GetActivePlayers()) do
        if pid ~= PlayerId() then
            local p = GetPlayerPed(pid)
            local d = #(me - GetEntityCoords(p))
            if d < bd then best, bd = pid, d end
        end
    end
    return best
end

local function progress(label, ms, anim)
    busy = true
    local ped = PlayerPedId()
    if anim then loadAnim(anim[1]); TaskPlayAnim(ped, anim[1], anim[2], 8.0, -8.0, -1, 1, 0, false, false, false) end
    local start = GetGameTimer()
    while GetGameTimer() - start < ms do
        Wait(0)
        local w = (GetGameTimer() - start) / ms
        drawText(label, 0.5, 0.88, 0.45)
        DrawRect(0.5, 0.925, 0.15, 0.012, 30, 30, 30, 200)
        DrawRect(0.5 - 0.075 * (1 - w), 0.925, 0.15 * w, 0.012, 224, 168, 46, 230)
        DisableControlAction(0, 30, true); DisableControlAction(0, 31, true)
    end
    ClearPedTasks(ped)
    busy = false
end

CreateThread(function()
    while true do
        if isEms and not downed and not busy then
            local pid = nearestPatient()
            if pid then
                Wait(0)
                local sid = GetPlayerServerId(pid)
                local ped = GetPlayerPed(pid)
                local isDown = Player(sid).state.xemsDown
                if isDown then
                    helpText(Config.Lang.revive)
                    if IsControlJustPressed(0, Config.Keys.primary) then
                        progress(Config.Lang.reviving, Config.ReviveTime, { 'mini@cpr@char_a@cpr_str', 'cpr_pumpchest' })
                        TriggerServerEvent('xenon_ems:revive', sid)
                    end
                else
                    local pct = math.floor((GetEntityHealth(ped) - 100) / (GetEntityMaxHealth(ped) - 100) * 100)
                    if pct < 100 then
                        helpText(Config.Lang.heal:format(pct))
                        if IsControlJustPressed(0, Config.Keys.secondary) then
                            progress(Config.Lang.healing, Config.HealTime, { 'amb@medic@standing@tendtodead@idle_a', 'idle_a' })
                            TriggerServerEvent('xenon_ems:heal', sid)
                        end
                    end
                end
            else
                Wait(300)
            end
        else
            Wait(500)
        end
    end
end)

-- ===== Alert pro EMS =====
RegisterNetEvent('xenon_ems:alert', function(sid, coords)
    notify(Config.Lang.alert)
    local blip = AddBlipForCoord(coords.x, coords.y, coords.z)
    SetBlipSprite(blip, 153); SetBlipColour(blip, 1); SetBlipScale(blip, 1.1); SetBlipFlashes(blip, true)
    BeginTextCommandSetBlipName('STRING'); AddTextComponentString('Zraněný'); EndTextCommandSetBlipName(blip)
    SetNewWaypoint(coords.x, coords.y)
    SetTimeout(120000, function() RemoveBlip(blip) end)
end)

AddEventHandler('onResourceStop', function(r)
    if r == GetCurrentResourceName() and downed then SetEntityInvincible(PlayerPedId(), false) end
end)
