-- ===== výchozí hodnoty (doplní volby chybějící ve starším config.lua) =====
do
-- Doplní chybějící volby, pokud máš starší config.lua (aby nové funkce fungovaly i bez ručního přepisu configu)
local function merge(dst, src)
    for k, v in pairs(src) do
        if dst[k] == nil then
            if type(v) == 'table' then dst[k] = merge({}, v) else dst[k] = v end
        elseif type(v) == 'table' and type(dst[k]) == 'table' then
            merge(dst[k], v)
        end
    end
    return dst
end

merge(Config, {
    Lifepack = { time = 14000, heal = 100, stopBleed = true, reviveOnly = true, revive = true, reviveHealth = 150 },
    Revive = { method = 'auto' },
    DownedStates = { 'xemsDown', 'isDead', 'dead', 'isdead', 'is_dead' },
    DefaultContents = { bandage = 10, lifepack = 1 },
    Bleed = { active = false, tick = 5000, damageThreshold = 18, damagePerTick = 2, minHealth = 110 },
    ShowHelp = false,
    Debug = true,
    Lang = {
        needDowned = 'Lifepack slouží k oživení – mrtvý hráč musí být poblíž.',
        onlyMedical = 'Do medikitu patří jen bandage a lifepack.',
    },
})
Config.VERSION = Config.VERSION or '2.2.2'
end

local holding, prop, boxes, zones = false, nil, {}, {}
local busy, placing = false, false
local bleeding = false

local function isDowned(sid, ped)
    local st = Player(sid).state
    for _, k in ipairs(Config.DownedStates) do if st[k] then return true end end
    return IsEntityDead(ped) or IsPedDeadOrDying(ped, true)
end

-- nativní oživení (záloha pro cizí death systémy)
RegisterNetEvent('xmk:nativeRevive', function(health)
    local ped = PlayerPedId()
    if IsEntityDead(ped) then
        local c = GetEntityCoords(ped)
        NetworkResurrectLocalPlayer(c.x, c.y, c.z, GetEntityHeading(ped), true, false)
        ped = PlayerPedId(); ClearPedTasksImmediately(ped); SetEntityHealth(ped, health or 150)
        LocalPlayer.state:set('xmkBleed', false, true)
    end
end)

local function notify(m) TriggerEvent('ox_lib:notify', { description = m, type = 'inform' }) end
local function helpText(m) BeginTextCommandDisplayHelp('STRING'); AddTextComponentSubstringPlayerName(m); EndTextCommandDisplayHelp(0, false, false, -1) end
local function loadAnim(d) RequestAnimDict(d); while not HasAnimDictLoaded(d) do Wait(0) end end
local function loadModel(m) local h = joaat(m); RequestModel(h); while not HasModelLoaded(h) do Wait(0) end return h end

print('[xenon_medikit] klient v' .. Config.VERSION)
StopGameplayCamShaking(true)  -- případné zbytky třesení ze starších verzí
CreateThread(function()
    while not NetworkIsPlayerActive(PlayerId()) do Wait(500) end
    Wait(3000); TriggerServerEvent('xmk:ready')
end)

-- Sbírání medikitu s animací
local function pickupBox(b)
    if busy or placing then return end
    busy = true
    local ped = PlayerPedId()
    TaskTurnPedToFaceCoord(ped, b.x, b.y, b.z, 500); Wait(450)
    loadAnim('pickup_object')
    TaskPlayAnim(ped, 'pickup_object', 'pickup_low', 8.0, -8.0, 900, 0, 0, false, false, false)
    Wait(900)
    ClearPedTasks(ped)
    TriggerServerEvent('xmk:pickup', b.id)
    busy = false
end

-- ===== ox_target zóny na položených medikitech =====
RegisterNetEvent('xmk:boxes', function(list)
    for _, z in ipairs(zones) do exports.ox_target:removeZone(z) end
    zones, boxes = {}, list
    for _, b in ipairs(list) do
        zones[#zones + 1] = exports.ox_target:addSphereZone({
            coords = vec3(b.x, b.y, b.z + 0.2), radius = 0.9,
            options = {
                { name = 'xmk_open_' .. b.id, icon = 'fa-solid fa-suitcase-medical', label = Config.Lang.targetOpen,
                  distance = Config.InteractDistance, onSelect = function() TriggerServerEvent('xmk:open', b.id) end },
                { name = 'xmk_pick_' .. b.id, icon = 'fa-solid fa-hand', label = Config.Lang.targetPick,
                  distance = Config.InteractDistance, onSelect = function() pickupBox(b) end },
            },
        })
    end
end)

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
RegisterNetEvent('xmk:hold', function(state) if Config.Debug then print('[xenon_medikit] hold =', state) end holding = state; if state then attachProp() else removeProp() end end)

