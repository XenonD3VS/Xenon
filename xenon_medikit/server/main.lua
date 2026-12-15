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

local OX = exports.ox_inventory
local I = Config.Items
local held, boxes, pending, registered = {}, {}, {}, {}

local function dbg(...) if Config.Debug then print('^3[xenon_medikit]^7', ...) end end
local function isDowned(target)
    local st = Player(target).state
    for _, k in ipairs(Config.DownedStates) do if st[k] then return true end end
    local ped = GetPlayerPed(target)
    return ped ~= 0 and GetEntityHealth(ped) <= 0   -- mrtvý ped má zdraví 0
end

local function reviveTarget(target, health)
    local m = Config.Revive.method
    local function up(r) return GetResourceState(r) == 'started' end
    if m == 'auto' then
        if up('xenon_ems') then m = 'xenon_ems'
        elseif up('esx_ambulancejob') then m = 'esx_ambulancejob'
        elseif up('wasabi_ambulance') then m = 'wasabi'
        elseif up('ars_ambulancejob') then m = 'ars'
        elseif up('qbx_medical') then m = 'qbx'
        else m = 'native' end
    end
    dbg('revive metodou', m, 'cíl', target)
    if m == 'xenon_ems' then TriggerClientEvent('xenon_ems:doRevive', target, health)
    elseif m == 'esx_ambulancejob' then TriggerClientEvent('esx_ambulancejob:revive', target)
    elseif m == 'wasabi' then TriggerClientEvent('wasabi_ambulance:revive', target)
    elseif m == 'ars' then TriggerClientEvent('ars_ambulancejob:healPlayer', target, { revive = true })
    elseif m == 'qbx' then TriggerClientEvent('qbx_medical:client:playerRevived', target)
    elseif m == 'custom' and Config.Revive.customEvent then TriggerClientEvent(Config.Revive.customEvent, target, health)
    end
    -- vždy i nativní oživení (pro případ, že cizí script event nezná) – jen pokud je cíl opravdu mrtvý
    TriggerClientEvent('xmk:nativeRevive', target, health)
end

local function notify(src, m) TriggerClientEvent('ox_lib:notify', src, { description = m, type = 'inform' }) end
local function newId() return ('%x%x'):format(os.time(), math.random(0x10000, 0xFFFFF)) end
local function stashName(box) return 'xmk_' .. box end

-- Plnění výchozím obsahem: jednou pro každý medikit, vždy až po otevření stashe; výsledek se ověřuje počtem itemů
local filling = {}
local function stashCount(box, item)
    local ok, c = pcall(function() return OX:GetItemCount(stashName(box), item) end)
    return ok and tonumber(c) or 0
end
local function fillOnce(box)
    if filling[box] or GetResourceKvpString('xmk:filled:' .. box) then return end
    filling[box] = true
    CreateThread(function()
        local done = false
        for attempt = 1, 10 do
            Wait(attempt == 1 and 1500 or 1000)
            done = true
            for item, n in pairs(Config.DefaultContents) do
                local have = stashCount(box, item)
                if have < n then
                    local ok, res, reason = pcall(function() return OX:AddItem(stashName(box), item, n - have) end)
                    if stashCount(box, item) < n then
                        done = false
                        print(('^1[xenon_medikit] plnění medikitu %s: %s se nepodařilo přidat (pokus %d): ok=%s res=%s důvod=%s^7'):format(box, item, attempt, tostring(ok), tostring(res), tostring(reason)))
                    end
                end
            end
            if done then break end
        end
        if done then SetResourceKvp('xmk:filled:' .. box, '1'); dbg('medikit naplněn', box) end
        filling[box] = nil
    end)
end

local function ensureStash(box)
    if registered[box] then return end
    OX:RegisterStash(stashName(box), 'Medikit', Config.Slots, Config.MaxWeight, false)
    registered[box] = true
end

-- Do medikitu jen bandage a lifepack
OX:registerHook('swapItems', function(p)
    if p.toType == 'stash' and type(p.toInventory) == 'string' and p.toInventory:find('^xmk_') then
        local name = p.fromSlot and p.fromSlot.name
        if name ~= I.bandage and name ~= I.lifepack then
            notify(p.source, Config.Lang.onlyMedical)
            return false
        end
    end
    return true
end, { inventoryFilter = { '^xmk_' } })

-- Najdi slot medikitu v inventáři hráče podle ID
local function findSlot(src, box)
    for _, s in pairs(OX:Search(src, 'slots', I.medikit) or {}) do
        if s.metadata and s.metadata.box == box then return s.slot end
    end
