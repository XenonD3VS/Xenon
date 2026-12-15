local ESX = exports['es_extended']:getSharedObject()
local holding, prop, boxes = false, nil, {}
local uiOpen, busy, placing = false, false, false
local bleeding = false

local function notify(m) ESX.ShowNotification(m) end
local function helpText(m) BeginTextCommandDisplayHelp('STRING'); AddTextComponentSubstringPlayerName(m); EndTextCommandDisplayHelp(0, false, false, -1) end
local function loadAnim(d) RequestAnimDict(d); while not HasAnimDictLoaded(d) do Wait(0) end end
local function loadModel(m) local h = joaat(m); RequestModel(h); while not HasModelLoaded(h) do Wait(0) end return h end

CreateThread(function() while not ESX.IsPlayerLoaded() do Wait(500) end TriggerServerEvent('xmk:ready') end)
RegisterNetEvent('xmk:boxes', function(list) boxes = list end)

-- ===== Prop v ruce =====
local function removeProp() if prop then DeleteEntity(prop); prop = nil end end
local function attachProp()
    removeProp()
    local h = loadModel(Config.Prop)
    local ped = PlayerPedId()
    prop = CreateObject(h, 0.0, 0.0, 0.0, false, false, false)
    local p, r = Config.Hand.pos, Config.Hand.rot
    AttachEntityToEntity(prop, ped, GetPedBoneIndex(ped, Config.Hand.bone), p.x, p.y, p.z, r.x, r.y, r.z, true, true, false, true, 1, true)
    SetModelAsNoLongerNeeded(h)
end

RegisterNetEvent('xmk:hold', function(state)
    holding = state
    if state then attachProp() else removeProp() end
end)

-- ===== NUI =====
local function openUI(ref)
    uiOpen = true; SetNuiFocus(true, true)
    TriggerServerEvent('xmk:open', ref)
end
local function closeUI() uiOpen = false; SetNuiFocus(false, false); SendNUIMessage({ action = 'close' }) end

RegisterNetEvent('xmk:contents', function(ref, contents, inv, cap)
    SendNUIMessage({ action = uiOpen and 'update' or 'open', ref = ref, contents = contents, inv = inv, cap = cap })
end)
RegisterNetEvent('xmk:closeUI', function() closeUI() end)
RegisterNUICallback('close', function(_, cb) closeUI(); cb(1) end)
RegisterNUICallback('take', function(d, cb) TriggerServerEvent('xmk:take', d.ref, d.item, d.n); cb(1) end)
RegisterNUICallback('put',  function(d, cb) TriggerServerEvent('xmk:put',  d.ref, d.item, d.n); cb(1) end)

-- ===== Pokládání =====
local function groundAt(c)
    local ok, z = GetGroundZFor_3dCoord(c.x, c.y, c.z + 1.0, false)
    return ok and z or c.z - 1.0
end

local function placeMode()
    placing = true; Wait(150)
    local h = loadModel(Config.Prop)
    local ped = PlayerPedId()
    local ghost = CreateObject(h, 0.0, 0.0, 0.0, false, false, false)
    SetEntityAlpha(ghost, 150, false); SetEntityCollision(ghost, false, false)
    local heading = GetEntityHeading(ped)
    local result
    while placing do
        Wait(0)
        local c = GetOffsetFromEntityInWorldCoords(ped, 0.0, 1.0, 0.0)
        local z = groundAt(c)
        SetEntityCoordsNoOffset(ghost, c.x, c.y, z, false, false, false)
        SetEntityHeading(ghost, heading)
        helpText(Config.Lang.placeHelp)
        if IsControlPressed(0, Config.Keys.rotL) or IsDisabledControlPressed(0, Config.Keys.rotL) then heading = heading + 1.5 end
        if IsControlJustPressed(0, Config.Keys.confirm) or IsDisabledControlJustPressed(0, Config.Keys.confirm) then result = { c.x, c.y, z, heading }; break end
        if IsControlJustPressed(0, Config.Keys.cancel) or IsDisabledControlJustPressed(0, Config.Keys.cancel) then break end
    end
    DeleteEntity(ghost); SetModelAsNoLongerNeeded(h); placing = false
    if result then
        loadAnim('pickup_object')
        TaskPlayAnim(ped, 'pickup_object', 'pickup_low', 8.0, -8.0, 800, 0, 0, false, false, false)
        Wait(700)
        TriggerServerEvent('xmk:place', table.unpack(result))
    end
end

local function nearestBox()
    local me, best, bd = GetEntityCoords(PlayerPedId()), nil, Config.InteractDistance
    for _, b in ipairs(boxes) do
        local d = #(me - vec3(b.x, b.y, b.z))
        if d < bd then best, bd = b, d end
    end
    return best
end

-- Akce přes RegisterKeyMapping (funguje i když jiný script vypíná klávesy; v nastavení FiveM jde přebindovat)
local function doOpen()
    if uiOpen or placing or busy then return end
    if holding then return openUI('held') end
    local b = nearestBox(); if b then openUI(b.id) end
end
local function doPlace()
    if uiOpen or placing or busy then return end
    if holding then return placeMode() end
    local b = nearestBox(); if b then TriggerServerEvent('xmk:pickup', b.id) end
end
local function doStow()
    if uiOpen or placing or busy or not holding then return end
    TriggerServerEvent('xmk:stow')
