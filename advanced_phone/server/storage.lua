-- ============================================================================
--  STORAGE DRIVER: JSON FILES (verze bez databáze)
--  Every table is kept in memory and written to data/<table>.json.
--  Files are created automatically on first start, nothing has to be imported.
-- ============================================================================

DB.driver = 'json'
DB.ready = false

local RES = GetCurrentResourceName()
local DATA_DIR = 'data/'
local MEDIA_DIR = 'data/media/'
local store = {} -- name -> { rows = {}, byId = {}, nextId = 1, dirty = false }

local function deepcopy(v)
    if type(v) ~= 'table' then return v end
    local out = {}
    for k, val in pairs(v) do out[k] = deepcopy(val) end
    return out
end

local function encode(value)
    if Config.Storage.PrettyJson then
        return json.encode(value, { indent = true })
    end
    return json.encode(value)
end

local function externalColumn(def)
    for _, name in ipairs(def.order) do
        if def.map[name].external then return name end
    end
end

local function saveTable(name)
    local t = store[name]
    if not t then return end
    local def = Schema[name]
    local ext = externalColumn(def)
    local rows = t.rows
    if ext then
        rows = {}
        for i, r in ipairs(t.rows) do
            local copy = {}
            for k, v in pairs(r) do if k ~= ext then copy[k] = v end end
            rows[i] = copy
        end
    end
    local ok = SaveResourceFile(RES, DATA_DIR .. name .. '.json', encode({ nextId = t.nextId, rows = rows }), -1)
    if not ok then
        print('^1[' .. XPhone.Tag .. '] ' .. L('save_failed', DATA_DIR, name) .. '^7')
        return
    end
    t.dirty = false
end

local function loadTable(name)
    local raw = LoadResourceFile(RES, DATA_DIR .. name .. '.json')
    local t = { rows = {}, byId = {}, nextId = 1, dirty = false }
    if raw and raw ~= '' then
        local ok, data = pcall(json.decode, raw)
        if ok and type(data) == 'table' then
            t.rows = data.rows or {}
            t.nextId = data.nextId or 1
        else
            print('^1[' .. XPhone.Tag .. '] ' .. L('file_corrupt', DATA_DIR, name) .. '^7')
            SaveResourceFile(RES, DATA_DIR .. name .. '.broken-' .. os.time() .. '.json', raw, -1)
        end
    end
    -- columns added by a newer version get their default value (same as ALTER TABLE in the SQL version)
    local def = DB.Def(name)
    local defaults = {}
    for _, col in ipairs(def.order) do
        local c = def.map[col]
        if c.type ~= 'id' and c.default ~= nil and type(c.default) ~= 'table' then defaults[col] = c.default end
    end
    for _, r in ipairs(t.rows) do
        for col, v in pairs(defaults) do
            if r[col] == nil then r[col] = v end
        end
        t.byId[r.id] = r
        if r.id >= t.nextId then t.nextId = r.id + 1 end
    end
    store[name] = t
    if not raw then
        saveTable(name) -- create the file right away
        DB.Log('created', name)
    end
end

