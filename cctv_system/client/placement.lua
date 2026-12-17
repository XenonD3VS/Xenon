-- Instalace kamery: náhled, gizmo (kruhy os), pozicování, validace
Placement = {}

local C = Config.Placement.controls
local abs, sin, cos, rad, deg = math.abs, math.sin, math.cos, math.rad, math.deg

local function pressed(c) return IsControlJustPressed(0, c) or IsDisabledControlJustPressed(0, c) end

local function requestModel(name)
    local hash = joaat(name)
    if not IsModelInCdimage(hash) then return nil end
    RequestModel(hash)
    local t = 0
    while not HasModelLoaded(hash) and t < 100 do Wait(50); t = t + 1 end
    return HasModelLoaded(hash) and hash or nil
end

-- Paprsek z pohledu herní kamery
local function aimRay(maxDist, ignore)
    local origin = GetGameplayCamCoord()
    local rot = GetGameplayCamRot(2)
    local dx, dy, dz = U.RotToDir(rot.x, rot.z)
    local tx, ty, tz = origin.x + dx * maxDist, origin.y + dy * maxDist, origin.z + dz * maxDist
    local handle = StartExpensiveSynchronousShapeTestLosProbe(origin.x, origin.y, origin.z, tx, ty, tz, 1 | 16, ignore, 4)
    local _, hit, coords, normal = GetShapeTestResult(handle)
    return hit == 1, coords, normal, origin
end

-- Vykreslení kruhu v rovině (u,v) kolem středu
local function drawRing(cx, cy, cz, ux, uy, uz, vx, vy, vz, radius, r, g, b, a)
    local steps = 36
    local px, py, pz
    for i = 0, steps do
        local t = (i / steps) * math.pi * 2.0
        local c, s = cos(t) * radius, sin(t) * radius
        local x, y, z = cx + ux * c + vx * s, cy + uy * c + vy * s, cz + uz * c + vz * s
        if px then DrawLine(px, py, pz, x, y, z, r, g, b, a) end
        px, py, pz = x, y, z
    end
end

