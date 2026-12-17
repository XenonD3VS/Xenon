-- Pohled kamery: scripted kamera (FiveM nativy), ovládání, efekty, bezpečný úklid
CameraView = {}

local state = nil       -- aktivní pohled
local exp = math.exp

local function anyPressed(list)
    for _, c in ipairs(list) do
        if IsDisabledControlPressed(0, c) then return true end
    end
    return false
end

local function anyJust(list)
    for _, c in ipairs(list) do
        if IsDisabledControlJustPressed(0, c) then return true end
    end
    return false
end

-- Úklid: idempotentní, bezpečné volat kdykoli (smrt, zastavení resource, odebrání kamery)
local function cleanup(opts)
    if not state then return end
    local s = state
    state = nil
    Client.viewing = false

    RenderScriptCams(false, false, 0, true, false)
    if s.cam then DestroyCam(s.cam, false) end
    ClearFocus()
    NewLoadSceneStop()
    ClearTimecycleModifier()
    SetNightvision(false)
    if s.radar then DisplayRadar(true) end

    local ped = PlayerPedId()
    if s.method == 'teleport' and s.returnPos then
        SetEntityCoordsNoOffset(ped, s.returnPos.x, s.returnPos.y, s.returnPos.z, false, false, false)
        SetEntityHeading(ped, s.returnPos.h or 0.0)
    end
    FreezeEntityPosition(ped, false)
    SetEntityVisible(ped, true, false)
    SetEntityCollision(ped, true, true)
    SetEntityInvincible(ped, s.wasInvincible or false)

    Client.NUI('camHud', { visible = false })
    lib.callback('cctv_system:leaveView', false, function() end)

    if opts and opts.message then Client.Notify(opts.message, 'inform') end
    if IsScreenFadedOut() then DoScreenFadeIn((opts and opts.silent) and 0 or 300) end
    if not (opts and opts.silent) then
        if s.fromTablet and Config.View.returnToTablet and not (opts and opts.noTablet) then
            CreateThread(function() Wait(200) Tablet.Open(nil) end)
        end
    end
end

local function exitView(opts)
    if not state then return end
    if opts and opts.silent then return cleanup(opts) end
    DoScreenFadeOut(250)
    local t = 0
    while not IsScreenFadedOut() and t < 30 do Wait(10); t = t + 1 end
    cleanup(opts)
end

