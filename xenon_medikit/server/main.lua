local ESX = exports['es_extended']:getSharedObject()
local I = Config.Items

-- ===== Inventář most =====
local Inv = {}
function Inv.count(src, name)
    if Config.Inventory == 'ox' then return exports.ox_inventory:GetItemCount(src, name) or 0 end
    local x = ESX.GetPlayerFromId(src); local it = x and x.getInventoryItem(name)
    return it and it.count or 0
end
function Inv.canCarry(src, name, n)
    if Config.Inventory == 'ox' then return exports.ox_inventory:CanCarryItem(src, name, n) end
    local x = ESX.GetPlayerFromId(src); return x and x.canCarryItem(name, n)
end
function Inv.add(src, name, n)
    if Config.Inventory == 'ox' then return exports.ox_inventory:AddItem(src, name, n) end
    local x = ESX.GetPlayerFromId(src); if x then x.addInventoryItem(name, n) return true end
end
function Inv.remove(src, name, n)
    if Config.Inventory == 'ox' then return exports.ox_inventory:RemoveItem(src, name, n) end
    local x = ESX.GetPlayerFromId(src); if x then x.removeInventoryItem(name, n) return true end
end

local function notify(src, m) TriggerClientEvent('esx:showNotification', src, m) end
local function ident(src) local x = ESX.GetPlayerFromId(src); return x and x.identifier end

-- ===== Úložiště: nošený medikit (per hráč) a položené medikity =====
local carried, boxes, nextId = {}, {}, 1
local function emptyContents() return { [I.bandage] = 0, [I.lifepack] = 0 } end

local function loadCarried(id)
    if not carried[id] then
        local raw = GetResourceKvpString('xmk:c:' .. id)
        carried[id] = raw and json.decode(raw) or { holding = false, contents = emptyContents() }
    end
    return carried[id]
end
local function saveCarried(id) SetResourceKvp('xmk:c:' .. id, json.encode(carried[id])) end

