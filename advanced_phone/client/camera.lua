-- ============================================================================
--  Camera – uses the native GTA cell camera (proper selfie pose, free look)
--  The picture itself is captured in the NUI from the game view.
-- ============================================================================

local selfie = false

local function cellFrontCam(enable)
    return Citizen.InvokeNative(0x2491A93618B7D838, enable)
end

function Phone.CameraOpen(front)
    if Phone.camera then
        if front ~= selfie then Phone.CameraFlip() end
        return
    end
    Phone.camera = true
    selfie = front == true

    -- our own prop / animation would clash with the native phone
    local ped = PlayerPedId()
    ClearPedSecondaryTask(ped)
    Phone.Animate(nil)

    CreateMobilePhone(0)
    CellCamActivate(true, true)
    cellFrontCam(selfie)
    DisplayRadar(false)

    -- mouse controls the camera, cursor can be brought back with the focus key
    Phone.focus = false
    Phone.ApplyFocus()
    Phone.Send('camera', { state = 'opened', selfie = selfie, hint = Config.Camera.ShowControlsHint })

    CreateThread(function()
        while Phone.camera do
            HideHudComponentThisFrame(7)
            HideHudComponentThisFrame(8)
            HideHudComponentThisFrame(9)
            HideHudComponentThisFrame(6)
            HideHudComponentThisFrame(19)
            HideHelpTextThisFrame()

            DisableControlAction(0, 24, true)
            DisableControlAction(0, 25, true)
            DisableControlAction(0, 257, true)
            DisableControlAction(0, 263, true)
            DisableControlAction(0, 140, true)
            DisableControlAction(0, 14, true)
            DisableControlAction(0, 15, true)
            DisableControlAction(0, 16, true)
            DisableControlAction(0, 17, true)
            DisableControlAction(0, 37, true)
            DisableControlAction(0, 199, true)
            DisableControlAction(0, 200, true)
            DisableControlAction(0, 177, true)

            if not Phone.focus then
                if IsDisabledControlJustPressed(0, 24) or IsControlJustPressed(0, 191) then
                    Phone.Send('camera', { state = 'capture' })
                elseif IsControlJustPressed(0, 38) or IsControlJustPressed(0, 172) then
                    Phone.CameraFlip()
                elseif IsDisabledControlJustPressed(0, 14) or IsDisabledControlJustPressed(0, 16) then
                    Phone.Send('camera', { state = 'zoom', delta = -1 })
                elseif IsDisabledControlJustPressed(0, 15) or IsDisabledControlJustPressed(0, 17) then
                    Phone.Send('camera', { state = 'zoom', delta = 1 })
                elseif IsDisabledControlJustPressed(0, 177) or IsDisabledControlJustPressed(0, 200) or IsDisabledControlJustPressed(0, 25) then
                    Phone.Send('camera', { state = 'exit' })
                    Phone.CameraClose()
                end
            end
            if IsEntityDead(PlayerPedId()) then Phone.CameraClose() end
            Wait(0)
        end
    end)
end

function Phone.CameraFlip()
    if not Phone.camera then return end
    selfie = not selfie
    cellFrontCam(selfie)
    Phone.Send('camera', { state = 'flipped', selfie = selfie })
end

function Phone.CameraClose()
    if not Phone.camera then return end
    Phone.camera = false
    cellFrontCam(false)
    CellCamActivate(false, false)
    DestroyMobilePhone()
    DisplayRadar(true)
    Phone.focus = true
    Phone.ApplyFocus()
    Phone.Send('camera', { state = 'closed' })
    Phone.RefreshAnim()
end

-- ------------------------------------------------------- screenshot-basic
-- Fallback (and Config.Camera.Preview = 'screenshot'): the UI asks for frames of the game.
-- With CellCamActivate the whole game screen shows what the phone camera sees, so a
-- screenshot of the game is exactly the camera picture (screenshot-basic does not capture NUI).
local shotBusy = false

RegisterNUICallback('cameraShot', function(data, cb)
    if GetResourceState('screenshot-basic') ~= 'started' then return cb({ error = 'no_screenshot' }) end
    if shotBusy and data.preview then return cb({ error = 'busy' }) end
    local done = false
    local preview = data.preview == true
    if not preview then shotBusy = true end
    local quality = preview and (Config.Camera.PreviewQuality or 0.3) or (Config.Camera.PhotoQuality or 0.92)
    local ok = pcall(function()
        exports['screenshot-basic']:requestScreenshot({ encoding = 'jpg', quality = quality + 0.0 }, function(image)
            if done then return end
            done = true
            if not preview then shotBusy = false end
            if type(image) == 'string' and image:sub(1, 5) == 'data:' then cb({ image = image }) else cb({ error = 'failed' }) end
        end)
    end)
    if not ok then
        done = true
        if not preview then shotBusy = false end
        return cb({ error = 'failed' })
    end
    SetTimeout(6000, function()
        if done then return end
        done = true
        if not preview then shotBusy = false end
        cb({ error = 'timeout' })
    end)
end)