end
RegisterCommand('xmk_open',  doOpen,  false)
RegisterCommand('xmk_place', doPlace, false)
RegisterCommand('xmk_stow',  doStow,  false)
RegisterKeyMapping('xmk_open',  'Medikit: otevřít',               'keyboard', 'E')
RegisterKeyMapping('xmk_place', 'Medikit: položit / zvednout',    'keyboard', 'G')
RegisterKeyMapping('xmk_stow',  'Medikit: schovat do inventáře',  'keyboard', 'BACK')

-- Nápověda (jen zobrazení)
CreateThread(function()
    while true do
        if uiOpen or placing or busy then Wait(250)
        elseif holding then Wait(0); helpText(Config.Lang.holdHelp)
        elseif nearestBox() then Wait(0); helpText(Config.Lang.boxHelp)
        else Wait(400) end
    end
end)

-- ===== Použití itemů =====
local function nearestOther()
    local me, best, bd = GetEntityCoords(PlayerPedId()), nil, Config.TreatOthersDistance
    for _, pid in ipairs(GetActivePlayers()) do
        if pid ~= PlayerId() then
            local p = GetPlayerPed(pid); local d = #(me - GetEntityCoords(p))
            if d < bd then best, bd = pid, d end
        end
    end
    return best
end

RegisterNetEvent('xmk:useItem', function(item)
    if busy or uiOpen then return end
    local pid = nearestOther()
    local target
    if pid then
        local tp = GetPlayerPed(pid)
        local sid = GetPlayerServerId(pid)
        -- ošetři jiného jen když je zraněný/krvácí, jinak sebe
        if GetEntityHealth(tp) < GetEntityMaxHealth(tp) or Player(sid).state.xmkBleed then target = sid end
    end
    TriggerServerEvent('xmk:requestUse', item, target)
end)

RegisterNetEvent('xmk:startUse', function(item, other, ms)
    busy = true
    local ped = PlayerPedId()
    local anim = other and Config.Anim.other or Config.Anim.self
    loadAnim(anim[1]); TaskPlayAnim(ped, anim[1], anim[2], 8.0, -8.0, -1, 1, 0, false, false, false)
    local label = item == Config.Items.lifepack and Config.Lang.useLife or Config.Lang.useBandage
    local start, cancelled = GetGameTimer(), false
    while GetGameTimer() - start < ms do
        Wait(0)
        local w = (GetGameTimer() - start) / ms
        SetTextFont(4); SetTextScale(0.45, 0.45); SetTextColour(255, 255, 255, 255); SetTextOutline(); SetTextCentre(true)
        BeginTextCommandDisplayText('STRING'); AddTextComponentSubstringPlayerName(label); EndTextCommandDisplayText(0.5, 0.88)
        DrawRect(0.5, 0.925, 0.15, 0.012, 30, 30, 30, 200)
        DrawRect(0.5 - 0.075 * (1 - w), 0.925, 0.15 * w, 0.012, 224, 168, 46, 230)
        DisableControlAction(0, 30, true); DisableControlAction(0, 31, true); DisableControlAction(0, 21, true)
        if IsControlJustPressed(0, Config.Keys.cancel) or IsEntityDead(ped) then cancelled = true break end
    end
    ClearPedTasks(ped); busy = false
    if cancelled then TriggerServerEvent('xmk:cancelUse'); notify(Config.Lang.cancelled)
    else TriggerServerEvent('xmk:finishUse') end
end)

-- ===== Efekt =====
RegisterNetEvent('xmk:effect', function(item, heal, stopBleed)
    local ped = PlayerPedId()
    SetEntityHealth(ped, math.min(GetEntityMaxHealth(ped), GetEntityHealth(ped) + heal))
    if stopBleed and bleeding then
        bleeding = false; LocalPlayer.state:set('xmkBleed', false, true); notify(Config.Lang.bleedStop)
    end
    notify(Config.Lang.treated)
end)

-- ===== Krvácení =====
CreateThread(function()
    if not Config.Bleed.enabled then return end
    local last = GetEntityHealth(PlayerPedId())
    local nextTick = 0
    while true do
        Wait(250)
        local ped = PlayerPedId()
        local hp = GetEntityHealth(ped)
        if not IsEntityDead(ped) and not LocalPlayer.state.xemsDown and last - hp >= Config.Bleed.damageThreshold and not bleeding then
            bleeding = true; LocalPlayer.state:set('xmkBleed', true, true); notify(Config.Lang.bleedStart)
        end
        if bleeding then
            if LocalPlayer.state.xemsDown or hp <= 100 then
                bleeding = false; LocalPlayer.state:set('xmkBleed', false, true)
            elseif GetGameTimer() >= nextTick then
                nextTick = GetGameTimer() + Config.Bleed.tick
                if hp > Config.Bleed.minHealth then SetEntityHealth(ped, math.max(Config.Bleed.minHealth, hp - Config.Bleed.damagePerTick)) end
                ShakeGameplayCam('SMALL_EXPLOSION_SHAKE', 0.03)
                ApplyPedBlood(ped, 0, 0.0, 0.0, 0.0, 'wound_sheet')
            end
        end
        last = GetEntityHealth(ped)
    end
end)

AddEventHandler('onResourceStop', function(r)
    if r == GetCurrentResourceName() then removeProp(); SetNuiFocus(false, false) end
end)
