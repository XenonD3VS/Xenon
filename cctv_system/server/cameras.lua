-- Jádro serveru: kamery, instalace, poškození, pohled, tablet
Cameras = {
    list = {},            -- id -> záznam kamery
    entities = {},        -- id -> entita objektu
    byBusiness = {},      -- businessId -> { [id] = cam }
    counts = { business = {}, police = {} },
    customCategories = {},-- 'system:scope' -> { name = true }
    sessions = {},        -- src -> instalační session
    repairs = {},         -- src -> { id, t, duration }
    viewers = {},         -- id -> { [src] = true }
    viewing = {},         -- src -> id
    returnPos = {},       -- src -> { x, y, z, h }
    ready = {},           -- src -> true (klient se připojil)
    dirtyHealth = {},     -- id -> true
}

local rateStamps, hitCounters, lastAccess = {}, {}, {}
local DamageByHash, MeleeByHash = {}, {}

---------------------------------------------------------------------
-- Pomocné funkce
---------------------------------------------------------------------
function Cameras.RateOk(src, key, ms)
    ms = ms or Config.RateLimits[key] or 500
    rateStamps[src] = rateStamps[src] or {}
    local now = GetGameTimer()
    local last = rateStamps[src][key]
    if last and now - last < ms then return false end
    rateStamps[src][key] = now
    return true
end

function Cameras.Notify(src, key, ntype, ...)
    TriggerClientEvent('cctv_system:client:notify', src, U.L(key, ...), ntype or 'inform')
end

-- Neoprávněný pokus (s limitem, aby log nebyl zahlcen)
function Cameras.Deny(src, action, cam, extra)
    if Cameras.RateOk(src, 'deny_log', 3000) then
        Log.Event('unauthorized', src, cam, extra or { action = action })
    end
end

local Inv = {}
function Inv.Count(src, item) return exports.ox_inventory:GetItemCount(src, item) or 0 end
function Inv.Remove(src, item, n) return exports.ox_inventory:RemoveItem(src, item, n) and true or false end
function Inv.Add(src, item, n) return exports.ox_inventory:AddItem(src, item, n) and true or false end
function Inv.CanCarry(src, item, n) return exports.ox_inventory:CanCarryItem(src, item, n) and true or false end
Cameras.Inv = Inv

local function playerCoords(src)
    local ped = GetPlayerPed(src)
    if not ped or ped == 0 then return nil end
    local c = GetEntityCoords(ped)
    return c.x, c.y, c.z, ped
end

local function stripVec(v) return { x = v.x, y = v.y, z = v.z } end

local function modelFor(cam)
    return U.FindModel(cam.system, cam.model_key) or U.FindModelByName(cam.model)
end

---------------------------------------------------------------------
-- Registrace kamer v cache
---------------------------------------------------------------------
local function register(cam)
    Cameras.list[cam.id] = cam
    if cam.system == 'business' then
        Cameras.byBusiness[cam.business_id] = Cameras.byBusiness[cam.business_id] or {}
        Cameras.byBusiness[cam.business_id][cam.id] = cam
        Cameras.counts.business[cam.business_id] = (Cameras.counts.business[cam.business_id] or 0) + 1
    else
        Cameras.counts.police[cam.department] = (Cameras.counts.police[cam.department] or 0) + 1
    end
end

local function unregister(cam)
    Cameras.list[cam.id] = nil
    if cam.system == 'business' then
        if Cameras.byBusiness[cam.business_id] then Cameras.byBusiness[cam.business_id][cam.id] = nil end
        Cameras.counts.business[cam.business_id] = math.max(0, (Cameras.counts.business[cam.business_id] or 1) - 1)
    else
        Cameras.counts.police[cam.department] = math.max(0, (Cameras.counts.police[cam.department] or 1) - 1)
    end
end

local function fromRow(r)
    return {
        id = r.id, system = r.cam_system, model_key = r.model_key, model = r.model, type = r.cam_type,
        x = r.x + 0.0, y = r.y + 0.0, z = r.z + 0.0, rx = r.rx + 0.0, ry = r.ry + 0.0, rz = r.rz + 0.0,
        name = r.name, category = r.category or '', business_id = r.business_id, department = r.department,
        installer = r.installer, installer_name = r.installer_name or '', installed_at = r.installed_at or '',
        status = r.status or 'ok', health = r.health or Config.Damage.health, config = DB.Decode(r.config) or {},
    }
end