local function drawGizmo(pos, rot, selected, radius)
    local cx, cy, cz = pos.x, pos.y, pos.z
    local sy = sin(rad(rot.z)); local cyw = cos(rad(rot.z))
    -- yaw: svislá osa Z, kruh v rovině XY
    local ya = selected == 'yaw' and 255 or 120
    drawRing(cx, cy, cz, 1, 0, 0, 0, 1, 0, radius, 60, 120, 255, ya)
    DrawLine(cx, cy, cz, cx, cy, cz + radius * 1.3, 60, 120, 255, ya)
    -- pitch: osa X pootočená o yaw, kruh v rovině (Y', Z)
    local pa = selected == 'pitch' and 255 or 120
    local ax, ay = cyw, sy
    drawRing(cx, cy, cz, -sy, cyw, 0, 0, 0, 1, radius * 0.93, 255, 60, 60, pa)
    DrawLine(cx, cy, cz, cx + ax * radius * 1.3, cy + ay * radius * 1.3, cz, 255, 60, 60, pa)
    -- roll: osa Y objektu, kruh v rovině (X, Z) objektu
    local ra = selected == 'roll' and 255 or 120
    local r11, r12, r13, r21, r22, r23, r31, r32, r33 = U.RotMatrix(rot.x, rot.y, rot.z)
    drawRing(cx, cy, cz, r11, r21, r31, r13, r23, r33, radius * 0.86, 60, 255, 60, ra)
    DrawLine(cx, cy, cz, cx + r12 * radius * 1.3, cy + r22 * radius * 1.3, cz + r32 * radius * 1.3, 60, 255, 60, ra)
end

local function inBlockedZone(x, y, z)
    for _, zone in ipairs(Config.Placement.blockedZones) do
        if #(vec3(x, y, z) - zone.coords) <= zone.radius then return true end
    end
    return false
end

local function tooCloseToCamera(x, y, z)
    for id in pairs(Client.streamed) do
        local e = Client.GetStreamed(id)
        if e then
            local c = GetEntityCoords(e)
            if #(vec3(x, y, z) - c) < Config.Placement.minCameraSpacing then return true end
        end
    end
    return false
end

-- Hlavní smyčka umísťování. Vrací { x, y, z, rx, ry, rz } nebo nil.
function Placement.Run(modelCfg)
    local hash = requestModel(modelCfg.model)
    if not hash then Client.Notify(U.L('model_load_failed'), 'error') return nil end

    local ped = PlayerPedId()
    local preview = CreateObject(hash, 0.0, 0.0, 0.0, false, false, false)
    SetEntityAlpha(preview, Config.Placement.previewAlpha, false)
    SetEntityCollision(preview, false, false)
    SetEntityInvincible(preview, true)
    FreezeEntityPosition(preview, true)

    local rot = { x = 0.0, y = 0.0, z = GetEntityHeading(ped) }
    local rotTouched = false
    local base = nil                     -- zamčená základní pozice (X) nebo nil = sleduje zaměřovač
    local offset = { x = 0.0, y = 0.0, z = 0.0 }
    local selected = 'yaw'
    local lastHud = 0
    local result
    local P = Config.Placement

    Client.placing = true
    Client.NUI('placeHud', { visible = true, controls = true })

    while Client.placing do
        Wait(0)
        local dt = GetFrameTime()
        ped = PlayerPedId()

        -- zakázání kolidujících ovládání
        DisablePlayerFiring(ped, true)
        for _, c in ipairs({ 14, 15, 16, 17, 24, 25, 37, 44, 45, 157, 158, 160, 172, 173, 174, 175, 10, 11, 21, 36, 73, 140, 141, 142, 263, 264 }) do
            DisableControlAction(0, c, true)
        end

        local hit, hc, normal = aimRay(P.maxAimDistance, ped)
        local pos
        if base then
            pos = { x = base.x, y = base.y, z = base.z }
        elseif hit then
            pos = { x = hc.x + normal.x * P.surfaceOffset, y = hc.y + normal.y * P.surfaceOffset, z = hc.z + normal.z * P.surfaceOffset }
            if not rotTouched then
                rot.z = deg(math.atan(-normal.x, normal.y))
                rot.x = deg(math.asin(U.Clamp(normal.z, -1.0, 1.0))) * 0.5
                rot.y = 0.0
            end
        end

        if pos then
            -- ruční doladění pozice (relativně k pohledu kamery)
            local speed = P.moveSpeed.normal
            if IsDisabledControlPressed(0, C.fast) then speed = P.moveSpeed.fast
            elseif IsDisabledControlPressed(0, C.fine) then speed = P.moveSpeed.fine end
            local camRot = GetGameplayCamRot(2)
            local fx, fy = -sin(rad(camRot.z)), cos(rad(camRot.z))
            local rx_, ry_ = fy, -fx
            local step = speed * dt
            if IsDisabledControlPressed(0, C.forward) then offset.x = offset.x + fx * step; offset.y = offset.y + fy * step end
            if IsDisabledControlPressed(0, C.back)    then offset.x = offset.x - fx * step; offset.y = offset.y - fy * step end
            if IsDisabledControlPressed(0, C.right)   then offset.x = offset.x + rx_ * step; offset.y = offset.y + ry_ * step end
            if IsDisabledControlPressed(0, C.left)    then offset.x = offset.x - rx_ * step; offset.y = offset.y - ry_ * step end
            if IsDisabledControlPressed(0, C.up)      then offset.z = offset.z + step end
            if IsDisabledControlPressed(0, C.down)    then offset.z = offset.z - step end
            offset.x, offset.y, offset.z = U.Clamp(offset.x, -3.0, 3.0), U.Clamp(offset.y, -3.0, 3.0), U.Clamp(offset.z, -3.0, 3.0)

            -- výběr osy a rotace kolečkem
            if IsDisabledControlJustPressed(0, C.axisYaw) then selected = 'yaw' end
            if IsDisabledControlJustPressed(0, C.axisPitch) then selected = 'pitch' end
            if IsDisabledControlJustPressed(0, C.axisRoll) then selected = 'roll' end
            local rstep = P.rotateStep.normal
            if IsDisabledControlPressed(0, C.fast) then rstep = P.rotateStep.fast
            elseif IsDisabledControlPressed(0, C.fine) then rstep = P.rotateStep.fine end
            local dir = 0
            if IsDisabledControlJustPressed(0, C.rotateUp) then dir = 1 end
            if IsDisabledControlJustPressed(0, C.rotateDown) then dir = -1 end
            if dir ~= 0 then
                rotTouched = true
                local axis = selected == 'yaw' and 'z' or (selected == 'pitch' and 'x' or 'y')
                rot[axis] = U.NormalizeAngle(rot[axis] + dir * rstep)
            end
            if IsDisabledControlJustPressed(0, C.resetRotation) then rotTouched = false end

            -- zamknutí / odemknutí pozice
            if IsDisabledControlJustPressed(0, C.lockToggle) then
                if base then
                    -- odemknout: offset zahrnuje změnu vůči zaměřovači
                    base = nil
                    offset = { x = 0.0, y = 0.0, z = 0.0 }
                else
                    base = { x = pos.x + offset.x, y = pos.y + offset.y, z = pos.z + offset.z }
                    offset = { x = 0.0, y = 0.0, z = 0.0 }
                end
            end

            local fx_, fy_, fz_ = pos.x + offset.x, pos.y + offset.y, pos.z + offset.z
            SetEntityCoordsNoOffset(preview, fx_, fy_, fz_, false, false, false)
            SetEntityRotation(preview, rot.x, rot.y, rot.z, 2, true)

            -- validace
            local dist = #(GetEntityCoords(ped) - vec3(fx_, fy_, fz_))
            local valid, reason = true, nil
            if dist > P.maxAimDistance + 3.0 then valid, reason = false, 'too_far' end
            if valid and not base and not hit then valid, reason = false, 'no_surface' end
            if valid and inBlockedZone(fx_, fy_, fz_) then valid, reason = false, 'blocked_zone' end
            if valid and tooCloseToCamera(fx_, fy_, fz_) then valid, reason = false, 'too_close' end

            -- náhled směru pohledu
            local lx, ly, lz = U.LocalToWorld(fx_, fy_, fz_, rot.x, rot.y, rot.z, modelCfg.view.offset.x, modelCfg.view.offset.y, modelCfg.view.offset.z)
            local dx, dy, dz = U.RotToDir(rot.x + (modelCfg.view.pitch or 0.0), rot.z + (modelCfg.view.yaw or 0.0))
            if valid then DrawLine(lx, ly, lz, lx + dx * 3.0, ly + dy * 3.0, lz + dz * 3.0, 0, 255, 255, 200)
            else DrawLine(lx, ly, lz, lx + dx * 3.0, ly + dy * 3.0, lz + dz * 3.0, 255, 0, 0, 200) end

            drawGizmo({ x = fx_, y = fy_, z = fz_ }, rot, selected, P.gizmoRadius)
            DrawMarker(28, fx_, fy_, fz_, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.04, 0.04, 0.04, valid and 0 or 255, valid and 255 or 0, 0, 200, false, false, 2, false, nil, nil, false)

            -- HUD (max 10x za sekundu)
            local now = GetGameTimer()
            if now - lastHud > 100 then
                lastHud = now
                Client.NUI('placeUpdate', {
                    x = U.Round(fx_, 2), y = U.Round(fy_, 2), z = U.Round(fz_, 2),
                    rx = U.Round(rot.x, 1), ry = U.Round(rot.y, 1), rz = U.Round(rot.z, 1),
                    axis = selected, locked = base ~= nil, valid = valid, reason = reason and U.L('place_' .. reason) or nil,
                })
            end

            if pressed(C.confirm) then
                if valid then
                    result = { x = fx_, y = fy_, z = fz_, rx = rot.x, ry = rot.y, rz = rot.z }
                    break
                else
                    Client.Notify(U.L('place_' .. (reason or 'invalid')), 'error')
                end
            end
        end

        if pressed(C.cancel) or IsEntityDead(ped) or IsPauseMenuActive() then break end
    end

    Client.placing = false
    Client.NUI('placeHud', { visible = false })
    DeleteEntity(preview)
    SetModelAsNoLongerNeeded(hash)
    return result
end

-- Celý tok: výběr businessu/modelu -> session na serveru -> umístění -> název/kategorie -> instalace
RegisterNetEvent('cctv_system:client:startPlacementFlow', function(data)
    if Client.placing or Client.viewing or Client.tabletOpen then return end

    local fields = {}
    local targetId = data.options[1] and data.options[1].id
    if data.system == 'business' and #data.options > 1 then
        local opts = {}
        for _, o in ipairs(data.options) do opts[#opts + 1] = { value = o.id, label = ('%s (%s: %d)'):format(o.name, U.L('remaining'), o.remaining) } end
        fields[#fields + 1] = { type = 'select', label = U.L('select_business'), options = opts, required = true, default = opts[1].value }
    end
    local modelKey = data.models[1] and data.models[1].key
    if #data.models > 1 then
        local opts = {}
        for _, m in ipairs(data.models) do opts[#opts + 1] = { value = m.key, label = ('%s (%s)'):format(m.label, m.type) } end
        fields[#fields + 1] = { type = 'select', label = U.L('select_model'), options = opts, required = true, default = opts[1].value }
    end

    if #fields > 0 then
        local input = lib.inputDialog(U.L('placement_title'), fields)
        if not input then return end
        local i = 1
        if data.system == 'business' and #data.options > 1 then targetId = input[i]; i = i + 1 end
        if #data.models > 1 then modelKey = input[i] end
    end

    local ok, res = lib.callback.await('cctv_system:beginPlacement', false, data.system, targetId, modelKey)
    if not ok then return Client.Notify(res or U.L('error_generic'), 'error') end
    local categories, canCreate = res.categories, res.canCreate

    local modelCfg = U.FindModel(data.system, modelKey)
    Client.Notify(U.L('placement_started'), 'inform')
    local placed = Placement.Run(modelCfg)
    if not placed then
        TriggerServerEvent('cctv_system:server:cancelPlacement')
        return Client.Notify(U.L('placement_cancelled'), 'inform')
    end

    -- Název a kategorie
    local catOptions = { { value = '', label = U.L('no_category') } }
    for _, c in ipairs(categories or {}) do catOptions[#catOptions + 1] = { value = c.key, label = c.label } end
    local input = lib.inputDialog(U.L('camera_details'), {
        { type = 'input', label = U.L('camera_name'), required = true, min = Config.NameLength.min, max = Config.NameLength.max, default = modelCfg.label },
        { type = 'select', label = U.L('camera_category'), options = catOptions, default = '' },
    })
    if not input then
        TriggerServerEvent('cctv_system:server:cancelPlacement')
        return Client.Notify(U.L('placement_cancelled'), 'inform')
    end
    placed.name, placed.category = input[1], input[2] or ''

    local done, result = lib.callback.await('cctv_system:install', false, placed)
    if done then
        Client.Notify(U.L('camera_installed', result), 'success')
    else
        TriggerServerEvent('cctv_system:server:cancelPlacement')
        Client.Notify(result or U.L('error_generic'), 'error')
    end
end)

-- Úklid při zastavení resource
AddEventHandler('onClientResourceStop', function(res)
    if res ~= GetCurrentResourceName() then return end
    Client.placing = false
end)