-- otevři ox_inventory stash
RegisterNetEvent('xmk:openStash', function(name) exports.ox_inventory:openInventory('stash', name) end)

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
    local heading, result = GetEntityHeading(ped), nil
    while placing do
        Wait(0)
        local c = GetOffsetFromEntityInWorldCoords(ped, 0.0, 1.0, 0.0)
        local z = groundAt(c)
        SetEntityCoordsNoOffset(ghost, c.x, c.y, z, false, false, false)
        SetEntityHeading(ghost, heading)
        if Config.ShowHelp then
            SetTextFont(4); SetTextScale(0.4, 0.4); SetTextColour(255, 255, 255, 230); SetTextOutline(); SetTextCentre(true)
            BeginTextCommandDisplayText('STRING'); AddTextComponentSubstringPlayerName(Config.Lang.placeHelp); EndTextCommandDisplayText(0.5, 0.93)
        end
        if IsControlPressed(0, Config.Keys.rotate) or IsDisabledControlPressed(0, Config.Keys.rotate) then heading = heading + 1.5 end
        if IsControlJustPressed(0, Config.Keys.confirm) or IsDisabledControlJustPressed(0, Config.Keys.confirm) then result = { c.x, c.y, z, heading } break end
        if IsControlJustPressed(0, Config.Keys.cancel) or IsDisabledControlJustPressed(0, Config.Keys.cancel) then break end
    end
    DeleteEntity(ghost); SetModelAsNoLongerNeeded(h)
    if result then
        loadAnim('pickup_object')
        TaskPlayAnim(ped, 'pickup_object', 'pickup_low', 8.0, -8.0, 800, 0, 0, false, false, false)
        Wait(700)
        TriggerServerEvent('xmk:place', table.unpack(result))
        Wait(800)   -- zámek, aby stisk E při potvrzení nic neotevřel
    end
    placing = false
end

-- Ovládání přes RegisterKeyMapping (přebindovatelné v nastavení FiveM)
RegisterCommand('xmk_open',  function() if holding and not placing and not busy then TriggerServerEvent('xmk:open', 'held') end end, false)
RegisterCommand('xmk_place', function() if holding and not placing and not busy then placeMode() end end, false)
RegisterCommand('xmk_stow',  function() if holding and not placing and not busy then TriggerServerEvent('xmk:stow') end end, false)
RegisterKeyMapping('xmk_open',  'Medikit: otevřít (v ruce)', 'keyboard', 'E')
RegisterKeyMapping('xmk_place', 'Medikit: položit',          'keyboard', 'G')
RegisterKeyMapping('xmk_stow',  'Medikit: schovat',          'keyboard', 'BACK')

CreateThread(function()
    while true do
        if Config.ShowHelp and holding and not placing and not busy then Wait(0); helpText(Config.Lang.holdHelp) else Wait(500) end
    end
end)

-- ===== Použití bandage / lifepack =====
local function nearestOther()
    local me, best, bd = GetEntityCoords(PlayerPedId()), nil, Config.TreatOthersDistance
    for _, pid in ipairs(GetActivePlayers()) do
        if pid ~= PlayerId() then
            local d = #(me - GetEntityCoords(GetPlayerPed(pid)))
            if d < bd then best, bd = pid, d end
        end
    end
    return best
end

RegisterNetEvent('xmk:useItem', function(item)
    if busy then return end
    local pid, target = nearestOther(), nil
    if item == Config.Items.lifepack and Config.Lifepack.reviveOnly then
        -- lifepack: nejbližší ZRANĚNÝ hráč v dosahu
        local me, bd = GetEntityCoords(PlayerPedId()), Config.TreatOthersDistance
        for _, p in ipairs(GetActivePlayers()) do
            if p ~= PlayerId() then
                local sid = GetPlayerServerId(p)
                local d = #(me - GetEntityCoords(GetPlayerPed(p)))
                if d < bd and isDowned(sid, GetPlayerPed(p)) then target, bd = sid, d end
            end
        end
    elseif pid then
        local tp, sid = GetPlayerPed(pid), GetPlayerServerId(pid)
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
    if not Config.Bleed.active then return end
    local last, nextTick = GetEntityHealth(PlayerPedId()), 0
    while true do
        Wait(250)
        local ped = PlayerPedId(); local hp = GetEntityHealth(ped)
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
    if r ~= GetCurrentResourceName() then return end
    removeProp()
    StopGameplayCamShaking(true)
    LocalPlayer.state:set('xmkBleed', false, true)
    for _, z in ipairs(zones) do exports.ox_target:removeZone(z) end
end)

-- Diagnostika: /xmk_check u hráče, kterého chceš oživit
RegisterCommand('xmk_check', function()
    local me = GetEntityCoords(PlayerPedId())
    for _, p in ipairs(GetActivePlayers()) do
        if p ~= PlayerId() then
            local ped, sid = GetPlayerPed(p), GetPlayerServerId(p)
            local d = #(me - GetEntityCoords(ped))
            if d < 6.0 then
                local st = {}
                for _, k in ipairs(Config.DownedStates) do st[#st + 1] = k .. '=' .. tostring(Player(sid).state[k]) end
                print(('[xenon_medikit] hráč %d vzdál. %.1f m | zdraví %d | mrtvý %s | %s | downed=%s'):format(
                    sid, d, GetEntityHealth(ped), tostring(IsEntityDead(ped)), table.concat(st, ' '), tostring(isDowned(sid, ped))))
                notify(('Hráč %d: zdraví %d, downed=%s'):format(sid, GetEntityHealth(ped), tostring(isDowned(sid, ped))))
            end
        end
    end
end, false)