end

-- ===== Položené medikity (persist) =====
local function saveBoxes()
    local out = {}
    for _, b in pairs(boxes) do out[#out + 1] = { box = b.box, x = b.x, y = b.y, z = b.z, h = b.h } end
    SetResourceKvp('xmk:boxes', json.encode(out))
end
local function publicBoxes()
    local out = {}
    for _, b in pairs(boxes) do out[#out + 1] = { id = b.box, x = b.x, y = b.y, z = b.z } end
    return out
end
local function broadcast() TriggerClientEvent('xmk:boxes', -1, publicBoxes()) end
local function spawnObj(b)
    local e = CreateObjectNoOffset(joaat(Config.Prop), b.x, b.y, b.z, true, true, false)
    SetEntityHeading(e, b.h); FreezeEntityPosition(e, true); b.entity = e
end

CreateThread(function()
    local raw = GetResourceKvpString('xmk:boxes')
    for _, b in ipairs(raw and json.decode(raw) or {}) do boxes[b.box] = b; spawnObj(b); ensureStash(b.box) end
    broadcast()
end)

AddEventHandler('onResourceStop', function(r)
    if r ~= GetCurrentResourceName() then return end
    for _, b in pairs(boxes) do if b.entity and DoesEntityExist(b.entity) then DeleteEntity(b.entity) end end
end)

RegisterNetEvent('xmk:ready', function() TriggerClientEvent('xmk:boxes', source, publicBoxes()) end)

-- ===== Medikit v ruce =====
local function toggleHold(src, slot)
    if held[src] then
        held[src] = nil; return TriggerClientEvent('xmk:hold', src, false)
    end
    local item = OX:GetSlot(src, slot)
    if not item then return end
    local md = item.metadata or {}
    if not md.box then
        md.box = newId(); md.description = 'Medikit ' .. md.box
        OX:SetMetadata(src, slot, md)
    end
    ensureStash(md.box)
    held[src] = md.box
    dbg('medikit v ruce, box', md.box)
    TriggerClientEvent('xmk:hold', src, true)
end

RegisterNetEvent('xmk:stow', function()
    local src = source
    if held[src] then held[src] = nil; TriggerClientEvent('xmk:hold', src, false) end
end)

local function near(src, b)
    return #(GetEntityCoords(GetPlayerPed(src)) - vec3(b.x, b.y, b.z)) <= Config.InteractDistance + 1.5
end

RegisterNetEvent('xmk:open', function(ref)
    local src = source
    local box
    if ref == 'held' then
        box = held[src]
        if box and not findSlot(src, box) then held[src] = nil; TriggerClientEvent('xmk:hold', src, false); box = nil end
    else
        local b = boxes[ref]
        if b and near(src, b) then box = b.box end
    end
    if not box then return notify(src, Config.Lang.notHeld) end
    ensureStash(box)
    TriggerClientEvent('xmk:openStash', src, stashName(box))
    fillOnce(box)
end)

RegisterNetEvent('xmk:place', function(x, y, z, h)
    local src = source; local box = held[src]; if not box then return end
    local slot = findSlot(src, box); if not slot then return end
    if #(GetEntityCoords(GetPlayerPed(src)) - vec3(x, y, z)) > Config.MaxPlaceDistance + 3.0 then return end
    if not OX:RemoveItem(src, I.medikit, 1, nil, slot) then return end
    held[src] = nil
    boxes[box] = { box = box, x = x, y = y, z = z, h = h }
    spawnObj(boxes[box]); saveBoxes(); broadcast()
    TriggerClientEvent('xmk:hold', src, false)
end)

RegisterNetEvent('xmk:pickup', function(id)
    local src = source; local b = boxes[id]
    if not b or not near(src, b) then return end
    if not OX:CanCarryItem(src, I.medikit, 1) then return notify(src, Config.Lang.noRoom) end
    OX:AddItem(src, I.medikit, 1, { box = b.box, description = 'Medikit ' .. b.box })
    if b.entity and DoesEntityExist(b.entity) then DeleteEntity(b.entity) end
    boxes[id] = nil; saveBoxes(); broadcast()
end)

-- ===== Použití bandage / lifepack =====
local function valid(item) return item == I.bandage or item == I.lifepack end
local function cfgOf(item) return item == I.lifepack and Config.Lifepack or Config.Bandage end

RegisterNetEvent('xmk:requestUse', function(item, target)
    local src = source
    if not valid(item) or pending[src] then return end
    if (OX:GetItemCount(src, item) or 0) < 1 then return notify(src, Config.Lang.noItem) end
    target = tonumber(target)
    if target and target ~= src then
        if not GetPlayerName(target) then return end
        if #(GetEntityCoords(GetPlayerPed(src)) - GetEntityCoords(GetPlayerPed(target))) > Config.TreatOthersDistance + 2.0 then return end
    else target = src end
    if item == I.lifepack and Config.Lifepack.reviveOnly and not isDowned(target) then
        return notify(src, Config.Lang.needDowned)
    end
    pending[src] = { item = item, target = target, t = GetGameTimer() }
    TriggerClientEvent('xmk:startUse', src, item, target ~= src, cfgOf(item).time)
end)

RegisterNetEvent('xmk:finishUse', function()
    local src = source; local p = pending[src]; pending[src] = nil
    if not p then return end
    local cfg = cfgOf(p.item)
    if GetGameTimer() - p.t < cfg.time * 0.9 then return end
    if p.item == I.lifepack and cfg.reviveOnly and not isDowned(p.target) then return end  -- mezitím oživen jinak
    if not OX:RemoveItem(src, p.item, 1) then return end
    local revived = false
    if p.item == I.lifepack and cfg.revive and isDowned(p.target) then
        reviveTarget(p.target, cfg.reviveHealth)
        revived = true
    end
    TriggerClientEvent('xmk:effect', p.target, p.item, revived and 0 or cfg.heal, cfg.stopBleed)
    dbg('použit', p.item, 'na', p.target, revived and '(oživen)' or '')
end)

RegisterNetEvent('xmk:cancelUse', function() pending[source] = nil end)
AddEventHandler('playerDropped', function() pending[source] = nil; held[source] = nil end)

-- ===== Exporty pro ox_inventory items.lua =====
exports('medikit', function(event, item, inventory, slot)
    dbg('export medikit:', event, inventory and inventory.id, slot)
    if event == 'usingItem' then
        local ok, err = pcall(toggleHold, inventory.id, slot)
        if not ok then print('^1[xenon_medikit] chyba toggleHold: ' .. tostring(err) .. '^7') end
        return false
    end
end)
exports('bandage', function(event, item, inventory)
    dbg('export bandage:', event)
    if event == 'usingItem' then TriggerClientEvent('xmk:useItem', inventory.id, I.bandage) return false end
end)
exports('lifepack', function(event, item, inventory)
    dbg('export lifepack:', event)
    if event == 'usingItem' then TriggerClientEvent('xmk:useItem', inventory.id, I.lifepack) return false end
end)

-- ===== Kontrola při startu =====
CreateThread(function()
    Wait(3000)
    print('^2[xenon_medikit] verze ' .. Config.VERSION .. ' spuštěna | krvácení: ' .. tostring(Config.Bleed.active) .. ' | oživování lifepackem: ' .. tostring(Config.Lifepack.reviveOnly) .. '^7')
    for _, st in ipairs({ 'ox_inventory', 'ox_target', 'ox_lib' }) do
        if GetResourceState(st) ~= 'started' then print('^1[xenon_medikit] CHYBA: resource ' .. st .. ' neběží (' .. GetResourceState(st) .. ')^7') end
    end
    for k, name in pairs(I) do
        local ok, def = pcall(function() return OX:Items(name) end)
        if not ok or not def then
            print(('^1[xenon_medikit] CHYBA: item "%s" není v ox_inventory/data/items.lua (nebo se ox_inventory nerestartoval)^7'):format(name))
        else
            dbg(('item %s OK, server export: %s'):format(name, def.server and def.server.export or 'CHYBÍ (nastav server = { export = ... })'))
        end
    end
end)

-- Admin: /xmk_refill doplní do medikitu, který držíš, výchozí obsah (ACE xenon.medikit.admin)
RegisterCommand('xmk_refill', function(src)
    if src == 0 or not IsPlayerAceAllowed(src, 'xenon.medikit.admin') then return end
    local box = held[src]
    if not box then return notify(src, 'Nedržíš medikit.') end
    ensureStash(box)
    TriggerClientEvent('xmk:openStash', src, stashName(box))
    SetTimeout(1500, function()
        for item, n in pairs(Config.DefaultContents) do
            local have = OX:GetItemCount(stashName(box), item) or 0
            if have < n then
                local ok, res, reason = pcall(function() return OX:AddItem(stashName(box), item, n - have) end)
                dbg('refill', item, n - have, ok, tostring(res), tostring(reason))
            end
        end
        notify(src, 'Medikit doplněn.')
    end)
end, false)
