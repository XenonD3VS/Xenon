HC.Cam = {}
local Cam = HC.Cam
local cfg = Config.Camera

local VISION_TV, VISION_NV, VISION_FLIR = 1, 2, 3

local state = {
    active = false,
    stopRequested = false,
    lastStop = 0,
    vision = VISION_TV,
    fov = cfg.FovMax,
    lock = nil,
    lockStart = 0,
    lastLos = 0,
    spotlight = false,
    streets = false,
    meas = nil,         -- { pos, last, time }
    measResult = nil,   -- { data, untilTime }
}
HC.CamState = state

---------------------------------------------------------------------------
-- Vision modes
---------------------------------------------------------------------------
local function applyVision(mode)
    ClearTimecycleModifier()
    SetNightvision(false)
    SetSeethrough(false)
    HC.Thermal.SetActive(false)

    if mode == VISION_TV or mode == VISION_NV then
        SetTimecycleModifier('heliGunCam')
        SetTimecycleModifierStrength(0.3)
        if mode == VISION_NV then SetNightvision(true) end
    elseif mode == VISION_FLIR then
        if Config.Vision.ThermalMode == 'native' then
            SetSeethrough(true)
        else
            SetTimecycleModifier('NG_blackout')
            SetTimecycleModifierStrength(0.992)
            HC.Thermal.SetActive(true)
        end
    end
    state.vision = mode or VISION_TV
end

