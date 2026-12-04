-- ============================================================================
--  STORAGE DRIVER: MySQL / MariaDB přes oxmysql (verze s databází)
--  Tables are created automatically on start (CREATE TABLE IF NOT EXISTS),
--  missing columns are added automatically (ALTER TABLE ... ADD COLUMN).
--  Nothing has to be imported by hand.
-- ============================================================================

DB.driver = 'mysql'
DB.ready = false

local function q(name) return '`' .. name .. '`' end

local function sqlType(c)
    local t = c.type
    if t == 'id' then return 'INT UNSIGNED NOT NULL AUTO_INCREMENT' end
    if t == 'string' then return ('VARCHAR(%d)'):format(c.len or 255) end
    if t == 'text' then return 'MEDIUMTEXT' end
    if t == 'json' then return 'LONGTEXT' end
    if t == 'int' then return 'INT' end
    if t == 'bigint' or t == 'time' then return 'BIGINT' end
    if t == 'float' then return 'DOUBLE' end
    if t == 'bool' then return 'TINYINT(1)' end
    return 'TEXT'
end

local function sqlDefault(c)
    if c.default == nil or c.type == 'text' or c.type == 'json' then return '' end
    if c.type == 'bool' then return ' NOT NULL DEFAULT ' .. (c.default and '1' or '0') end
    if type(c.default) == 'number' then return ' NOT NULL DEFAULT ' .. c.default end
    return (" DEFAULT '%s'"):format(tostring(c.default):gsub("'", "''"))
end

local function columnSql(name, c)
    return q(name) .. ' ' .. sqlType(c) .. sqlDefault(c)
end

local function encodeValue(c, v)
    if v == nil or v == DB.NULL then return nil end
    if c.type == 'json' then return json.encode(v) end
    if c.type == 'bool' then return v and 1 or 0 end
    return v
end