local function saveBoxes()
    local out = {}
    for id, b in pairs(boxes) do out[#out + 1] = { id = id, x = b.x, y = b.y, z = b.z, h = b.h, contents = b.contents } end
    SetResourceKvp('xmk:boxes', json.encode({ next = nextId, list = out }))
end

local function publicBoxes()
    local out = {}
    for id, b in pairs(boxes) do out[#out + 1] = { id = id, x = b.x, y = b.y, z = b.z } end
    return out
end
local function broadcastBoxes() TriggerClientEvent('xmk:boxes', -1, publicBoxes()) end

local function spawnObj(b)
    local e = CreateObjectNoOffset(joaat(Config.Prop), b.x, b.y, b.z, true, true, false)
    SetEntityHeading(e, b.h); FreezeEntityPosition(e, true)
    b.entity = e
end

CreateThread(function()
    local raw = GetResourceKvpString('xmk:boxes')
    if raw then
        local d = json.decode(raw); nextId = d.next or 1
        for _, b in ipairs(d.list or {}) do
            boxes[b.id] = { x = b.x, y = b.y, z = b.z, h = b.h, contents = b.contents }
            spawnObj(boxes[b.id])
        end
    end
    broadcastBoxes()
end)

AddEventHandler('onResourceStop', function(r)
    if r ~= GetCurrentResourceName() then return end
    for _, b in pairs(boxes) do if b.entity and DoesEntityExist(b.entity) then DeleteEntity(b.entity) end end
end)

RegisterNetEvent('xmk:ready', function()
    local src = source
    TriggerClientEvent('xmk:boxes', src, publicBoxes())
    local id = ident(src)
    if id then TriggerClientEvent('xmk:hold', src, loadCarried(id).holding) end
end)

local function near(src, b, dist)
    local p = GetEntityCoords(GetPlayerPed(src))
    return #(p - vec3(b.x, b.y, b.z)) <= (dist or Config.InteractDistance) + 1.5
end

-- ===== Medikit v ruce =====
local function holdItem(src)
    local id = ident(src); if not id then return end
    local c = loadCarried(id)
    if c.holding then return notify(src, Config.Lang.holding) end
    if Inv.count(src, I.medikit) < 1 then return end
    Inv.remove(src, I.medikit, 1)
    c.holding = true; saveCarried(id)
    TriggerClientEvent('xmk:hold', src, true)
end

RegisterNetEvent('xmk:stow', function()
    local src = source; local id = ident(src); if not id then return end
    local c = loadCarried(id); if not c.holding then return end
    if not Inv.canCarry(src, I.medikit, 1) then return notify(src, Config.Lang.noRoom) end
    Inv.add(src, I.medikit, 1)
    c.holding = false; saveCarried(id)
    TriggerClientEvent('xmk:hold', src, false)
end)

RegisterNetEvent('xmk:place', function(x, y, z, h)
    local src = source; local id = ident(src); if not id then return end
    local c = loadCarried(id); if not c.holding then return end
    local p = GetEntityCoords(GetPlayerPed(src))
    if #(p - vec3(x, y, z)) > Config.MaxPlaceDistance + 3.0 then return end
    local bid = nextId; nextId = nextId + 1
    boxes[bid] = { x = x, y = y, z = z, h = h, contents = c.contents }
    spawnObj(boxes[bid])
    c.holding = false; c.contents = emptyContents(); saveCarried(id)
    saveBoxes(); broadcastBoxes()
    TriggerClientEvent('xmk:hold', src, false)
end)

RegisterNetEvent('xmk:pickup', function(bid)
    local src = source; local id = ident(src); if not id then return end
    local c = loadCarried(id); local b = boxes[bid]
    if c.holding or not b or not near(src, b) then return end
    c.holding = true; c.contents = b.contents; saveCarried(id)
    if b.entity and DoesEntityExist(b.entity) then DeleteEntity(b.entity) end
    boxes[bid] = nil
    saveBoxes(); broadcastBoxes()
    TriggerClientEvent('xmk:hold', src, true)
end)

-- ===== Otevření / přesun itemů =====
local function resolve(src, srcRef)
    local id = ident(src); if not id then return end
    if srcRef == 'held' then
        local c = loadCarried(id)
        if not c.holding then return end
        return c.contents, function() saveCarried(id) end
    end
    local b = boxes[tonumber(srcRef)]
    if not b or not near(src, b) then return end
    return b.contents, saveBoxes
end

local function push(src, srcRef, contents)
    TriggerClientEvent('xmk:contents', src, srcRef, contents, {
        [I.bandage] = Inv.count(src, I.bandage), [I.lifepack] = Inv.count(src, I.lifepack),
    }, Config.Capacity)
end

RegisterNetEvent('xmk:open', function(srcRef)
    local src = source; local contents = resolve(src, srcRef)
    if contents then push(src, srcRef, contents)
    else
        TriggerClientEvent('xmk:closeUI', src)
        notify(src, 'Medikit se nepodařilo otevřít (nejsi poblíž, nebo ho nedržíš).')
    end
end)

local function valid(item) return item == I.bandage or item == I.lifepack end
local function clampN(n) n = math.floor(tonumber(n) or 0); return (n >= 1 and n <= 100) and n or nil end

RegisterNetEvent('xmk:take', function(srcRef, item, n)
    local src = source; n = clampN(n)
    local contents, save = resolve(src, srcRef)
    if not contents or not n or not valid(item) then return end
    n = math.min(n, contents[item] or 0)
    if n < 1 then return notify(src, Config.Lang.empty) end
    if not Inv.canCarry(src, item, n) then return notify(src, Config.Lang.noRoom) end
    contents[item] = contents[item] - n; save()
    Inv.add(src, item, n)
    push(src, srcRef, contents)
end)

RegisterNetEvent('xmk:put', function(srcRef, item, n)
    local src = source; n = clampN(n)
    local contents, save = resolve(src, srcRef)
    if not contents or not n or not valid(item) then return end
    n = math.min(n, Inv.count(src, item), Config.Capacity[item] - (contents[item] or 0))
    if n < 1 then return notify(src, Inv.count(src, item) < 1 and Config.Lang.noItem or Config.Lang.full) end
    if not Inv.remove(src, item, n) then return end
    contents[item] = (contents[item] or 0) + n; save()
    push(src, srcRef, contents)
end)

-- ===== Použití bandage / lifepack =====
local pending = {}
local function cfgOf(item) return item == I.lifepack and Config.Lifepack or Config.Bandage end

RegisterNetEvent('xmk:requestUse', function(item, target)
    local src = source
    if not valid(item) or pending[src] then return end
    if Inv.count(src, item) < 1 then return notify(src, Config.Lang.noItem) end
    target = tonumber(target)
    if target and target ~= src then
        if not GetPlayerName(target) then return end
        local d = #(GetEntityCoords(GetPlayerPed(src)) - GetEntityCoords(GetPlayerPed(target)))
        if d > Config.TreatOthersDistance + 2.0 then return end
    else target = src end
    pending[src] = { item = item, target = target, t = GetGameTimer() }
    TriggerClientEvent('xmk:startUse', src, item, target ~= src, cfgOf(item).time)
end)

RegisterNetEvent('xmk:finishUse', function()
    local src = source; local p = pending[src]; pending[src] = nil
    if not p then return end
    local cfg = cfgOf(p.item)
    if GetGameTimer() - p.t < cfg.time * 0.9 then return end
    if not Inv.remove(src, p.item, 1) then return end
    TriggerClientEvent('xmk:effect', p.target, p.item, cfg.heal, cfg.stopBleed)
end)

RegisterNetEvent('xmk:cancelUse', function() pending[source] = nil end)
AddEventHandler('playerDropped', function() pending[source] = nil end)

-- ===== Registrace itemů =====
if Config.Inventory == 'esx' then
    ESX.RegisterUsableItem(I.medikit, function(src) holdItem(src) end)
    ESX.RegisterUsableItem(I.bandage, function(src) TriggerClientEvent('xmk:useItem', src, I.bandage) end)
    ESX.RegisterUsableItem(I.lifepack, function(src) TriggerClientEvent('xmk:useItem', src, I.lifepack) end)
end
-- ox_inventory: v items.lua nastav  server = { export = 'xenon_medikit.medikit' } atd. (viz README)
exports('medikit',  function(event, item, inv) if event == 'usingItem' then holdItem(inv.id) return false end end)
exports('bandage',  function(event, item, inv) if event == 'usingItem' then TriggerClientEvent('xmk:useItem', inv.id, I.bandage) return false end end)
exports('lifepack', function(event, item, inv) if event == 'usingItem' then TriggerClientEvent('xmk:useItem', inv.id, I.lifepack) return false end end)