local function viewControlsText(camType)
    local list = { U.L('ctrl_exit') }
    if camType ~= 'STATIC' then
        list[#list + 1] = U.L('ctrl_pan')
        list[#list + 1] = U.L('ctrl_tilt')
        list[#list + 1] = U.L('ctrl_zoom')
        list[#list + 1] = U.L('ctrl_speed')
    end
    if Config.View.allowNightVision then list[#list + 1] = U.L('ctrl_night') end
    return list
end

local function pushHud(s)
    Client.NUI('camHud', {
        visible = true, id = s.id, name = s.name, category = s.category ~= '' and U.CategoryLabel(s.category) or '',
        location = s.location, status = s.status, camType = s.type, controls = viewControlsText(s.type),
    })
end

-- Spuštění pohledu kamery
function CameraView.Start(id, fromTablet)
    if Client.viewing or Client.placing then return false end
    local ped = PlayerPedId()
    if IsPedInAnyVehicle(ped, false) then Client.Notify(U.L('leave_vehicle'), 'error') return false end
    if IsEntityDead(ped) then return false end

    local ok, data = lib.callback.await('cctv_system:view', false, id)
    if not ok then Client.Notify(data or U.L('error_generic'), 'error') return false end

    DoScreenFadeOut(250)
    local t = 0
    while not IsScreenFadedOut() and t < 30 do Wait(10); t = t + 1 end

    local cfgV = Config.View
    local typeCfg = data.typeConfig
    local s = {
        id = data.id, name = data.name, category = data.category, status = data.status, type = data.type,
        method = cfgV.method, fromTablet = fromTablet,
        radar = not IsRadarHidden(),
        wasInvincible = GetPlayerInvincible(PlayerId()),
        returnPos = data.returnPos,
        location = Client.Location(data.x, data.y, data.z),
    }
    if s.method == 'teleport' and not s.returnPos then
        local c = GetEntityCoords(ped)
        s.returnPos = { x = c.x, y = c.y, z = c.z, h = GetEntityHeading(ped) }
    end
    state = s
    Client.viewing = true

    if cfgV.hideRadar then DisplayRadar(false) end
    FreezeEntityPosition(ped, true)
    if cfgV.invincible or s.method == 'teleport' then SetEntityInvincible(ped, true) end

    -- Pozice a směr objektivu
    local px, py, pz = U.LocalToWorld(data.x, data.y, data.z, data.rx, data.ry, data.rz, data.view.offset.x, data.view.offset.y, data.view.offset.z)
    local baseYaw, basePitch, roll = data.rz + data.view.yaw, data.rx + data.view.pitch, data.ry

    if s.method == 'teleport' then
        SetEntityVisible(ped, false, false)
        SetEntityCollision(ped, false, false)
        SetEntityCoordsNoOffset(ped, px, py, pz, false, false, false)
    end
    SetFocusPosAndVel(px, py, pz, 0.0, 0.0, 0.0)
    RequestCollisionAtCoord(px, py, pz)
    NewLoadSceneStartSphere(px, py, pz, cfgV.loadSceneRadius, 0)
    local waited = 0
    while not IsNewLoadSceneLoaded() and waited < 3000 do Wait(50); waited = waited + 50 end

    local fovDefault = typeCfg.fovDefault or 50.0
    s.cam = CreateCamWithParams('DEFAULT_SCRIPTED_CAMERA', px, py, pz, basePitch, roll, baseYaw, fovDefault, false, 2)
    SetCamActive(s.cam, true)
    RenderScriptCams(true, false, 0, true, false)

    if cfgV.timecycle and cfgV.timecycle ~= '' then
        SetTimecycleModifier(cfgV.timecycle)
        SetTimecycleModifierStrength(cfgV.timecycleStrength or 0.9)
    end

    pushHud(s)
    DoScreenFadeIn(300)

    -- Smyčka pohledu (běží jen během sledování)
    CreateThread(function()
        local targetPan, targetTilt, targetFov = 0.0, 0.0, fovDefault
        local curPan, curTilt, curFov = 0.0, 0.0, fovDefault
        local night = false
        local lastTele, lastClock = 0, 0
        local startHealth = GetEntityHealth(ped)
        local zoomStep = typeCfg.zoomStep or 3.0

        while state == s do
            Wait(0)
            local dt = GetFrameTime()
            local me = PlayerPedId()

            DisableAllControlActions(0)
            HideHudAndRadarThisFrame()
            ThefeedHideThisFrame()

            if anyJust(cfgV.controls.exit) or IsEntityDead(me) then
                exitView()
                break
            end
            if cfgV.exitOnDamage and s.method ~= 'teleport' and GetEntityHealth(me) < startHealth then
                exitView({ message = U.L('view_interrupted') })
                break
            end
            startHealth = GetEntityHealth(me)

            if cfgV.allowNightVision and IsDisabledControlJustPressed(0, cfgV.controls.nightVision) then
                night = not night
                SetNightvision(night)
            end

            if s.status ~= 'destroyed' then
                local mult = 1.0
                if IsDisabledControlPressed(0, cfgV.controls.fast) then mult = cfgV.fastMultiplier
                elseif IsDisabledControlPressed(0, cfgV.controls.slow) then mult = cfgV.slowMultiplier end
                local sens = cfgV.sensitivity
                local fovScale = curFov / fovDefault

                if typeCfg.canPan then
                    local dir = 0.0
                    if anyPressed(cfgV.controls.panLeft) then dir = dir + 1.0 end
                    if anyPressed(cfgV.controls.panRight) then dir = dir - 1.0 end
                    targetPan = targetPan + dir * (typeCfg.panSpeed or 35.0) * sens * mult * fovScale * dt
                    if cfgV.mouseLook then
                        targetPan = targetPan - GetDisabledControlNormal(0, 1) * cfgV.mouseSensitivity * sens * fovScale
                    end
                    if typeCfg.fullRotation then
                        if targetPan > 360.0 then targetPan = targetPan - 360.0; curPan = curPan - 360.0
                        elseif targetPan < -360.0 then targetPan = targetPan + 360.0; curPan = curPan + 360.0 end
                    else
                        local lim = typeCfg.panLimit or 70.0
                        targetPan = U.Clamp(targetPan, -lim, lim)
                    end
                end
                if typeCfg.canTilt then
                    local dir = 0.0
                    if anyPressed(cfgV.controls.tiltUp) then dir = dir + 1.0 end
                    if anyPressed(cfgV.controls.tiltDown) then dir = dir - 1.0 end
                    targetTilt = targetTilt + dir * (typeCfg.tiltSpeed or 25.0) * sens * mult * fovScale * dt
                    if cfgV.mouseLook then
                        targetTilt = targetTilt - GetDisabledControlNormal(0, 2) * cfgV.mouseSensitivity * sens * fovScale
                    end
                    targetTilt = U.Clamp(targetTilt, -(typeCfg.tiltDown or 45.0), typeCfg.tiltUp or 25.0)
                end
                if typeCfg.canZoom then
                    local fovMin, fovMax = typeCfg.fovMin or 15.0, typeCfg.fovMax or 60.0
                    for _, c in ipairs(cfgV.controls.zoomIn) do
                        if c == 241 or c == 242 then
                            if IsDisabledControlJustPressed(0, c) then targetFov = targetFov - zoomStep end
                        elseif IsDisabledControlPressed(0, c) then
                            targetFov = targetFov - (typeCfg.zoomSpeed or 30.0) * mult * dt
                        end
                    end
                    for _, c in ipairs(cfgV.controls.zoomOut) do
                        if c == 241 or c == 242 then
                            if IsDisabledControlJustPressed(0, c) then targetFov = targetFov + zoomStep end
                        elseif IsDisabledControlPressed(0, c) then
                            targetFov = targetFov + (typeCfg.zoomSpeed or 30.0) * mult * dt
                        end
                    end
                    targetFov = U.Clamp(targetFov, fovMin, fovMax)
                end

                local k = 1.0 - exp(-cfgV.smoothing * dt)
                curPan = curPan + (targetPan - curPan) * k
                curTilt = curTilt + (targetTilt - curTilt) * k
                curFov = curFov + (targetFov - curFov) * k
                SetCamRot(s.cam, basePitch + curTilt, roll, baseYaw + curPan, 2)
                SetCamFov(s.cam, curFov)

                local now = GetGameTimer()
                if now - lastTele > 200 then
                    lastTele = now
                    Client.NUI('camTelemetry', {
                        zoom = typeCfg.canZoom and U.Round(fovDefault / curFov, 1) or nil,
                        pan = typeCfg.canPan and U.Round(curPan, 0) or nil,
                        tilt = typeCfg.canTilt and U.Round(curTilt, 0) or nil,
                    })
                end
            end

            local now = GetGameTimer()
            if now - lastClock > 1000 then
                lastClock = now
                Client.NUI('camClock', { time = ('%02d:%02d:%02d'):format(GetClockHours(), GetClockMinutes(), GetClockSeconds()) })
            end
        end
    end)
    return true
end

-- Stav kamery se změnil (poškození / oprava) během sledování
RegisterNetEvent('cctv_system:client:status', function(id, status)
    if state and state.id == id then
        state.status = status
        Client.NUI('camStatus', { status = status })
    end
end)

-- Kamera byla odstraněna / přístup odebrán
RegisterNetEvent('cctv_system:client:forceLeave', function(id)
    if state and state.id == id then exitView({ message = U.L('camera_removed_view'), noTablet = false }) end
end)

function CameraView.Stop() exitView() end
function CameraView.IsActive() return state ~= nil end

-- Pojistky: zastavení resource nesmí nechat hráče v kameře
AddEventHandler('onClientResourceStop', function(res)
    if res == GetCurrentResourceName() and state then cleanup({ silent = true }) end
end)

-- Kdyby hráč zemřel / byl restartován mimo smyčku
AddEventHandler('baseevents:onPlayerDied', function() if state then exitView() end end)