-- --------------------------------------------------------------- builders
local function buildWhere(def, where, params)
    if not where or next(where) == nil then return '' end
    DB.AssertColumns(def, where)
    local parts = {}
    -- deterministic order helps the MySQL query cache
    local keys = {}
    for k in pairs(where) do keys[#keys + 1] = k end
    table.sort(keys)
    for _, col in ipairs(keys) do
        local cond = where[col]
        local c = def.map[col]
        if DB.IsOp(cond) then
            local op = cond.__op
            if op == 'null' then
                parts[#parts + 1] = q(col) .. ' IS NULL'
            elseif op == 'notnull' then
                parts[#parts + 1] = q(col) .. ' IS NOT NULL'
            elseif op == 'in' then
                if #cond.v == 0 then
                    parts[#parts + 1] = '0 = 1'
                else
                    local marks = {}
                    for i, v in ipairs(cond.v) do
                        marks[i] = '?'
                        params[#params + 1] = encodeValue(c, v)
                    end
                    parts[#parts + 1] = q(col) .. ' IN (' .. table.concat(marks, ',') .. ')'
                end
            elseif op == 'like' then
                parts[#parts + 1] = q(col) .. ' LIKE ?'
                params[#params + 1] = cond.v
            elseif op == '!=' then
                parts[#parts + 1] = '(' .. q(col) .. ' <> ? OR ' .. q(col) .. ' IS NULL)'
                params[#params + 1] = encodeValue(c, cond.v)
            elseif op == '>' or op == '>=' or op == '<' or op == '<=' then
                parts[#parts + 1] = q(col) .. ' ' .. op .. ' ?'
                params[#params + 1] = encodeValue(c, cond.v)
            end
        else
            parts[#parts + 1] = q(col) .. ' = ?'
            params[#params + 1] = encodeValue(c, cond)
        end
    end
    return ' WHERE ' .. table.concat(parts, ' AND ')
end

local function buildOrder(def, order)
    order = DB.NormalizeOrder(order)
    if not order then return '' end
    local parts = {}
    for _, o in ipairs(order) do
        if not def.map[o[1]] then error('unknown order column ' .. tostring(o[1])) end
        parts[#parts + 1] = q(o[1]) .. ((o[2] or 'asc'):lower() == 'desc' and ' DESC' or ' ASC')
    end
    parts[#parts + 1] = '`id` ' .. ((order[1][2] or 'asc'):lower() == 'desc' and 'DESC' or 'ASC')
    return ' ORDER BY ' .. table.concat(parts, ', ')
end

local function buildLimit(opts)
    if not opts or not opts.limit then return '' end
    return (' LIMIT %d OFFSET %d'):format(math.floor(opts.limit), math.floor(opts.offset or 0))
end

-- --------------------------------------------------------------------- API
function DB.Insert(name, row)
    local def = DB.Def(name)
    local data = DB.PrepareInsert(def, row)
    local cols, marks, params = {}, {}, {}
    for _, col in ipairs(def.order) do
        local c = def.map[col]
        if c.type ~= 'id' and data[col] ~= nil then
            cols[#cols + 1] = q(col)
            marks[#marks + 1] = '?'
            params[#params + 1] = encodeValue(c, data[col])
        end
    end
    local sql = ('INSERT INTO %s (%s) VALUES (%s)'):format(q(def.table), table.concat(cols, ','), table.concat(marks, ','))
    local ok, id = pcall(MySQL.insert.await, sql, params)
    if not ok then
        if tostring(id):find('Duplicate') then return nil, 'duplicate' end
        print('^1[' .. GetCurrentResourceName() .. '] SQL error:^7 ' .. tostring(id))
        return nil, 'error'
    end
    return id
end

function DB.Find(name, where, opts)
    local def = DB.Def(name)
    local params = {}
    local cols = {}
    for _, col in ipairs(def.order) do
        -- big external blobs are only loaded through FindOne
        if not def.map[col].external then cols[#cols + 1] = q(col) end
    end
    local sql = 'SELECT ' .. table.concat(cols, ',') .. ' FROM ' .. q(def.table)
        .. buildWhere(def, where, params) .. buildOrder(def, opts and opts.order) .. buildLimit(opts)
    local rows = MySQL.query.await(sql, params) or {}
    for i = 1, #rows do DB.CastRow(def, rows[i]) end
    return rows
end

function DB.FindOne(name, where, opts)
    local def = DB.Def(name)
    local params = {}
    local sql = 'SELECT * FROM ' .. q(def.table) .. buildWhere(def, where, params)
        .. buildOrder(def, opts and opts.order) .. ' LIMIT 1'
    local row = MySQL.single.await(sql, params)
    return DB.CastRow(def, row)
end

function DB.Update(name, where, changes)
    local def = DB.Def(name)
    DB.AssertColumns(def, changes)
    local sets, params = {}, {}
    for col, v in pairs(changes) do
        local c = def.map[col]
        if DB.IsOp(v) and v.__op == 'inc' then
            sets[#sets + 1] = q(col) .. ' = COALESCE(' .. q(col) .. ', 0) + ?'
            params[#params + 1] = v.v
        elseif v == DB.NULL then
            sets[#sets + 1] = q(col) .. ' = NULL'
        else
            sets[#sets + 1] = q(col) .. ' = ?'
            params[#params + 1] = encodeValue(c, v)
        end
    end
    if #sets == 0 then return 0 end
    local sql = 'UPDATE ' .. q(def.table) .. ' SET ' .. table.concat(sets, ', ') .. buildWhere(def, where, params)
    return MySQL.update.await(sql, params) or 0
end

function DB.Delete(name, where)
    local def = DB.Def(name)
    local params = {}
    local sql = 'DELETE FROM ' .. q(def.table) .. buildWhere(def, where, params)
    return MySQL.update.await(sql, params) or 0
end

function DB.Count(name, where)
    local def = DB.Def(name)
    local params = {}
    local sql = 'SELECT COUNT(*) FROM ' .. q(def.table) .. buildWhere(def, where, params)
    return MySQL.scalar.await(sql, params) or 0
end

function DB.Flush() return 0 end

-- ----------------------------------------------------------- auto install
local function existingColumns(name)
    local rows = MySQL.query.await(
        'SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?', { name }) or {}
    local set = {}
    for _, r in ipairs(rows) do set[r.COLUMN_NAME] = true end
    return set
end

local function existingIndexes(name)
    local rows = MySQL.query.await(
        'SELECT INDEX_NAME FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?', { name }) or {}
    local set = {}
    for _, r in ipairs(rows) do set[r.INDEX_NAME] = true end
    return set
end

local function indexName(prefix, cols) return prefix .. '_' .. table.concat(cols, '_') end

local function installTable(def)
    local lines = {}
    for _, col in ipairs(def.order) do lines[#lines + 1] = '  ' .. columnSql(col, def.map[col]) end
    lines[#lines + 1] = '  PRIMARY KEY (`id`)'
    for _, cols in ipairs(def.unique or {}) do
        local qc = {}
        for i, c in ipairs(cols) do qc[i] = q(c) end
        lines[#lines + 1] = ('  UNIQUE KEY %s (%s)'):format(q(indexName('uq', cols)), table.concat(qc, ','))
    end
    for _, cols in ipairs(def.index or {}) do
        local qc = {}
        for i, c in ipairs(cols) do qc[i] = q(c) end
        lines[#lines + 1] = ('  KEY %s (%s)'):format(q(indexName('ix', cols)), table.concat(qc, ','))
    end
    local sql = ('CREATE TABLE IF NOT EXISTS %s (\n%s\n) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci')
        :format(q(def.table), table.concat(lines, ',\n'))
    MySQL.query.await(sql)

    -- migrations: add missing columns / indexes
    local have = existingColumns(def.table)
    local prev
    for _, col in ipairs(def.order) do
        if not have[col] then
            local after = prev and (' AFTER ' .. q(prev)) or ' FIRST'
            MySQL.query.await(('ALTER TABLE %s ADD COLUMN %s%s'):format(q(def.table), columnSql(col, def.map[col]), after))
            print(('^3[%s]^7 + %s.%s'):format(GetCurrentResourceName(), def.table, col))
        end
        prev = col
    end
    local idx = existingIndexes(def.table)
    for _, cols in ipairs(def.index or {}) do
        local n = indexName('ix', cols)
        if not idx[n] then
            local qc = {}
            for i, c in ipairs(cols) do qc[i] = q(c) end
            pcall(MySQL.query.await, ('ALTER TABLE %s ADD INDEX %s (%s)'):format(q(def.table), q(n), table.concat(qc, ',')))
        end
    end
end

function DB.Init()
    local started = GetGameTimer()
    local names = {}
    for name in pairs(Schema) do names[#names + 1] = name end
    table.sort(names)
    for _, name in ipairs(names) do
        local ok, err = pcall(installTable, Schema[name])
        if not ok then
            print(('^1[%s] CREATE TABLE %s failed: %s^7'):format(GetCurrentResourceName(), Schema[name].table, tostring(err)))
        end
    end
    DB.ready = true
    print(('^2[%s]^7 %s (%d ms)'):format(GetCurrentResourceName(), L('storage_sql', #names), GetGameTimer() - started))
end
