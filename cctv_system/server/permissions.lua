-- Oprávnění (server). Business registr + policejní oddělení + kontextové kontroly.
Perms = {
    businesses = {},   -- id -> { id, name, owner, limit, zone }
    members = {},      -- id -> { [identifier] = { name = '', perms = {} } }
    memberIndex = {},  -- identifier -> { [businessId] = true }
    ownerIndex = {},   -- identifier -> { [businessId] = true }
}

local idCache = {}

local function copy(t)
    local o = {}
    for k, v in pairs(t or {}) do o[k] = v end
    return o
end

---------------------------------------------------------------------
-- Identifikátor hráče
---------------------------------------------------------------------
function Perms.Identifier(src)
    src = tonumber(src)
    if not src or src <= 0 then return nil end
    if idCache[src] then return idCache[src] end
    local want = (Config.Identifier or 'license') .. ':'
    for _, id in ipairs(GetPlayerIdentifiers(src)) do
        if id:sub(1, #want) == want then
            idCache[src] = id
            return id
        end
    end
    return nil
end

function Perms.ClearCache(src) idCache[src] = nil end

---------------------------------------------------------------------
-- Job providery (adaptéry pro frameworky – žádný není povinný)
---------------------------------------------------------------------
local frameworkObj = {}
local function getObj(name, getter)
    if frameworkObj[name] == nil then
        local ok, obj = pcall(getter)
        frameworkObj[name] = ok and obj or false
    end
    return frameworkObj[name] or nil
end

local Providers = {}

Providers.esx = function(src)
    local ESX = getObj('esx', function() return exports['es_extended']:getSharedObject() end)
    if not ESX then return nil end
    local x = ESX.GetPlayerFromId(src)
    if not x then return nil end
    local job = x.getJob and x.getJob() or x.job
    if not job then return nil end
    local onduty = job.onDuty
    if onduty == nil then onduty = true end
    return { name = job.name, grade = tonumber(job.grade) or 0, onduty = onduty }
end

local function qbLike(src, resource)
    local player
    if resource == 'qb-core' then
        local QB = getObj('qb', function() return exports['qb-core']:GetCoreObject() end)
        player = QB and QB.Functions.GetPlayer(src)
    else
        local ok, p = pcall(function() return exports.qbx_core:GetPlayer(src) end)
        player = ok and p or nil
    end
    local job = player and player.PlayerData and player.PlayerData.job
    if not job then return nil end
    local grade = type(job.grade) == 'table' and (job.grade.level or 0) or (job.grade or 0)
    return { name = job.name, grade = tonumber(grade) or 0, onduty = job.onduty ~= false }
end
Providers.qbcore = function(src) return qbLike(src, 'qb-core') end
Providers.qbox = function(src) return qbLike(src, 'qbx_core') end

Providers.statebag = function(src)
    local job = Player(src).state[Config.Framework.stateBagKey or 'job']
    if type(job) ~= 'table' or not job.name then return nil end
    return { name = job.name, grade = tonumber(job.grade) or 0, onduty = job.onduty ~= false }
end

Providers.ace = function(src)
    for key, dept in pairs(Config.Police.departments) do
        if IsPlayerAceAllowed(src, 'cctv_system.dept.' .. key) then
            local grade = 0
            for g = 0, 30 do
                if IsPlayerAceAllowed(src, ('cctv_system.dept.%s.grade%d'):format(key, g)) then grade = g end
            end
            return { name = dept.job, grade = grade, onduty = true }
        end
    end
    return nil
end

Providers.custom = function(src)
    if type(Config.Framework.custom) ~= 'function' then return nil end
    local ok, job = pcall(Config.Framework.custom, src)
    if ok and type(job) == 'table' and job.name then
        return { name = job.name, grade = tonumber(job.grade) or 0, onduty = job.onduty ~= false }
    end
    return nil
end

function Perms.GetJob(src)
    local provider = Providers[Config.Framework.jobProvider]
    if not provider then return nil end
    local ok, job = pcall(provider, src)
    if ok then return job end
    U.Debug('job provider error', job)
    return nil
end

---------------------------------------------------------------------
-- Business registr
---------------------------------------------------------------------
local function indexBusiness(b)
    Perms.ownerIndex[b.owner] = Perms.ownerIndex[b.owner] or {}
    Perms.ownerIndex[b.owner][b.id] = true
end

local function unindexOwner(b)
    if Perms.ownerIndex[b.owner] then Perms.ownerIndex[b.owner][b.id] = nil end
end

function Perms.Load()
    Perms.businesses, Perms.members, Perms.memberIndex, Perms.ownerIndex = {}, {}, {}, {}
    for _, row in ipairs(DB.LoadBusinesses()) do
        local b = { id = row.id, name = row.name, owner = row.owner, limit = row.camera_limit, zone = DB.Decode(row.zone) }
        Perms.businesses[b.id] = b
        indexBusiness(b)
    end
    for _, row in ipairs(DB.LoadMembers()) do
        if Perms.businesses[row.business_id] then
            Perms.members[row.business_id] = Perms.members[row.business_id] or {}
            Perms.members[row.business_id][row.identifier] = { name = row.name, perms = DB.Decode(row.permissions) or {} }
            Perms.memberIndex[row.identifier] = Perms.memberIndex[row.identifier] or {}
            Perms.memberIndex[row.identifier][row.business_id] = true
        end
    end
end

local function validId(id)
    return type(id) == 'string' and #id >= 1 and #id <= 48 and id:match('^[%w_%-%.]+$') ~= nil
end
Perms.ValidId = validId

function Perms.RegisterBusiness(id, name, owner, limit, zone)
    id = tostring(id or '')
    if not validId(id) then return false, 'invalid_id' end
    name = U.SanitizeName(name, 2, 64)
    if not name then return false, 'invalid_name' end
    if type(owner) ~= 'string' or owner == '' then return false, 'invalid_owner' end
    limit = limit and math.floor(tonumber(limit) or 0) or nil
    if limit and limit < 0 then limit = nil end
    if zone and not (type(zone) == 'table' and U.IsNum(zone.x) and U.IsNum(zone.y) and U.IsNum(zone.z) and U.IsNum(zone.radius)) then zone = nil end
    local old = Perms.businesses[id]
    if old then unindexOwner(old) end
    local b = { id = id, name = name, owner = owner, limit = limit, zone = zone }
    Perms.businesses[id] = b
    indexBusiness(b)
    DB.UpsertBusiness(id, name, owner, limit, zone)
    if Cameras and Cameras.QueueAccessRefresh then Cameras.QueueAccessRefresh() end
    return true
end

function Perms.RemoveBusiness(id)
    local b = Perms.businesses[id]
    if not b then return false end
    unindexOwner(b)
    for identifier in pairs(Perms.members[id] or {}) do
        if Perms.memberIndex[identifier] then Perms.memberIndex[identifier][id] = nil end
    end
    Perms.members[id] = nil
    Perms.businesses[id] = nil
    DB.DeleteBusiness(id)
    return true
end

function Perms.NormalizeEmployeePerms(raw)
    local out = copy(Config.Business.defaultEmployeePermissions)
    for _, key in ipairs(SP.BusinessPermissions) do
        if type(raw) == 'table' and type(raw[key]) == 'boolean' then out[key] = raw[key] end
        if out[key] == nil then out[key] = false end
    end
    return out
end

function Perms.OwnerPerms()
    local out = {}
    for _, key in ipairs(SP.BusinessPermissions) do
        out[key] = (Config.Business.ownerPermissions[key] ~= false)
    end
    return out
end

function Perms.AddMember(id, identifier, perms, name)
    if not Perms.businesses[id] or type(identifier) ~= 'string' or identifier == '' then return false end
    if Perms.businesses[id].owner == identifier then return false, 'is_owner' end
    local clean = {}
    if type(perms) == 'table' then
        for _, key in ipairs(SP.BusinessPermissions) do
            if type(perms[key]) == 'boolean' then clean[key] = perms[key] end
        end
    end
    Perms.members[id] = Perms.members[id] or {}
    Perms.members[id][identifier] = { name = name, perms = clean }
    Perms.memberIndex[identifier] = Perms.memberIndex[identifier] or {}
    Perms.memberIndex[identifier][id] = true
    DB.UpsertMember(id, identifier, name, clean)
    if Cameras and Cameras.QueueAccessRefresh then Cameras.QueueAccessRefresh() end
    return true
end

function Perms.RemoveMember(id, identifier)
    if not (Perms.members[id] and Perms.members[id][identifier]) then return false end
    Perms.members[id][identifier] = nil
    if Perms.memberIndex[identifier] then Perms.memberIndex[identifier][id] = nil end
    DB.DeleteMember(id, identifier)
    if Cameras and Cameras.QueueAccessRefresh then Cameras.QueueAccessRefresh() end
    return true
end

function Perms.BusinessLimit(id, entry)
    local b = Perms.businesses[id]
    return (b and b.limit) or (entry and entry.limit) or Config.Business.defaultCameraLimit
end

-- Mapa businessů, do kterých hráč patří (včetně externího poskytovatele)
function Perms.BuildBusinessAccess(src, identifier)
    local out = {}
    if identifier then
        for id in pairs(Perms.ownerIndex[identifier] or {}) do
            local b = Perms.businesses[id]
            if b then out[id] = { id = id, name = b.name, owner = true, perms = Perms.OwnerPerms(), limit = Perms.BusinessLimit(id) } end
        end
        for id in pairs(Perms.memberIndex[identifier] or {}) do
            local b = Perms.businesses[id]
            local m = Perms.members[id] and Perms.members[id][identifier]
            if b and m and not out[id] then
                out[id] = { id = id, name = b.name, owner = false, perms = Perms.NormalizeEmployeePerms(m.perms), limit = Perms.BusinessLimit(id) }
            end
        end
    end
    local provider = Config.Business.externalProvider
    if type(provider) == 'function' then
        local ok, list = pcall(provider, src, identifier)
        if ok and type(list) == 'table' then
            for _, e in ipairs(list) do
                local id = e.id and tostring(e.id)
                if id and validId(id) then
                    local perms = e.owner and Perms.OwnerPerms() or Perms.NormalizeEmployeePerms(e.permissions)
                    local cur = out[id]
                    if cur then
                        for k, v in pairs(perms) do if v then cur.perms[k] = true end end
                        cur.owner = cur.owner or e.owner == true
                    else
                        out[id] = { id = id, name = e.name or id, owner = e.owner == true, perms = perms,
                                    limit = tonumber(e.cameraLimit) or Config.Business.defaultCameraLimit }
                    end
                end
            end
        else
            U.Debug('externalProvider error', list)
        end
    end
    return out
end

---------------------------------------------------------------------
-- Kontext hráče (spočítá se jednou na požadavek)
---------------------------------------------------------------------
function Perms.PoliceInfo(src)
    if not Config.Police.enabled then return nil end
    local job = Perms.GetJob(src)
    if not job then return nil end
    for key, cfg in pairs(Config.Police.departments) do
        if cfg.job == job.name and cfg.enabled ~= false then
            if Config.Police.requireOnDuty and job.onduty == false then return nil end
            return { dept = key, cfg = cfg, grade = job.grade }
        end
    end
    return nil
end

function Perms.Context(src)
    local identifier = Perms.Identifier(src)
    return {
        src = src,
        identifier = identifier,
        business = Perms.BuildBusinessAccess(src, identifier),
        police = Perms.PoliceInfo(src),
    }
end

function Perms.PoliceCan(ctx, action)
    local info = ctx.police
    if not info then return false end
    local min = info.cfg.grades and info.cfg.grades[action]
    return min ~= nil and info.grade >= min
end

function Perms.PoliceSees(info, dept)
    local sees = info.cfg.sees
    if sees == nil or sees == 'all' then return true end
    if type(sees) == 'table' then
        for _, d in ipairs(sees) do if d == dept then return true end end
    end
    return dept == info.dept
end

function Perms.BusinessCan(ctx, businessId, action)
    local e = ctx.business[businessId]
    return e ~= nil and e.perms[action] == true
end

-- Hlavní kontrola nad konkrétní kamerou (business a policie jsou striktně oddělené)
function Perms.CameraCan(ctx, cam, action)
    if cam.system == 'business' then
        if Perms.BusinessCan(ctx, cam.business_id, action) then return true end
        if action == 'view' and Config.Police.enabled and Config.Police.accessBusinessCameras and Perms.PoliceCan(ctx, 'viewBusiness') then
            return true
        end
        return false
    end
    -- policejní kamery
    if not Config.Police.enabled or not ctx.police then return false end
    if not Perms.PoliceCan(ctx, action) then return false end
    if not Perms.PoliceSees(ctx.police, cam.department) then return false end
    if action ~= 'view' and ctx.police.cfg.manageOwnOnly and cam.department ~= ctx.police.dept then return false end
    return true
end

function Perms.CameraMask(ctx, cam)
    local can = {}
    for _, action in ipairs(SP.CameraActions) do can[action] = Perms.CameraCan(ctx, cam, action) end
    return SP.Pack(can), can
end