local function cycleVision()
    local order = { VISION_TV }
    if Config.Vision.NightVision then order[#order + 1] = VISION_NV end
    if Config.Vision.Thermal then order[#order + 1] = VISION_FLIR end
    local idx = 1
    for i, m in ipairs(order) do
        if m == state.vision then idx = i end
    end
    applyVision(order[idx % #order + 1])
end

---------------------------------------------------------------------------
-- Camera movement
---------------------------------------------------------------------------
local function clampPitch(p)
    return math.max(math.min(p, cfg.MaxPitch), cfg.MinPitch)
end

local function handleRotation(cam)
    local x = GetDisabledControlNormal(0, 220)
    local y = GetDisabledControlNormal(0, 221)
    if x == 0.0 and y == 0.0 then return end
    local rot = GetCamRot(cam, 2)
    local mult = GetCamFov(cam) / cfg.FovMax -- slower when zoomed in
    SetCamRot(cam, clampPitch(rot.x - y * cfg.SpeedY * mult), 0.0, rot.z - x * cfg.SpeedX * mult, 2)
end

local function handleZoom(cam)
    if IsUsingKeyboard(0) then
        if HC.Pressed('zoomIn') then state.fov = state.fov / cfg.ZoomStep end
        if HC.Pressed('zoomOut') then state.fov = state.fov * cfg.ZoomStep end
    else
        local f = 1.0 + (cfg.ZoomStep - 1.0) * 4.0 * GetFrameTime()
        if HC.Held('zoomIn') then state.fov = state.fov / f end
        if HC.Held('zoomOut') then state.fov = state.fov * f end
    end
    state.fov = math.max(math.min(state.fov, cfg.FovMax), cfg.FovMin)

    local current = GetCamFov(cam)
    local diff = state.fov - current
    if math.abs(diff) < 0.02 then
        if diff ~= 0.0 then SetCamFov(cam, state.fov) end
    else
        local t = 1.0 - (1.0 - cfg.ZoomSmoothing) ^ (GetFrameTime() * 60.0)
        SetCamFov(cam, current + diff * t)
    end
end

local function raycast(cam, veh)
    local origin = GetCamCoord(cam)
    local dest = origin + HC.RotToDir(GetCamRot(cam, 2)) * (cfg.MaxDistance + 300.0)
    local handle = StartExpensiveSynchronousShapeTestLosProbe(origin.x, origin.y, origin.z, dest.x, dest.y, dest.z, -1, veh, 7)
    local _, hit, coords, _, entity = GetShapeTestResult(handle)
    if hit == 1 or hit == true then
        local etype = (entity and entity ~= 0) and GetEntityType(entity) or 0
        if etype == 1 or etype == 2 then return coords, entity, dest end
        return coords, nil, dest
    end
    return nil, nil, dest
end

---------------------------------------------------------------------------
-- Lock
---------------------------------------------------------------------------
local function lockOn(cam, ent)
    state.lock = ent
    state.lockStart = GetGameTimer()
    state.lastLos = state.lockStart
    PointCamAtEntity(cam, ent, 0.0, 0.0, 0.0, true)
    HC.Sound('SELECT')
end

local function unlock(cam, lost)
    if not state.lock then return end
    local rot = GetCamRot(cam, 2)
    StopCamPointing(cam)
    SetCamRot(cam, clampPitch(rot.x), 0.0, rot.z, 2)
    state.lock = nil
    if lost then
        HC.Sound('5_Second_Timer', 'DLC_HEISTS_GENERAL_FRONTEND_SOUNDS')
        HC.Notify('lock_lost', 'error')
    else
        HC.Sound('SELECT')
    end
end

---------------------------------------------------------------------------
-- Speed estimator
---------------------------------------------------------------------------
local function measurementData(now)
    local m = state.meas
    if m then
        local elapsed = (now - m.time) / 1000.0
        local spd, unit = HC.Speed(0)
        local value = false
        if elapsed >= 1.0 then
            spd, unit = HC.Speed(#(m.last - m.pos) / elapsed)
            value = HC.Round(spd)
        end
        return { spd = value, unit = unit, t = math.floor(elapsed), done = false }
    end
    if state.measResult and now < state.measResult.untilTime then
        return state.measResult.data
    end
    return false
end

local function toggleMeasurement(now, hitPos)
    if state.meas then
        local data = measurementData(now)
        data.done = true
        state.measResult = { data = data, untilTime = now + 6000 }
        state.meas = nil
        HC.Sound('SELECT')
    elseif hitPos then
        state.meas = { pos = hitPos, last = hitPos, time = now }
        state.measResult = nil
        HC.Sound('SELECT')
        HC.Notify('speed_start', 'info')
    else
        HC.Notify('not_aiming', 'error')
    end
end

---------------------------------------------------------------------------
-- HUD payload
---------------------------------------------------------------------------
local function vehicleLabel(model)
    local name = GetDisplayNameFromVehicleModel(model)
    local label = GetLabelText(name)
    if not label or label == 'NULL' then return name end
    return label
end

local function entityInfo(ent, locked)
    local etype = GetEntityType(ent)
    if etype == 1 then
        local veh = GetVehiclePedIsIn(ent, false)
        if veh ~= 0 then return entityInfo(veh, locked) end
        local info = {
            kind = 'ped',
            model = _L(IsPedMale(ent) and 'hud_male' or 'hud_female'),
            dir = HC.TravelDir(GetEntityHeading(ent)),
        }
        if locked and Config.Lock.ShowTrueSpeed then
            local s, u = HC.Speed(GetEntitySpeed(ent))
            info.spd, info.unit = HC.Round(s), u
        end
        return info
    elseif etype == 2 then
        local info = {
            kind = 'vehicle',
            model = vehicleLabel(GetEntityModel(ent)),
            plate = GetVehicleNumberPlateText(ent),
            dir = HC.TravelDir(GetEntityHeading(ent)),
        }
        if locked and Config.Lock.ShowTrueSpeed then
            local s, u = HC.Speed(GetEntitySpeed(ent))
            info.spd, info.unit = HC.Round(s), u
        end
        return info
    end
    return false
end

local function positionInfo(pos, veh)
    local s, c = GetStreetNameAtCoord(pos.x, pos.y, pos.z)
    local zone = GetLabelText(GetNameOfZone(pos.x, pos.y, pos.z))
    local dist, unit = HC.Length(#(pos - GetEntityCoords(veh)))
    return {
        x = pos.x,
        y = pos.y,
        street = (s and s ~= 0) and GetStreetNameFromHashKey(s) or '',
        cross = (c and c ~= 0) and GetStreetNameFromHashKey(c) or '',
        zone = (zone and zone ~= 'NULL') and zone or '',
        dist = HC.Round(dist),
        distUnit = unit,
    }
end

local function hudPayload(veh, cam, now, hitPos, target)
    local rot = GetCamRot(cam, 2)
    local vpos = GetEntityCoords(veh)
    local fov = GetCamFov(cam)
    local acBearing = HC.Bearing(GetEntityHeading(veh))
    local camBearing = HC.Bearing(rot.z)
    local alt, altUnit = HC.Length(GetEntityHeightAboveGround(veh))
    local spd, spdUnit = HC.Speed(GetEntitySpeed(veh))

    return {
        vision = state.vision,
        zoom = cfg.FovMax / fov,
        fov = fov,
        cam = { bearing = camBearing, pitch = rot.x, rel = (camBearing - acBearing) % 360.0 },
        ac = {
            bearing = acBearing, x = vpos.x, y = vpos.y,
            alt = HC.Round(alt), altUnit = altUnit,
            spd = HC.Round(spd), spdUnit = spdUnit,
        },
        tgt = hitPos and positionInfo(hitPos, veh) or false,
        ent = target and entityInfo(target, state.lock ~= nil) or false,
        lock = state.lock and { t = math.floor((now - state.lockStart) / 1000) } or false,
        markers = HC.Markers.Count(),
        markerLimit = Config.Markers.Limit,
        markersEnabled = Config.Markers.Enabled,
        meas = Config.Speed.Enabled and measurementData(now) or false,
        spot = state.spotlight,
        streets = state.streets,
    }
end

---------------------------------------------------------------------------
-- Main camera loop
---------------------------------------------------------------------------
local function notifyToggle(active)
    TriggerEvent('xenon_helicam:cameraToggled', active)
    if Config.OnCameraToggle then pcall(Config.OnCameraToggle, active) end
end

local function cameraThread(veh)
    local cam = CreateCam('DEFAULT_SCRIPTED_FLY_CAMERA', true)
    AttachCamToEntity(cam, veh, cfg.Offset.x, cfg.Offset.y, cfg.Offset.z, true)
    SetCamRot(cam, 0.0, 0.0, GetEntityHeading(veh), 2)
    state.fov = cfg.FovMax
    SetCamFov(cam, state.fov)
    RenderScriptCams(true, false, 0, true, false)
    applyVision(VISION_TV)

    local radarWasHidden = IsRadarHidden()
    DisplayRadar(false)
    HC.Hud.Show(true, IsThisModelAHeli(GetEntityModel(veh)))
    notifyToggle(true)

    local blip = AddBlipForCoord(GetEntityCoords(veh))
    SetBlipSprite(blip, 123)
    SetBlipColour(blip, 1)
    SetBlipScale(blip, 0.5)
    SetBlipAlpha(blip, 0)
    HC.SetBlipName(blip, _L('blip_crosshair'))

    local startedAt = GetGameTimer()
    local lastHud = 0
    local hudVisible = true

    Wait(0)

    while not state.stopRequested do
        local now = GetGameTimer()
        local ped = PlayerPedId()

        if not DoesEntityExist(veh) or IsEntityDead(ped) or GetVehiclePedIsIn(ped, false) ~= veh
            or GetEntityHeightAboveGround(veh) < Config.Aircraft.MinHeight then
            break
        end

        HC.DisableCameraControls()

        if now - startedAt > 300 and HC.Pressed('toggle') then
            HC.Sound()
            break
        end

        if HC.Pressed('vision') and HC.IsFeatureEnabled('vision') then
            HC.Sound()
            cycleVision()
        end

        if HC.Pressed('reset') then
            unlock(cam)
            SetCamRot(cam, 0.0, 0.0, GetEntityHeading(veh), 2)
            state.fov = cfg.FovMax
            HC.Sound()
        end

        if Config.Streets.Enabled and HC.Pressed('streets') then
            state.streets = not state.streets
            HC.Streets.SetActive(state.streets)
            HC.Notify(state.streets and 'streets_on' or 'streets_off', 'info')
        end

        -- target acquisition
        local hitPos, target, endPos
        local lockKeyUsed = false

        if state.lock then
            local ent = state.lock
            if not DoesEntityExist(ent) or IsEntityInWater(ent) then
                unlock(cam, true)
            else
                if HasEntityClearLosToEntity(veh, ent, 17) then state.lastLos = now end
                local epos = GetEntityCoords(ent)
                if HC.Pressed('lock') then
                    lockKeyUsed = true
                    unlock(cam)
                elseif #(epos - GetEntityCoords(veh)) > cfg.MaxDistance
                    or now - state.lastLos > Config.Lock.LosTimeout * 1000 then
                    unlock(cam, true)
                else
                    target, hitPos, endPos = ent, epos, epos
                end
            end
        end

        if not state.lock then
            handleRotation(cam)
            local hit, ent, dest = raycast(cam, veh)
            hitPos, endPos = hit, dest
            if ent then
                target = ent
                if Config.Lock.Enabled and not lockKeyUsed and HC.Pressed('lock') then
                    if GetEntityType(ent) == 1 and not Config.Lock.AllowPeds then
                        HC.Notify('lock_peds_disabled', 'error')
                    elseif #(GetEntityCoords(ent) - GetEntityCoords(veh)) > cfg.MaxDistance then
                        HC.Notify('too_far', 'error')
                    else
                        lockOn(cam, ent)
                    end
                end
            end
        end

        handleZoom(cam)

        if hitPos then
            SetBlipCoords(blip, hitPos.x, hitPos.y, hitPos.z)
            SetBlipAlpha(blip, 255)
        else
            SetBlipAlpha(blip, 0)
        end

        -- markers
        if Config.Markers.Enabled then
            if HC.Pressed('marker') then
                if hitPos then HC.Markers.Add(veh, hitPos) else HC.Notify('not_aiming', 'error') end
            end
            if HC.Pressed('removeMarker') then HC.Markers.RemoveLast(veh) end
        end

        -- speed estimator
        if Config.Speed.Enabled then
            if HC.Pressed('speed') then toggleMeasurement(now, hitPos) end
            if state.meas then
                if hitPos then state.meas.last = hitPos end
                local p = state.meas.pos
                DrawMarker(25, p.x, p.y, p.z + 0.1, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
                    10.0, 10.0, 10.0, 109, 184, 215, 200, false, false, 2, false, nil, nil, false)
            end
        end

        -- spotlight
        if Config.Spotlight.Enabled and HC.Pressed('spotlight') then
            state.spotlight = not state.spotlight
            HC.Spotlight.SetLocal(veh, state.spotlight)
        end
        if state.spotlight then
            local aim = (target and GetEntityCoords(target)) or hitPos or endPos
            local dir = aim - GetCamCoord(cam)
            local len = #dir
            if len > 0.01 then HC.Spotlight.Update(dir / len) end
        end

        -- street overlay
        if state.streets then
            HC.Streets.SetCenter(hitPos or GetEntityCoords(veh))
            HC.Streets.Draw()
        end

        -- hide HUD in pause menu
        local paused = IsPauseMenuActive()
        if paused == hudVisible then
            hudVisible = not paused
            HC.Hud.SetVisible(hudVisible)
        end

        if now - lastHud >= 50 then
            lastHud = now
            HC.Hud.Update(hudPayload(veh, cam, now, hitPos, target))
        end

        Wait(0)
    end

    -- cleanup
    if state.spotlight then
        state.spotlight = false
        HC.Spotlight.SetLocal(veh, false)
    end
    if state.streets then
        state.streets = false
        HC.Streets.SetActive(false)
    end
    state.lock, state.meas, state.measResult = nil, nil, nil
    applyVision(nil)
    ClearTimecycleModifier()
    RenderScriptCams(false, false, 0, true, false)
    DestroyCam(cam, false)
    RemoveBlip(blip)
    DisplayRadar(not radarWasHidden)
    HC.Hud.Show(false)
    notifyToggle(false)

    state.active = false
    state.lastStop = GetGameTimer()
end

function Cam.Start(veh)
    if state.active then return end
    state.active = true
    state.stopRequested = false
    CreateThread(function() cameraThread(veh) end)
end

function Cam.Stop()
    if state.active then state.stopRequested = true end
end

function Cam.ClearMeasurement()
    state.meas, state.measResult = nil, nil
end

exports('IsCameraActive', function() return state.active end)

AddEventHandler('onResourceStop', function(res)
    if res ~= GetCurrentResourceName() or not state.active then return end
    RenderScriptCams(false, false, 0, true, false)
    ClearTimecycleModifier()
    SetNightvision(false)
    SetSeethrough(false)
    DisplayRadar(true)
end)