---------------------------------------------------------------------
-- Fyzické objekty kamer (server-side entity, jedna na kameru)
---------------------------------------------------------------------
function Cameras.Spawn(cam)
    local existing = Cameras.entities[cam.id]
    if existing and DoesEntityExist(existing) then return existing end
    local e = CreateObjectNoOffset(joaat(cam.model), cam.x, cam.y, cam.z, true, true, false)
    local tries = 0
    while not DoesEntityExist(e) and tries < 40 do Wait(50); tries = tries + 1 end
    if not DoesEntityExist(e) then
        print(('^1[cctv_system] Nepodařilo se vytvořit objekt kamery #%d (%s)^7'):format(cam.id, cam.model))
        return nil
    end
    FreezeEntityPosition(e, true)
    local rx = cam.rx
    if cam.status == 'destroyed' then rx = rx + Config.Damage.destroyedPitch end
    SetEntityRotation(e, rx, cam.ry, cam.rz, 2, true)
    Cameras.entities[cam.id] = e
    local st = Entity(e).state
    st:set('cctvId', cam.id, true)
    st:set('cctvStatus', cam.status, true)
    return e
end

function Cameras.Despawn(id)
    local e = Cameras.entities[id]
    if e and DoesEntityExist(e) then DeleteEntity(e) end
    Cameras.entities[id] = nil
end

function Cameras.Load()
    for _, row in ipairs(DB.LoadCategories()) do
        local key = row.cam_system .. ':' .. row.scope
        Cameras.customCategories[key] = Cameras.customCategories[key] or {}
        Cameras.customCategories[key][row.name] = true
    end
    local rows = DB.LoadCameras()
    for _, row in ipairs(rows) do register(fromRow(row)) end
    -- postupné vytváření objektů (neblokuje server)
    CreateThread(function()
        local n = 0
        for _, cam in pairs(Cameras.list) do
            Cameras.Spawn(cam)
            n = n + 1
            if n % 20 == 0 then Wait(0) end
        end
        print(('^2[cctv_system] Načteno kamer: %d^7'):format(n))
    end)
end

function Cameras.DespawnAll()
    for id in pairs(Cameras.entities) do Cameras.Despawn(id) end
end

---------------------------------------------------------------------
-- Kategorie
---------------------------------------------------------------------
local function scopeOf(system, businessId) return system == 'business' and (businessId or '') or '' end

