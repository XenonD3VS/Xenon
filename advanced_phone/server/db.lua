-- Driver independent helpers for the storage layer.
-- The actual driver lives in server/storage.lua (JSON files or MySQL).
--
-- API (identical in both drivers):
--   DB.Insert(table, row)                      -> id | nil, err
--   DB.Find(table, where, { order, limit, offset }) -> rows
--   DB.FindOne(table, where, { order })        -> row | nil
--   DB.Update(table, where, changes)           -> affected rows
--   DB.Delete(table, where)                    -> affected rows
--   DB.Count(table, where)                     -> number
--
-- where = { column = value, column = DB.IN({...}), column = DB.LIKE('%x%'), column = DB.GT(5), column = DB.NULL }
-- order = { 'created_at', 'desc' }  or  { { 'pinned', 'desc' }, { 'updated_at', 'desc' } }
-- changes may use DB.INC(n) for atomic counters

DB = DB or {}

DB.NULL = { __op = 'null' }
DB.NOTNULL = { __op = 'notnull' }

function DB.IN(list) return { __op = 'in', v = list } end
function DB.LIKE(pattern) return { __op = 'like', v = pattern } end
function DB.NE(v) return { __op = '!=', v = v } end
function DB.GT(v) return { __op = '>', v = v } end
function DB.GTE(v) return { __op = '>=', v = v } end
function DB.LT(v) return { __op = '<', v = v } end
function DB.LTE(v) return { __op = '<=', v = v } end
function DB.INC(n) return { __op = 'inc', v = n or 1 } end

function DB.IsOp(v)
    return type(v) == 'table' and v.__op ~= nil
end

function DB.Def(name)
    local def = Schema[name]
    if not def then error(('[' .. XPhone.Tag .. '] unknown table %s'):format(tostring(name)), 3) end
    return def
end

function DB.AssertColumns(def, tbl)
    if not tbl then return end
    for k in pairs(tbl) do
        if not def.map[k] then
            error(('[' .. XPhone.Tag .. '] unknown column %s.%s'):format(def.name, tostring(k)), 4)
        end
    end
end

-- fills defaults + created_at, returns a new table
function DB.PrepareInsert(def, row)
    DB.AssertColumns(def, row)
    local out = {}
    for _, name in ipairs(def.order) do
        local c = def.map[name]
        local v = row[name]
        if v == nil and c.type ~= 'id' then
            if name == 'created_at' or name == 'updated_at' then
                v = os.time()
            elseif c.default ~= nil then
                v = c.default
            end
        end
        out[name] = v
    end
    return out
end

local function normalizeOrder(order)
    if not order then return nil end
    if type(order[1]) == 'string' then return { order } end
    return order
end
DB.NormalizeOrder = normalizeOrder

function DB.ToBool(v)
    if v == nil then return nil end
    if type(v) == 'boolean' then return v end
    return v == 1 or v == '1' or v == 'true'
end

local function safeDecode(str)
    if type(str) ~= 'string' or str == '' then return str end
    local ok, res = pcall(json.decode, str)
    if ok then return res end
    return nil
end
DB.SafeDecode = safeDecode

-- cast a raw row coming from SQL into proper lua types
function DB.CastRow(def, row)
    if not row then return nil end
    for k, v in pairs(row) do
        local c = def.map[k]
        if c then
            if c.type == 'bool' then
                row[k] = DB.ToBool(v)
            elseif c.type == 'json' then
                row[k] = safeDecode(v)
            elseif type(v) == 'string' and (c.type == 'id' or c.type == 'int' or c.type == 'bigint' or c.type == 'time' or c.type == 'float') then
                -- some MySQL setups hand BIGINT / DOUBLE back as strings
                row[k] = tonumber(v) or v
            end
        end
    end
    return row
end

function DB.Log(...)
    if Config.Debug then print('^5[' .. XPhone.Tag .. ':db]^7', ...) end
end
