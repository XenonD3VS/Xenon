-- Univerzální tablet (jedno UI pro Business i Police)
Tablet = {}

local prop

local function loadAnim(dict)
    RequestAnimDict(dict)
    local t = 0
    while not HasAnimDictLoaded(dict) and t < 100 do Wait(20); t = t + 1 end
end

local function attachTablet()
    local T = Config.Tablet
    local ped = PlayerPedId()
    loadAnim(T.animDict)
    TaskPlayAnim(ped, T.animDict, T.animName, 3.0, 3.0, -1, 49, 0, false, false, false)
    local hash = joaat(T.prop)
    RequestModel(hash)
    local t = 0
    while not HasModelLoaded(hash) and t < 100 do Wait(20); t = t + 1 end
    if HasModelLoaded(hash) then
        prop = CreateObject(hash, 0.0, 0.0, 0.0, false, false, false)
        AttachEntityToEntity(prop, ped, GetPedBoneIndex(ped, T.bone), T.offset.x, T.offset.y, T.offset.z,
            T.rotation.x, T.rotation.y, T.rotation.z, true, true, false, true, 1, true)
        SetModelAsNoLongerNeeded(hash)
    end
end

local function detachTablet()
    local ped = PlayerPedId()
    ClearPedTasks(ped)
    if prop and DoesEntityExist(prop) then DeleteEntity(prop) end
    prop = nil
end

local function decorate(payload)
    local function loc(list)
        for _, cam in ipairs(list or {}) do cam.location = Client.Location(cam.x, cam.y, cam.z) end
    end
    for _, b in ipairs(payload.business or {}) do loc(b.cameras) end
    if payload.police then loc(payload.police.cameras); loc(payload.police.businessCameras) end
    return payload
end

function Tablet.Fetch(focusId)
    local payload, err = lib.callback.await('cctv_system:getTablet', false, focusId)
    if not payload then return nil, err end
    return decorate(payload)
end

function Tablet.Open(focusId)
    if Client.tabletOpen or Client.viewing or Client.placing then return end
    local payload, err = Tablet.Fetch(focusId)
    if not payload then return Client.Notify(err or U.L('error_generic'), 'error') end
    if #payload.business == 0 and not payload.police and not payload.canCreateBusiness then return Client.Notify(U.L('tablet_no_access'), 'error') end

    Client.tabletOpen = true
    attachTablet()
    SetNuiFocus(true, true)
    Client.NUI('tabletOpen', { data = payload, strings = Client.UIStrings(), focusId = focusId })

    CreateThread(function()
        while Client.tabletOpen do
            Wait(500)
            local ped = PlayerPedId()
            if IsEntityDead(ped) or IsPedInAnyVehicle(ped, false) then Tablet.Close() end
        end
    end)
end

function Tablet.Close()
    if not Client.tabletOpen then return end
    Client.tabletOpen = false
    SetNuiFocus(false, false)
    Client.NUI('tabletClose')
    detachTablet()
end

-- Oprava kamery (progress na klientu, ověření na serveru)
function Tablet.Repair(id)
    local ok, duration = lib.callback.await('cctv_system:beginRepair', false, id)
    if not ok then Client.Notify(duration or U.L('error_generic'), 'error') return false end
    local R = Config.Repair
    local ped = PlayerPedId()
    loadAnim(R.animDict)
    TaskPlayAnim(ped, R.animDict, R.animName, 3.0, 3.0, -1, 49, 0, false, false, false)
    local done = lib.progressBar({
        duration = duration, label = U.L('repairing'), useWhileDead = false, canCancel = true,
        disable = { move = true, car = true, combat = true },
    })
    ClearPedTasks(ped)
    if not done then Client.Notify(U.L('cancelled'), 'inform') return false end
    local ok2, err = lib.callback.await('cctv_system:finishRepair', false, id)
    if ok2 then Client.Notify(U.L('camera_repaired'), 'success') else Client.Notify(err or U.L('error_generic'), 'error') end
    return ok2
end

---------------------------------------------------------------------
-- NUI callbacky
---------------------------------------------------------------------
local function reply(cb, ok, err)
    cb({ ok = ok and true or false, message = (not ok) and U.L(tostring(err or 'error_generic')) or nil })
end

local function refresh()
    local payload = Tablet.Fetch(nil)
    if payload then Client.NUI('tabletData', { data = payload }) end
end

RegisterNUICallback('close', function(_, cb) Tablet.Close(); cb({}) end)

RegisterNUICallback('refresh', function(_, cb) refresh(); cb({}) end)

RegisterNUICallback('view', function(d, cb)
    cb({})
    Tablet.Close()
    Wait(100)
    CameraView.Start(tonumber(d.id), true)
end)

RegisterNUICallback('locate', function(d, cb)
    local x, y = tonumber(d.x), tonumber(d.y)
    if x and y then SetNewWaypoint(x + 0.0, y + 0.0) Client.Notify(U.L('waypoint_set'), 'success') end
    cb({})
end)

RegisterNUICallback('rename', function(d, cb)
    local ok, err = lib.callback.await('cctv_system:rename', false, tonumber(d.id), d.name)
    reply(cb, ok, err); if ok then refresh() end
end)

RegisterNUICallback('setCategory', function(d, cb)
    local ok, err = lib.callback.await('cctv_system:setCategory', false, tonumber(d.id), d.category)
    reply(cb, ok, err); if ok then refresh() end
end)

RegisterNUICallback('createCategory', function(d, cb)
    local ok, err = lib.callback.await('cctv_system:createCategory', false, d.system, d.businessId, d.name)
    reply(cb, ok, err); if ok then refresh() end
end)

RegisterNUICallback('remove', function(d, cb)
    local ok, err = lib.callback.await('cctv_system:remove', false, tonumber(d.id))
    reply(cb, ok, err)
    if ok then Client.Notify(U.L('camera_removed'), 'success'); refresh() end
end)

RegisterNUICallback('repair', function(d, cb)
    cb({ ok = true })
    Tablet.Close()
    Tablet.Repair(tonumber(d.id))
end)

RegisterNUICallback('createBusiness', function(d, cb)
    local ok, err = lib.callback.await('cctv_system:createBusiness', false, d.name)
    reply(cb, ok, err); if ok then refresh() end
end)

RegisterNUICallback('members', function(d, cb)
    local ok, res = lib.callback.await('cctv_system:members', false, d.businessId)
    if ok then cb({ ok = true, members = res }) else reply(cb, false, res) end
end)

RegisterNUICallback('addMember', function(d, cb)
    local ok, err = lib.callback.await('cctv_system:addMember', false, d.businessId, tonumber(d.serverId), d.perms)
    reply(cb, ok, err)
end)

RegisterNUICallback('removeMember', function(d, cb)
    local ok, err = lib.callback.await('cctv_system:removeMember', false, d.businessId, d.identifier)
    reply(cb, ok, err)
end)

RegisterNUICallback('setMemberPerms', function(d, cb)
    local ok, err = lib.callback.await('cctv_system:setMemberPerms', false, d.businessId, d.identifier, d.perms)
    reply(cb, ok, err)
end)

RegisterNetEvent('cctv_system:client:openTablet', function() Tablet.Open(nil) end)

AddEventHandler('onClientResourceStop', function(res)
    if res ~= GetCurrentResourceName() then return end
    if Client.tabletOpen then
        Client.tabletOpen = false
        SetNuiFocus(false, false)
        detachTablet()
    end
end)