-- ---------------------------------------------------------------- matching
local function likeMatch(value, pattern)
    if value == nil then return false end
    if type(value) == 'table' then value = json.encode(value) end -- json columns: search the encoded text like SQL does
    value = tostring(value):lower()
    pattern = tostring(pattern):lower()
    local starts = pattern:sub(1, 1) == '%'
    local ends = pattern:sub(-1) == '%'
    local needle = pattern:gsub('^%%', ''):gsub('%%$', '')
    if starts and ends then
        return value:find(needle, 1, true) ~= nil
    elseif starts then
        return needle == '' or value:sub(-#needle) == needle
    elseif ends then
        return value:sub(1, #needle) == needle
    end
    return value == needle
end

local function matches(row, where)
    if not where then return true end
    for col, cond in pairs(where) do
        local v = row[col]
        if DB.IsOp(cond) then
            local op, c = cond.__op, cond.v
            if op == 'null' then
                if v ~= nil then return false end
            elseif op == 'notnull' then
                if v == nil then return false end
            elseif op == 'in' then
                local found = false
                for _, x in ipairs(c) do if x == v then found = true break end end
                if not found then return false end
            elseif op == 'like' then
                if not likeMatch(v, c) then return false end
            elseif op == '!=' then
                if v == c then return false end
            elseif v == nil then
                return false
            elseif op == '>' then
                if not (v > c) then return false end
            elseif op == '>=' then
                if not (v >= c) then return false end
            elseif op == '<' then
                if not (v < c) then return false end
            elseif op == '<=' then
                if not (v <= c) then return false end
            end
        else
            if v ~= cond then return false end
        end
    end
    return true
end

local function compare(a, b, order)
    for _, o in ipairs(order) do
        local col, dir = o[1], (o[2] or 'asc'):lower()
        local va, vb = a[col], b[col]
        if type(va) == 'boolean' then va = va and 1 or 0 end
        if type(vb) == 'boolean' then vb = vb and 1 or 0 end
        if va ~= vb then
            if va == nil then return dir == 'desc' and false or true end
            if vb == nil then return dir == 'desc' and true or false end
            if dir == 'desc' then return va > vb end
            return va < vb
        end
    end
    -- same tie-breaker as the SQL driver: id in the direction of the first column
    if (order[1][2] or 'asc'):lower() == 'desc' then return a.id > b.id end
    return a.id < b.id
end

local function select(name, where, opts)
    local t = store[name]
    local def = DB.Def(name)
    DB.AssertColumns(def, where)
    local out = {}
    for _, r in ipairs(t.rows) do
        if matches(r, where) then out[#out + 1] = r end
    end
    local order = DB.NormalizeOrder(opts and opts.order)
    if order then
        table.sort(out, function(a, b) return compare(a, b, order) end)
    end
    local offset = (opts and opts.offset) or 0
    local limit = opts and opts.limit
    if offset > 0 or limit then
        local sliced = {}
        local last = limit and (offset + limit) or #out
        for i = offset + 1, math.min(last, #out) do sliced[#sliced + 1] = out[i] end
        out = sliced
    end
    return out
end

-- -------------------------------------------------------------------- API
function DB.Insert(name, row)
    local def = DB.Def(name)
    local t = store[name]
    local data = DB.PrepareInsert(def, row)
    if def.unique then
        for _, cols in ipairs(def.unique) do
            local where, valid = {}, true
            for _, c in ipairs(cols) do
                if data[c] == nil then valid = false break end
                where[c] = data[c]
            end
            if valid and #select(name, where, { limit = 1 }) > 0 then
                return nil, 'duplicate'
            end
        end
    end
    data.id = t.nextId
    t.nextId = t.nextId + 1
    local ext = externalColumn(def)
    if ext and data[ext] ~= nil then
        SaveResourceFile(RES, MEDIA_DIR .. data.id .. '.txt', tostring(data[ext]), -1)
        data[ext] = nil
    end
    t.rows[#t.rows + 1] = data
    t.byId[data.id] = data
    t.dirty = true
    return data.id
end

function DB.Find(name, where, opts)
    local rows = select(name, where, opts)
    local out = {}
    for i, r in ipairs(rows) do out[i] = deepcopy(r) end
    return out
end

function DB.FindOne(name, where, opts)
    local def = DB.Def(name)
    local rows
    if where and where.id and not DB.IsOp(where.id) and next(where, nil) and not next(where, next(where)) then
        local r = store[name].byId[where.id]
        rows = r and { r } or {}
    else
        local o = opts and deepcopy(opts) or {}
        o.limit = 1
        rows = select(name, where, o)
    end
    local row = rows[1] and deepcopy(rows[1]) or nil
    if row then
        local ext = externalColumn(def)
        if ext then row[ext] = LoadResourceFile(RES, MEDIA_DIR .. row.id .. '.txt') end
    end
    return row
end

function DB.Update(name, where, changes)
    local def = DB.Def(name)
    DB.AssertColumns(def, changes)
    local rows = select(name, where)
    for _, r in ipairs(rows) do
        for k, v in pairs(changes) do
            if DB.IsOp(v) and v.__op == 'inc' then
                r[k] = (r[k] or 0) + v.v
            elseif v == DB.NULL then
                r[k] = nil
            else
                r[k] = deepcopy(v)
            end
        end
    end
    if #rows > 0 then store[name].dirty = true end
    return #rows
end

function DB.Delete(name, where)
    local def = DB.Def(name)
    local t = store[name]
    local ext = externalColumn(def)
    local kept, removed = {}, 0
    for _, r in ipairs(t.rows) do
        if matches(r, where) then
            removed = removed + 1
            t.byId[r.id] = nil
            if ext then
                pcall(os.remove, GetResourcePath(RES) .. '/' .. MEDIA_DIR .. r.id .. '.txt')
            end
        else
            kept[#kept + 1] = r
        end
    end
    if removed > 0 then
        t.rows = kept
        t.dirty = true
    end
    return removed
end

function DB.Count(name, where)
    return #select(name, where)
end

function DB.Flush()
    local n = 0
    for name, t in pairs(store) do
        if t.dirty then saveTable(name) n = n + 1 end
    end
    return n
end

-- -------------------------------------------------------------------- boot
function DB.Init()
    local count = 0
    for name in pairs(Schema) do
        loadTable(name)
        count = count + 1
    end
    DB.ready = true
    print('^2[' .. XPhone.Tag .. ']^7 ' .. L('storage_json', count, RES, DATA_DIR))

    CreateThread(function()
        while true do
            Wait((Config.Storage.SaveInterval or 30) * 1000)
            local n = DB.Flush()
            if n > 0 then DB.Log('autosave', n, 'tables') end
        end
    end)
end

AddEventHandler('onResourceStop', function(res)
    if res == RES then DB.Flush() end
end)
AddEventHandler('txAdmin:events:serverShuttingDown', function() DB.Flush() end)
AddEventHandler('txAdmin:events:scheduledRestart', function(e)
    if e and e.secondsRemaining and e.secondsRemaining <= 60 then DB.Flush() end
end)