function Cameras.GetCategories(system, businessId)
    local out = {}
    for _, key in ipairs(U.CategoryList(system)) do out[#out + 1] = { key = key, label = U.CategoryLabel(key), custom = false } end
    local custom = Cameras.customCategories[system .. ':' .. scopeOf(system, businessId)]
    if custom then
        local names = {}
        for name in pairs(custom) do names[#names + 1] = name end
        table.sort(names)
        for _, name in ipairs(names) do out[#out + 1] = { key = name, label = name, custom = true } end
    end
    return out
end

function Cameras.CategoryValid(system, businessId, category)
    if category == '' then return true end
    for _, key in ipairs(U.CategoryList(system)) do if key == category then return true end end
    local custom = Cameras.customCategories[system .. ':' .. scopeOf(system, businessId)]
    return custom ~= nil and custom[category] == true
end

---------------------------------------------------------------------
-- Mapa přístupu pro ox_target (klient dostane jen kamery, ke kterým má právo)
---------------------------------------------------------------------
function Cameras.AccessMap(ctx)
    local map = {}
    for id, cam in pairs(Cameras.list) do
        local mask = Perms.CameraMask(ctx, cam)
        if mask ~= 0 then map[id] = mask end
    end
    return map
end

function Cameras.PushAccess(src, force)
    if not Cameras.ready[src] then return end
    local map = Cameras.AccessMap(Perms.Context(src))
    local sig = json.encode(map)
    if not force and lastAccess[src] == sig then return end
    lastAccess[src] = sig
    TriggerClientEvent('cctv_system:client:access', src, map)
end

local refreshQueued = false
function Cameras.QueueAccessRefresh()
    if refreshQueued then return end
    refreshQueued = true
    SetTimeout(750, function()
        refreshQueued = false
        for _, p in ipairs(GetPlayers()) do Cameras.PushAccess(tonumber(p)) end
    end)
end

---------------------------------------------------------------------
-- Instalace
---------------------------------------------------------------------
local function itemFor(system) return system == 'business' and Config.Items.business or Config.Items.police end

-- Použití itemu: zjistí, kam může hráč instalovat, a pošle klientovi výběr
function Cameras.UseItem(src, system)
    if not Cameras.RateOk(src, 'use') then return end
    if Cameras.viewing[src] then return end
    local ctx = Perms.Context(src)
    local options = {}

    if system == 'business' then
        local anyInstall = false
        for id, e in pairs(ctx.business) do
            if e.perms.install then
                anyInstall = true
                local count = Cameras.counts.business[id] or 0
                if count < e.limit then
                    options[#options + 1] = { id = id, name = e.name, remaining = e.limit - count }
                end
            end
        end
        table.sort(options, function(a, b) return a.name < b.name end)
        if #options == 0 then
            Cameras.Notify(src, anyInstall and 'limit_reached' or 'no_install_permission', 'error')
            if not anyInstall then Cameras.Deny(src, 'use_business_item') end
            return
        end
    else
        if not Config.Police.enabled or not Perms.PoliceCan(ctx, 'install') then
            Cameras.Notify(src, 'no_install_permission', 'error')
            Cameras.Deny(src, 'use_police_item')
            return
        end
        local info = ctx.police
        local limit = info.cfg.cameraLimit or 0
        local count = Cameras.counts.police[info.dept] or 0
        if limit > 0 and count >= limit then return Cameras.Notify(src, 'limit_reached', 'error') end
        options[1] = { id = info.dept, name = info.cfg.label, remaining = limit > 0 and (limit - count) or -1 }
    end

    local models = {}
    for _, m in ipairs(Config.Models[system] or {}) do models[#models + 1] = { key = m.key, label = m.label, type = m.type } end
    TriggerClientEvent('cctv_system:client:startPlacementFlow', src, {
        system = system, options = options, models = models,
        categories = nil,
    })
end

function Cameras.BeginPlacement(src, system, targetId, modelKey)
    if not Cameras.RateOk(src, 'use') then return false, 'rate' end
    if system ~= 'business' and system ~= 'police' then return false, 'invalid' end
    if Cameras.viewing[src] then return false, 'busy' end
    local model = U.FindModel(system, modelKey)
    if not model then return false, 'invalid_model' end
    if Inv.Count(src, itemFor(system)) < 1 then return false, 'no_item' end

    local ctx = Perms.Context(src)
    local session = { system = system, modelKey = modelKey, expires = os.time() + Config.Placement.sessionTimeout }

    if system == 'business' then
        local e = type(targetId) == 'string' and ctx.business[targetId] or nil
        if not e or not e.perms.install then
            Cameras.Deny(src, 'begin_placement_business', nil, { business = tostring(targetId) })
            return false, 'no_install_permission'
        end
        if (Cameras.counts.business[targetId] or 0) >= e.limit then return false, 'limit_reached' end
        session.businessId = targetId
    else
        if not Config.Police.enabled or not Perms.PoliceCan(ctx, 'install') then
            Cameras.Deny(src, 'begin_placement_police')
            return false, 'no_install_permission'
        end
        local info = ctx.police
        local limit = info.cfg.cameraLimit or 0
        if limit > 0 and (Cameras.counts.police[info.dept] or 0) >= limit then return false, 'limit_reached' end
        session.department = info.dept
    end

    Cameras.sessions[src] = session
    return true, { categories = Cameras.GetCategories(system, session.businessId), canCreate = system == 'business' and Config.Business.allowCustomCategories or Config.Police.allowCustomCategories }
end

function Cameras.CancelPlacement(src) Cameras.sessions[src] = nil end

local function validVec(x, y, z)
    local b = Config.MapBounds
    return U.IsNum(x) and U.IsNum(y) and U.IsNum(z) and math.abs(x) <= b and math.abs(y) <= b and math.abs(z) <= 2500.0
end

function Cameras.Install(src, req)
    if type(req) ~= 'table' then return false, 'invalid' end
    if not Cameras.RateOk(src, 'install') then return false, 'rate_limited' end
    local session = Cameras.sessions[src]
    if not session or os.time() > session.expires then
        Cameras.sessions[src] = nil
        return false, 'no_session'
    end
    local system = session.system

    local x, y, z = tonumber(req.x), tonumber(req.y), tonumber(req.z)
    local rx, ry, rz = tonumber(req.rx), tonumber(req.ry), tonumber(req.rz)
    if not validVec(x, y, z) or not (U.IsNum(rx) and U.IsNum(ry) and U.IsNum(rz)) then return false, 'invalid_position' end
    rx, ry, rz = U.NormalizeAngle(rx), U.NormalizeAngle(ry), U.NormalizeAngle(rz)

    local name = U.SanitizeName(req.name)
    if not name then return false, 'invalid_name' end
    local category = type(req.category) == 'string' and req.category or ''
    if #category > 48 then return false, 'invalid_category' end

    -- Znovu ověření oprávnění (session nestačí)
    local ctx = Perms.Context(src)
    local model = U.FindModel(system, session.modelKey)
    if not model then return false, 'invalid_model' end
    local businessId, department
    if system == 'business' then
        businessId = session.businessId
        local e = ctx.business[businessId]
        if not e or not e.perms.install then Cameras.Deny(src, 'install_business', nil, { business = tostring(businessId) }) return false, 'no_install_permission' end
        if (Cameras.counts.business[businessId] or 0) >= e.limit then return false, 'limit_reached' end
    else
        if not Perms.PoliceCan(ctx, 'install') or ctx.police.dept ~= session.department then
            Cameras.Deny(src, 'install_police')
            return false, 'no_install_permission'
        end
        department = session.department
        local limit = ctx.police.cfg.cameraLimit or 0
        if limit > 0 and (Cameras.counts.police[department] or 0) >= limit then return false, 'limit_reached' end
    end

    if not Cameras.CategoryValid(system, businessId, category) then return false, 'invalid_category' end

    -- Vzdálenost od hráče
    local px, py, pz = playerCoords(src)
    if not px then return false, 'invalid' end
    if U.Dist3(px, py, pz, x, y, z) > Config.Placement.serverMaxPlayerDistance then return false, 'too_far' end

    -- Zakázané zóny
    for _, zone in ipairs(Config.Placement.blockedZones) do
        if U.Dist3(x, y, z, zone.coords.x, zone.coords.y, zone.coords.z) <= zone.radius then return false, 'blocked_zone' end
    end
    -- Zóna businessu
    if system == 'business' and Config.Business.enforceZone then
        local b = Perms.businesses[businessId]
        if b and b.zone and U.Dist3(x, y, z, b.zone.x, b.zone.y, b.zone.z) > b.zone.radius then return false, 'outside_zone' end
    end
    -- Odstup od ostatních kamer
    for _, other in pairs(Cameras.list) do
        if U.Dist3(x, y, z, other.x, other.y, other.z) < Config.Placement.minCameraSpacing then return false, 'too_close' end
    end

    -- Item
    local item = itemFor(system)
    if Inv.Count(src, item) < 1 then return false, 'no_item' end
    if not Inv.Remove(src, item, 1) then return false, 'no_item' end

    local cam = {
        system = system, model_key = model.key, model = model.model, type = model.type,
        x = x + 0.0, y = y + 0.0, z = z + 0.0, rx = rx + 0.0, ry = ry + 0.0, rz = rz + 0.0,
        name = name, category = category, business_id = businessId, department = department,
        installer = ctx.identifier or 'unknown', installer_name = GetPlayerName(src) or '',
        status = 'ok', health = Config.Damage.health, config = {},
    }
    local ok, id = pcall(DB.InsertCamera, cam)
    if not ok or not id then
        Inv.Add(src, item, 1)
        print('^1[cctv_system] Chyba při ukládání kamery: ' .. tostring(id) .. '^7')
        return false, 'db_error'
    end
    cam.id = id
    cam.installed_at = os.date('%Y-%m-%d %H:%M')
    register(cam)
    Cameras.sessions[src] = nil
    Cameras.Spawn(cam)
    Log.Event('install', src, cam, { x = U.Round(x, 2), y = U.Round(y, 2), z = U.Round(z, 2), model = cam.model })
    Cameras.QueueAccessRefresh()
    return true, id
end

---------------------------------------------------------------------
-- Správa kamer
---------------------------------------------------------------------
local function getCam(id)
    id = math.floor(tonumber(id) or -1)
    return Cameras.list[id]
end

local function nearCamera(src, cam, distance)
    local px, py, pz = playerCoords(src)
    if not px then return false end
    return U.Dist3(px, py, pz, cam.x, cam.y, cam.z) <= distance
end

function Cameras.Rename(src, id, newName)
    if not Cameras.RateOk(src, 'rename') then return false, 'rate_limited' end
    local cam = getCam(id)
    if not cam then return false, 'not_found' end
    local ctx = Perms.Context(src)
    if not Perms.CameraCan(ctx, cam, 'rename') then Cameras.Deny(src, 'rename', cam) return false, 'no_permission' end
    local name = U.SanitizeName(newName)
    if not name then return false, 'invalid_name' end
    local old = cam.name
    cam.name = name
    DB.UpdateName(cam.id, name)
    Log.Event('rename', src, cam, { old = old, new = name })
    return true
end

function Cameras.SetCategory(src, id, category)
    if not Cameras.RateOk(src, 'category') then return false, 'rate_limited' end
    local cam = getCam(id)
    if not cam then return false, 'not_found' end
    local ctx = Perms.Context(src)
    if not Perms.CameraCan(ctx, cam, 'category') then Cameras.Deny(src, 'category', cam) return false, 'no_permission' end
    if type(category) ~= 'string' or not Cameras.CategoryValid(cam.system, cam.business_id, category) then return false, 'invalid_category' end
    local old = cam.category
    cam.category = category
    DB.UpdateCategory(cam.id, category)
    Log.Event('category', src, cam, { old = old, new = category })
    return true
end

function Cameras.CreateCategory(src, system, businessId, name)
    if not Cameras.RateOk(src, 'category') then return false, 'rate_limited' end
    if system ~= 'business' and system ~= 'police' then return false, 'invalid' end
    local ctx = Perms.Context(src)
    name = U.SanitizeName(name, 2, 32)
    if not name then return false, 'invalid_name' end
    if system == 'business' then
        if not Config.Business.allowCustomCategories then return false, 'no_permission' end
        if type(businessId) ~= 'string' or not Perms.BusinessCan(ctx, businessId, 'category') then
            Cameras.Deny(src, 'create_category_business', nil, { business = tostring(businessId) })
            return false, 'no_permission'
        end
    else
        if not Config.Police.allowCustomCategories or not Perms.PoliceCan(ctx, 'category') then
            Cameras.Deny(src, 'create_category_police')
            return false, 'no_permission'
        end
        businessId = nil
    end
    -- kolize s výchozími kategoriemi
    for _, key in ipairs(U.CategoryList(system)) do if key == name then return false, 'category_exists' end end
    local k = system .. ':' .. scopeOf(system, businessId)
    Cameras.customCategories[k] = Cameras.customCategories[k] or {}
    if Cameras.customCategories[k][name] then return false, 'category_exists' end
    Cameras.customCategories[k][name] = true
    DB.InsertCategory(system, scopeOf(system, businessId), name, ctx.identifier or '')
    return true
end

local function kickViewers(id)
    for viewer in pairs(Cameras.viewers[id] or {}) do
        TriggerClientEvent('cctv_system:client:forceLeave', viewer, id)
    end
end

function Cameras.Remove(src, id, admin)
    local cam = getCam(id)
    if not cam then return false, 'not_found' end
    if not admin then
        if not Cameras.RateOk(src, 'remove') then return false, 'rate_limited' end
        local ctx = Perms.Context(src)
        if not Perms.CameraCan(ctx, cam, 'remove') then Cameras.Deny(src, 'remove', cam) return false, 'no_permission' end
        if Config.Remove.requireNearby and not nearCamera(src, cam, Config.Remove.distance) then return false, 'too_far_from_camera' end
    end
    kickViewers(cam.id)
    DB.DeleteCamera(cam.id)
    Cameras.Despawn(cam.id)
    unregister(cam)
    Cameras.viewers[cam.id] = nil
    Cameras.dirtyHealth[cam.id] = nil
    if src and src > 0 and Config.Remove.returnItem and (cam.status ~= 'destroyed' or Config.Remove.returnItemIfDestroyed) then
        local item = itemFor(cam.system)
        if Inv.CanCarry(src, item, 1) then Inv.Add(src, item, 1) else Cameras.Notify(src, 'no_room_item', 'error') end
    end
    Log.Event('remove', src, cam, admin and 'admin' or nil)
    Cameras.QueueAccessRefresh()
    return true
end

function Cameras.RemoveBusinessCameras(businessId)
    for _, cam in pairs(Cameras.byBusiness[businessId] or {}) do
        local id = cam.id
        kickViewers(id)
        Cameras.Despawn(id)
        Cameras.list[id] = nil
    end
    Cameras.byBusiness[businessId] = nil
    Cameras.counts.business[businessId] = nil
    DB.DeleteBusinessCameras(businessId)
    Cameras.QueueAccessRefresh()
end

---------------------------------------------------------------------
-- Stav / poškození / opravy
---------------------------------------------------------------------
local function statusFromHealth(h)
    if h <= 0 then return 'destroyed' end
    if h <= Config.Damage.damagedBelow then return 'damaged' end
    return 'ok'
end

function Cameras.SetStatus(cam, status, health, src, reason)
    local old = cam.status
    cam.health = health
    cam.status = status
    Cameras.dirtyHealth[cam.id] = nil
    DB.UpdateStatus(cam.id, status, health)
    local e = Cameras.entities[cam.id]
    if e and DoesEntityExist(e) then
        Entity(e).state:set('cctvStatus', status, true)
        local rx = cam.rx + ((status == 'destroyed') and Config.Damage.destroyedPitch or 0.0)
        SetEntityRotation(e, rx, cam.ry, cam.rz, 2, true)
    end
    for viewer in pairs(Cameras.viewers[cam.id] or {}) do
        TriggerClientEvent('cctv_system:client:status', viewer, cam.id, status)
    end
    if old ~= status then
        if status == 'destroyed' then Log.Event('destroyed', src, cam, reason)
        elseif status == 'damaged' then Log.Event('damaged', src, cam, reason) end
    end
end

function Cameras.ApplyDamage(cam, amount, src, reason)
    if cam.status == 'destroyed' or amount <= 0 then return end
    local health = math.max(0, cam.health - amount)
    local status = statusFromHealth(health)
    if status ~= cam.status then
        Cameras.SetStatus(cam, status, health, src, reason)
    else
        cam.health = health
        Cameras.dirtyHealth[cam.id] = true
    end
end

-- Hlášení zásahu od klienta (server ověřuje zbraň, vzdálenost, frekvenci)
function Cameras.Hit(src, id, weaponHash, ix, iy, iz)
    if not Config.Damage.enabled then return end
    local cam = getCam(id)
    if not cam or cam.status == 'destroyed' then return end
    if not validVec(tonumber(ix), tonumber(iy), tonumber(iz)) then return end

    local now = GetGameTimer()
    local c = hitCounters[src]
    if not c or now - c.t > 60000 then c = { t = now, n = 0 }; hitCounters[src] = c end
    c.n = c.n + 1
    if c.n > Config.Damage.reportsPerMinute then return end
    if not Cameras.RateOk(src, 'hit', 120) then return end

    local px, py, pz, ped = playerCoords(src)
    if not px or U.Dist3(px, py, pz, cam.x, cam.y, cam.z) > Config.Damage.maxReportDistance then return end
    if U.Dist3(ix, iy, iz, cam.x, cam.y, cam.z) > Config.Damage.impactTolerance then return end

    local weapon = U.H32(weaponHash)
    local dmg = DamageByHash[weapon]
    if not dmg then return end
    if U.H32(GetSelectedPedWeapon(ped)) ~= weapon then return end
    -- chladné zbraně musí být opravdu u kamery
    if MeleeByHash[weapon] and U.Dist3(px, py, pz, cam.x, cam.y, cam.z) > Config.Damage.meleeRange + 2.0 then return end

    Cameras.ApplyDamage(cam, dmg, src, { weapon = tostring(weapon), hp = math.max(0, cam.health - dmg) })
end

-- Výbuchy řeší server sám (nezávisle na klientovi)
function Cameras.Explosion(sender, x, y, z, etype)
    if not Config.Damage.enabled then return end
    local dmg = Config.Damage.explosions[etype]
    if not dmg then return end
    for _, cam in pairs(Cameras.list) do
        if cam.status ~= 'destroyed' and U.Dist3(x, y, z, cam.x, cam.y, cam.z) <= Config.Damage.explosionRadius then
            Cameras.ApplyDamage(cam, dmg, tonumber(sender), { explosion = tostring(etype) })
        end
    end
end

function Cameras.FlushHealth()
    for id in pairs(Cameras.dirtyHealth) do
        local cam = Cameras.list[id]
        if cam then DB.UpdateHealth(id, cam.health) end
        Cameras.dirtyHealth[id] = nil
    end
end

-- Oprava: begin -> (progress na klientu) -> finish
function Cameras.BeginRepair(src, id)
    if not Cameras.RateOk(src, 'repair') then return false, 'rate_limited' end
    local cam = getCam(id)
    if not cam then return false, 'not_found' end
    local ctx = Perms.Context(src)
    if not Perms.CameraCan(ctx, cam, 'repair') then Cameras.Deny(src, 'repair', cam) return false, 'no_permission' end
    if cam.status == 'ok' then return false, 'not_damaged' end
    if Config.Repair.requireNearby and not nearCamera(src, cam, Config.Repair.distance) then return false, 'too_far_from_camera' end
    if Config.Repair.requireItem and Inv.Count(src, Config.Repair.requireItem) < 1 then return false, 'missing_repair_item' end
    Cameras.repairs[src] = { id = cam.id, t = GetGameTimer(), duration = Config.Repair.duration }
    return true, Config.Repair.duration
end

function Cameras.FinishRepair(src, id)
    local r = Cameras.repairs[src]
    Cameras.repairs[src] = nil
    id = math.floor(tonumber(id) or -1)
    if not r or r.id ~= id then return false, 'invalid' end
    if GetGameTimer() - r.t < r.duration * 0.85 then
        Cameras.Deny(src, 'repair_too_fast', getCam(id))
        return false, 'invalid'
    end
    local cam = getCam(id)
    if not cam then return false, 'not_found' end
    local ctx = Perms.Context(src)
    if not Perms.CameraCan(ctx, cam, 'repair') then return false, 'no_permission' end
    if Config.Repair.requireNearby and not nearCamera(src, cam, Config.Repair.distance + 3.0) then return false, 'too_far_from_camera' end
    if Config.Repair.requireItem and Config.Repair.consumeItem then
        if not Inv.Remove(src, Config.Repair.requireItem, 1) then return false, 'missing_repair_item' end
    end
    Cameras.SetStatus(cam, 'ok', Config.Damage.health, src)
    Log.Event('repair', src, cam)
    return true
end

---------------------------------------------------------------------
-- Pohled kamery
---------------------------------------------------------------------
function Cameras.View(src, id)
    if not Cameras.RateOk(src, 'view') then return false, 'rate_limited' end
    local cam = getCam(id)
    if not cam then return false, 'not_found' end
    local ctx = Perms.Context(src)
    if not Perms.CameraCan(ctx, cam, 'view') then Cameras.Deny(src, 'view', cam) return false, 'no_permission' end

    if cam.system == 'business' and not Config.Business.remoteView then
        local px, py, pz = playerCoords(src)
        if not px or U.Dist3(px, py, pz, cam.x, cam.y, cam.z) > Config.Business.viewRadius then return false, 'too_far_from_camera' end
    end

    -- přepnutí z jiné kamery
    local prev = Cameras.viewing[src]
    if prev and Cameras.viewers[prev] then Cameras.viewers[prev][src] = nil end
    Cameras.viewing[src] = cam.id
    Cameras.viewers[cam.id] = Cameras.viewers[cam.id] or {}
    Cameras.viewers[cam.id][src] = true

    local ret
    if Config.View.method == 'teleport' then
        if not Cameras.returnPos[src] then
            local px, py, pz, ped = playerCoords(src)
            if px then
                Cameras.returnPos[src] = { x = px, y = py, z = pz, h = GetEntityHeading(ped) }
                local ident = Perms.Identifier(src)
                if ident then SetResourceKvp('return:' .. ident, json.encode(Cameras.returnPos[src])) end
            end
        end
        ret = Cameras.returnPos[src]
    end

    local model = modelFor(cam)
    local view = model and model.view or { offset = vec3(0.0, 0.0, 0.0), yaw = 0.0, pitch = 0.0 }
    return true, {
        id = cam.id, name = cam.name, category = cam.category, system = cam.system, status = cam.status,
        type = cam.type, x = cam.x, y = cam.y, z = cam.z, rx = cam.rx, ry = cam.ry, rz = cam.rz,
        view = { offset = stripVec(view.offset), yaw = view.yaw or 0.0, pitch = view.pitch or 0.0 },
        typeConfig = Config.CameraTypes[cam.type] or Config.CameraTypes.ROTATABLE,
        returnPos = ret,
    }
end

function Cameras.LeaveView(src, keepReturn)
    local id = Cameras.viewing[src]
    if id and Cameras.viewers[id] then Cameras.viewers[id][src] = nil end
    Cameras.viewing[src] = nil
    local ret = Cameras.returnPos[src]
    Cameras.returnPos[src] = nil
    local ident = Perms.Identifier(src)
    if ident and ret and not keepReturn then DeleteResourceKvp('return:' .. ident) end
    return ret
end

function Cameras.PlayerDropped(src)
    Cameras.LeaveView(src, true)   -- návratová pozice zůstane v KVP, hráč se vrátí při dalším připojení
    Cameras.sessions[src], Cameras.repairs[src], rateStamps[src], hitCounters[src] = nil, nil, nil, nil
    Cameras.ready[src], lastAccess[src] = nil, nil
end

---------------------------------------------------------------------
-- Vytvoření businessu přímo z tabletu
---------------------------------------------------------------------
function Cameras.CanCreateBusiness(ctx)
    local sc = Config.Business.selfCreate
    if not (sc and sc.enabled) or not ctx.identifier then return false end
    local n = 0
    for _ in pairs(Perms.ownerIndex[ctx.identifier] or {}) do n = n + 1 end
    return n < (sc.maxPerPlayer or 1)
end

function Cameras.CreateBusiness(src, name)
    if not Cameras.RateOk(src, 'createBusiness', 3000) then return false, 'rate_limited' end
    if Cameras.Inv.Count(src, Config.Items.tablet) < 1 then return false, 'no_tablet' end
    local ctx = Perms.Context(src)
    if not Cameras.CanCreateBusiness(ctx) then
        Cameras.Deny(src, 'create_business')
        return false, 'business_limit'
    end
    name = U.SanitizeName(name, 2, 64)
    if not name then return false, 'invalid_name' end
    local id
    repeat id = ('biz_%x%04d'):format(os.time(), math.random(0, 9999)) until not Perms.businesses[id]
    local ok, err = Perms.RegisterBusiness(id, name, ctx.identifier, nil, nil)
    if not ok then return false, err or 'invalid' end
    Log.Event('business', src, nil, { business = id, action = 'create', owner = ctx.identifier })
    return true, id
end

---------------------------------------------------------------------
-- Tablet (jeden pro všechny systémy)
---------------------------------------------------------------------
local function publicCam(ctx, cam, extra)
    local _, can = Perms.CameraMask(ctx, cam)
    local model = modelFor(cam)
    local out = {
        id = cam.id, name = cam.name, category = cam.category, system = cam.system,
        modelLabel = model and model.label or cam.model, type = cam.type, status = cam.status, health = cam.health,
        x = U.Round(cam.x, 2), y = U.Round(cam.y, 2), z = U.Round(cam.z, 2),
        installerName = cam.installer_name, installedAt = cam.installed_at,
        department = cam.department, can = can,
    }
    if extra then for k, v in pairs(extra) do out[k] = v end end
    return out
end

function Cameras.TabletPayload(src)
    local ctx = Perms.Context(src)
    local payload = { business = {}, police = nil, canCreateBusiness = Cameras.CanCreateBusiness(ctx) }

    local ids = {}
    for id in pairs(ctx.business) do ids[#ids + 1] = id end
    table.sort(ids)
    for _, id in ipairs(ids) do
        local e = ctx.business[id]
        if e.perms.view or e.perms.manage_perms then
            local cams = {}
            if e.perms.view then
                for _, cam in pairs(Cameras.byBusiness[id] or {}) do cams[#cams + 1] = publicCam(ctx, cam) end
                table.sort(cams, function(a, b) return a.id < b.id end)
            end
            payload.business[#payload.business + 1] = {
                id = id, name = e.name, owner = e.owner, perms = e.perms,
                limit = e.limit, count = Cameras.counts.business[id] or 0,
                cameras = cams,
                categories = Cameras.GetCategories('business', id),
                canCreateCategory = e.perms.category and Config.Business.allowCustomCategories or false,
            }
        end
    end

    if Config.Police.enabled and ctx.police and Perms.PoliceCan(ctx, 'view') then
        local cams, bcams = {}, {}
        for _, cam in pairs(Cameras.list) do
            if cam.system == 'police' then
                if Perms.CameraCan(ctx, cam, 'view') then cams[#cams + 1] = publicCam(ctx, cam) end
            elseif Config.Police.accessBusinessCameras and Perms.PoliceCan(ctx, 'viewBusiness') then
                local b = Perms.businesses[cam.business_id]
                bcams[#bcams + 1] = publicCam(ctx, cam, { businessName = b and b.name or cam.business_id })
            end
        end
        table.sort(cams, function(a, b) return a.id < b.id end)
        table.sort(bcams, function(a, b) return a.id < b.id end)
        local info = ctx.police
        local perms = {}
        for _, key in ipairs(SP.PolicePermissions) do perms[key] = Perms.PoliceCan(ctx, key) end
        payload.police = {
            department = info.cfg.label, deptKey = info.dept, grade = info.grade, perms = perms,
            limit = info.cfg.cameraLimit or 0, count = Cameras.counts.police[info.dept] or 0,
            cameras = cams, businessCameras = bcams,
            categories = Cameras.GetCategories('police'),
            canCreateCategory = perms.category and Config.Police.allowCustomCategories or false,
        }
    end
    return payload
end

---------------------------------------------------------------------
-- Správa členů businessu (jen s oprávněním manage_perms)
---------------------------------------------------------------------
local function businessManager(src, businessId)
    if type(businessId) ~= 'string' then return nil end
    local ctx = Perms.Context(src)
    if not Perms.BusinessCan(ctx, businessId, 'manage_perms') then
        Cameras.Deny(src, 'manage_members', nil, { business = tostring(businessId) })
        return nil
    end
    return ctx
end

function Cameras.GetMembers(src, businessId)
    if not Cameras.RateOk(src, 'members') then return false, 'rate_limited' end
    if not businessManager(src, businessId) then return false, 'no_permission' end
    local b = Perms.businesses[businessId]
    local list = {}
    if b then
        list[#list + 1] = { identifier = b.owner, name = U.L('role_owner'), owner = true, perms = Perms.OwnerPerms() }
        for identifier, m in pairs(Perms.members[businessId] or {}) do
            list[#list + 1] = { identifier = identifier, name = m.name or identifier, owner = false, perms = Perms.NormalizeEmployeePerms(m.perms) }
        end
    end
    return true, list
end

function Cameras.AddMember(src, businessId, targetServerId, perms)
    if not Cameras.RateOk(src, 'members') then return false, 'rate_limited' end
    if not businessManager(src, businessId) then return false, 'no_permission' end
    targetServerId = math.floor(tonumber(targetServerId) or -1)
    if targetServerId <= 0 or not GetPlayerName(targetServerId) then return false, 'player_not_found' end
    local ident = Perms.Identifier(targetServerId)
    if not ident then return false, 'player_not_found' end
    local ok, err = Perms.AddMember(businessId, ident, perms, GetPlayerName(targetServerId))
    if not ok then return false, err or 'invalid' end
    Log.Event('permissions', src, nil, { business = businessId, action = 'add_member', target = ident })
    Cameras.Notify(targetServerId, 'added_to_business', 'success', (Perms.businesses[businessId] or {}).name or businessId)
    return true
end

function Cameras.RemoveMember(src, businessId, identifier)
    if not Cameras.RateOk(src, 'members') then return false, 'rate_limited' end
    if not businessManager(src, businessId) then return false, 'no_permission' end
    if type(identifier) ~= 'string' then return false, 'invalid' end
    local ok = Perms.RemoveMember(businessId, identifier)
    if not ok then return false, 'not_found' end
    Log.Event('permissions', src, nil, { business = businessId, action = 'remove_member', target = identifier })
    return true
end

function Cameras.SetMemberPerms(src, businessId, identifier, perms)
    if not Cameras.RateOk(src, 'members') then return false, 'rate_limited' end
    if not businessManager(src, businessId) then return false, 'no_permission' end
    if type(identifier) ~= 'string' or type(perms) ~= 'table' then return false, 'invalid' end
    local m = Perms.members[businessId] and Perms.members[businessId][identifier]
    if not m then return false, 'not_found' end
    local ok = Perms.AddMember(businessId, identifier, perms, m.name)
    if not ok then return false, 'invalid' end
    Log.Event('permissions', src, nil, { business = businessId, action = 'set_permissions', target = identifier })
    return true
end

---------------------------------------------------------------------
-- Inicializace tabulek zbraní
---------------------------------------------------------------------
function Cameras.InitDamage()
    DamageByHash, MeleeByHash = {}, {}
    for name, dmg in pairs(Config.Damage.weapons) do DamageByHash[U.H32(joaat(name))] = dmg end
    for _, name in ipairs(Config.Damage.meleeWeapons) do MeleeByHash[U.H32(joaat(name))] = true end
end
