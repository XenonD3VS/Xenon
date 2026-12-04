-- ============================================================================
--  Services (companies)
--  · list of companies with live status (employees on duty)
--  · employee list (name, grade, on duty / online / offline, number)
--  · calls routed to employees on duty (optionally anonymous), messages
--  · employees: duty, call toggle, customer inbox
--  · boss: hire, fire, promote / demote, company account
-- ============================================================================

local S = Config.ServiceSettings or {}
local M = S.Management or {}

Phone.companyCalls = {}     -- src -> { companyId = false } (false = does not take company calls)
local roster = {}           -- src -> { companyId = row } rows of online players (cache)
local members = {}          -- src -> { companyId = membership }

local function lower(v) return type(v) == 'string' and v:lower() or nil end

local function isBossRank(c, ...)
    for _, r in ipairs(c.bossRanks or {}) do
        local rl = lower(r)
        for i = 1, select('#', ...) do
            if rl and rl == lower((select(i, ...))) then return true end
        end
    end
    return false
end

-- grades of a company, lowest first: { { grade = 0, name, label, boss } }
function Phone.CompanyGrades(c, jobName)
    local list = c.job and Bridge.GetJobGrades(jobName or c.job)
    if list and #list > 0 then
        for _, g in ipairs(list) do g.boss = g.boss or isBossRank(c, g.name, g.label) end
        return list
    end
    list = {}
    for i, label in ipairs(c.grades or {}) do
        list[i] = { grade = i - 1, name = label, label = label, boss = isBossRank(c, label) }
    end
    if #list == 0 then list[1] = { grade = 0, name = 'employee', label = L('employee'), boss = false } end
    return list
end

local function findGrade(grades, grade)
    for _, g in ipairs(grades) do if g.grade == grade then return g end end
end

-- ------------------------------------------------------------ membership
local function computeMembership(src, c)
    local aceBoss = IsPlayerAceAllowed(src, 'xphone.boss.' .. c.id)
    local job = c.job and Bridge.GetJob(src)
    if job and Phone.HasCompanyJob(c, job.name) then
        return {
            via = 'job', grade = job.grade, label = job.gradeLabel or job.gradeName,
            boss = job.isBoss or isBossRank(c, job.gradeName, job.gradeLabel) or aceBoss,
            aceBoss = aceBoss, onDuty = job.onDuty,
        }
    end
    local row = roster[src] and roster[src][c.id]
    if aceBoss or IsPlayerAceAllowed(src, 'xphone.company.' .. c.id) then
        local grade = row and row.grade or 0
        local g = findGrade(Phone.CompanyGrades(c), grade)
        return { via = 'ace', grade = grade, label = g and g.label, boss = aceBoss or (g and g.boss) or false, aceBoss = aceBoss }
    end
    if row and row.via == 'phone' then
        local g = findGrade(Phone.CompanyGrades(c), row.grade)
        return { via = 'phone', grade = row.grade, label = g and g.label or row.grade_label, boss = g and g.boss or false }
    end
end

function Phone.Member(src, companyId) return members[src] and members[src][companyId] end
function Phone.IsEmployee(src, companyId) return Phone.Member(src, companyId) ~= nil end

local function canDuty() return M.Enabled ~= false and M.Duty ~= false end

-- live status for everybody's Services app (debounced)
local statusQueued = false
local function broadcastStatus()
    if statusQueued then return end
    statusQueued = true
    SetTimeout(600, function()
        statusQueued = false
        local online = {}
        for _, c in ipairs(Config.Companies) do online[c.id] = #Phone.EmployeesOnDuty(c.id) end
        for s in pairs(Phone.players) do Phone.Push(s, 'services:status', online) end
    end)
end
Phone.BroadcastCompanyStatus = broadcastStatus

-- re-reads the player's jobs / ACE / roster and keeps the employee table in sync
function Phone.RefreshMembership(src, push)
    local p = Phone.players[src]
    if not p then return end
    roster[src] = {}
    for _, row in ipairs(DB.Find('phone_company_employees', { identifier = p.identifier })) do roster[src][row.company] = row end
    members[src] = {}
    Phone.duty[src] = Phone.duty[src] or {}
    Phone.companyCalls[src] = Phone.companyCalls[src] or {}

    local changed = false
    for _, c in ipairs(Config.Companies) do
        local m = computeMembership(src, c)
        local row = roster[src][c.id]
        if m then
            members[src][c.id] = m
            local data = { number = p.number, name = p.name, grade = m.grade, grade_label = m.label, boss = m.boss == true, via = m.via }
            if row then
                local diff = false
                for k, v in pairs(data) do if row[k] ~= v then diff = true end end
                if diff then
                    DB.Update('phone_company_employees', { id = row.id }, data)
                    for k, v in pairs(data) do row[k] = v end
                end
            else
                data.company, data.identifier = c.id, p.identifier
                data.hired_at, data.last_seen = Phone.Now(), Phone.Now()
                data.id = DB.Insert('phone_company_employees', data)
                roster[src][c.id] = data
            end
            if Phone.duty[src][c.id] == nil then
                local duty = S.DutyOnJoin ~= false or not canDuty()
                if m.onDuty ~= nil then duty = m.onDuty == true end
                Phone.duty[src][c.id] = duty
                changed = true
            end
            if Phone.companyCalls[src][c.id] == nil then Phone.companyCalls[src][c.id] = not S.DefaultCallsDisabled end
        else
            -- lost the job / ACE: rows created by hiring in the phone stay until fired
            if row and row.via ~= 'phone' then
                DB.Delete('phone_company_employees', { id = row.id })
                roster[src][c.id] = nil
            end
            if Phone.duty[src][c.id] ~= nil then changed = true end
            Phone.duty[src][c.id] = nil
            Phone.companyCalls[src][c.id] = nil
        end
    end
    if push then Phone.Push(src, 'services:companies', Phone.CompaniesFor(src)) end
    if changed then broadcastStatus() end
end

-- -------------------------------------------------------------- helpers
local function employeesOnDuty(companyId, forCalls)
    local list = {}
    for src in pairs(Phone.players) do
        if members[src] and members[src][companyId] and Phone.duty[src] and Phone.duty[src][companyId]
            and (not forCalls or (Phone.companyCalls[src] or {})[companyId] ~= false) then
            list[#list + 1] = src
        end
    end
    return list
end
Phone.EmployeesOnDuty = employeesOnDuty

function Phone.CompanyAllowsAnonymous(c)
    if c.anonymous ~= nil then return c.anonymous == true end
    return S.AllowAnonymous == true
end

local function canSeeEmployees(src, c)
    local m = Phone.Member(src, c.id)
    if m and m.boss then return true end
    if c.staff == false then return false end
    local mode = S.SeeEmployees or 'everyone'
    if mode == 'everyone' then return true end
    if mode == 'employees' then return m ~= nil end
    return false
end

local function manageFlags(m)
    if not m or not m.boss or M.Enabled == false then return nil end
    return {
        hire = M.Hire ~= false, fire = M.Fire ~= false, promote = M.Promote ~= false,
        deposit = M.Deposit ~= false, withdraw = M.Withdraw ~= false,
    }
end

function Phone.CompaniesFor(src)
    local out = {}
    for _, c in ipairs(Config.Companies) do
        local m = Phone.Member(src, c.id)
        local onDuty, online = 0, 0
        for s in pairs(Phone.players) do
            if members[s] and members[s][c.id] then
                online = online + 1
                if Phone.duty[s] and Phone.duty[s][c.id] then onDuty = onDuty + 1 end
            end
        end
        local entry = {
            id = c.id, name = c.name, description = c.description, number = c.number,
            color = c.color, icon = c.icon, canCall = c.canCall, canMessage = c.canMessage,
            address = c.address, category = c.category, presets = c.presets, staff = c.staff,
            requests = S.Requests ~= false,
            location = c.location and { x = c.location.x, y = c.location.y, z = c.location.z },
            anonymous = c.canCall and Phone.CompanyAllowsAnonymous(c) or false,
            messageOffline = S.MessageOffline ~= false,
            online = onDuty, onlineEmployees = online,
            employees = DB.Count('phone_company_employees', { company = c.id }),
            seeEmployees = canSeeEmployees(src, c),
            employee = m ~= nil, duty = m ~= nil and (Phone.duty[src] or {})[c.id] == true or false,
        }
        if m then
            entry.grade, entry.gradeLabel, entry.boss = m.grade, m.label, m.boss == true
            entry.calls = (Phone.companyCalls[src] or {})[c.id] ~= false
            entry.canDuty = canDuty()
            entry.canDelete = S.DeleteConversations ~= false
            entry.manage = manageFlags(m)
            local unread = 0
            for _, t in ipairs(DB.Find('phone_company_threads', { company = c.id, unread_company = DB.GT(0) })) do unread = unread + t.unread_company end
            entry.unread = unread
        end
        out[#out + 1] = entry
    end
    return out
end

local function onlineByIdentifier()
    local map = {}
    for s, p in pairs(Phone.players) do if p.identifier then map[p.identifier] = s end end
    return map
end

local STATUS_ORDER = { duty = 0, online = 1, offline = 2 }

local function employeeList(c, viewer, manage)
    local grades = Phone.CompanyGrades(c)
    local online = onlineByIdentifier()
    local coworker = Phone.IsEmployee(viewer, c.id)
    local out = {}
    for _, r in ipairs(DB.Find('phone_company_employees', { company = c.id })) do
        local s = online[r.identifier]
        if s and not Phone.IsEmployee(s, c.id) then s = nil end
        local status = s and ((Phone.duty[s] or {})[c.id] and 'duty' or 'online') or 'offline'
        if status ~= 'offline' or S.ShowOffline ~= false or manage then
            local g = findGrade(grades, r.grade)
            out[#out + 1] = {
                id = r.id,
                name = (r.name and r.name ~= '') and r.name or XPhone.FormatNumber(r.number),
                number = (S.ShowNumbers ~= false or coworker) and r.number or nil,
                grade = r.grade, gradeLabel = g and g.label or r.grade_label or '',
                boss = r.boss == true, via = r.via,
                status = status, lastSeen = s and Phone.Now() or r.last_seen,
                me = s == viewer, hiredAt = r.hired_at,
            }
        end
    end
    table.sort(out, function(a, b)
        if a.status ~= b.status then return STATUS_ORDER[a.status] < STATUS_ORDER[b.status] end
        if a.grade ~= b.grade then return a.grade > b.grade end
        return a.name:lower() < b.name:lower()
    end)
    return out
end

-- --------------------------------------------------------- employee list
Phone.Callback('services:employees', function(src, data)
    local c = Phone.GetCompany(data.company)
    if not c then return { error = 'not_found' } end
    if not canSeeEmployees(src, c) then return { error = 'forbidden' } end
    local m = Phone.Member(src, c.id)
    local manage = manageFlags(m)
    local res = { employees = employeeList(c, src, manage ~= nil), manage = manage }
    if manage then
        res.grades = Phone.CompanyGrades(c)
        res.myGrade = m.grade
        res.unlimited = m.aceBoss == true
        res.framework = (c.job and Bridge.Framework()) and true or false
    end
    return res
end)

-- ---------------------------------------------------------------- duty
Phone.Callback('services:duty', function(src, data)
    local c = Phone.GetCompany(data.company)
    if not c or not Phone.IsEmployee(src, c.id) then return false end
    if not canDuty() then return { error = 'disabled' } end
    Phone.duty[src] = Phone.duty[src] or {}
    Phone.duty[src][c.id] = data.value == true
    local m = Phone.Member(src, c.id)
    if m.via == 'job' then Bridge.SetDuty(src, data.value == true) end
    broadcastStatus()
    return Phone.CompaniesFor(src)
end)

Phone.Callback('services:calls', function(src, data)
    local c = Phone.GetCompany(data.company)
    if not c or not Phone.IsEmployee(src, c.id) then return false end
    Phone.companyCalls[src] = Phone.companyCalls[src] or {}
    Phone.companyCalls[src][c.id] = data.value == true
    return Phone.CompaniesFor(src)
end)

-- ------------------------------------------------------------ management
local function bossOf(src, companyId, action)
    if M.Enabled == false or M[action] == false then return nil, 'disabled' end
    local c = Phone.GetCompany(companyId)
    local m = c and Phone.Member(src, c.id)
    if not m or not m.boss then return nil, 'forbidden' end
    return c, m
end

local function employeesResult(src, c)
    local m = Phone.Member(src, c.id)
    return { employees = employeeList(c, src, true), manage = manageFlags(m), grades = Phone.CompanyGrades(c), myGrade = m and m.grade, unlimited = m and m.aceBoss == true }
end

local function targetOf(c, id)
    local row = DB.FindOne('phone_company_employees', { id = tonumber(id), company = c.id })
    if not row then return nil end
    return row, onlineByIdentifier()[row.identifier]
end

-- a boss may only manage employees below them (ACE bosses: everybody)
local function outranks(m, grade)
    return m.aceBoss or (grade or 0) < (m.grade or 0)
end

Phone.Callback('services:hire', function(src, data, p)
    local c, m = bossOf(src, data.company, 'Hire')
    if not c then return { error = m } end
    local number = XPhone.CleanNumber(data.number)
    local target = number and number ~= '' and DB.FindOne('phone_phones', { number = number })
    if not target then return { error = 'invalid_number' } end
    if target.identifier == p.identifier then return { error = 'self' } end
    if DB.FindOne('phone_company_employees', { company = c.id, identifier = target.identifier }) then return { error = 'already_employee' } end

    local grades = Phone.CompanyGrades(c)
    local first = grades[1]
    local tsrc = Phone.numbers[number]
    if c.job and Bridge.Framework() then
        -- framework: the job is the source of truth, the employee table follows it
        if not tsrc then return { error = 'offline' } end
        if not Bridge.SetJob(tsrc, c.job, first.grade) then return { error = 'server_error' } end
    else
        DB.Insert('phone_company_employees', {
            company = c.id, identifier = target.identifier, number = number, name = target.name,
            grade = first.grade, grade_label = first.label, boss = first.boss == true, via = 'phone',
            hired_at = Phone.Now(), last_seen = target.last_seen or 0,
        })
    end
    if tsrc then Phone.RefreshMembership(tsrc, true) end
    Phone.Notify(number, { app = 'services', title = c.name, content = L('company_hired', c.name) })
    return employeesResult(src, c)
end)

Phone.Callback('services:fire', function(src, data, p)
    local c, m = bossOf(src, data.company, 'Fire')
    if not c then return { error = m } end
    local row, tsrc = targetOf(c, data.id)
    if not row then return { error = 'not_found' } end
    if row.identifier == p.identifier then return { error = 'self' } end
    if not outranks(m, row.grade) then return { error = 'forbidden' } end
    if row.via == 'ace' then return { error = 'ace_managed' } end
    if row.via == 'job' then
        if not tsrc then return { error = 'offline' } end
        Bridge.SetJob(tsrc, 'unemployed', 0)
    end
    DB.Delete('phone_company_employees', { id = row.id })
    if tsrc then Phone.RefreshMembership(tsrc, true) broadcastStatus() end
    Phone.Notify(row.number, { app = 'services', title = c.name, content = L('company_fired', c.name) })
    return employeesResult(src, c)
end)

Phone.Callback('services:grade', function(src, data, p)
    local c, m = bossOf(src, data.company, 'Promote')
    if not c then return { error = m } end
    local row, tsrc = targetOf(c, data.id)
    if not row then return { error = 'not_found' } end
    if row.identifier == p.identifier then return { error = 'self' } end
    local g = findGrade(Phone.CompanyGrades(c), tonumber(data.grade))
    if not g then return { error = 'invalid' } end
    if not outranks(m, row.grade) or not (m.aceBoss or g.grade <= m.grade) then return { error = 'forbidden' } end
    if g.grade == row.grade then return employeesResult(src, c) end
    if row.via == 'job' then
        if not tsrc then return { error = 'offline' } end
        if not Bridge.SetJob(tsrc, c.job, g.grade) then return { error = 'server_error' } end
    else
        DB.Update('phone_company_employees', { id = row.id }, { grade = g.grade, grade_label = g.label, boss = g.boss == true })
    end
    if tsrc then Phone.RefreshMembership(tsrc, true) end
    Phone.Notify(row.number, {
        app = 'services', title = c.name,
        content = L(g.grade > row.grade and 'company_promoted' or 'company_demoted', g.label),
    })
    return employeesResult(src, c)
end)

-- --------------------------------------------------------- company account
local function accountOf(c)
    return {
        balance = Bridge.GetCompanyBalance(c.id),
        transactions = DB.Find('phone_transactions', { number = 'co:' .. c.id }, { order = { 'created_at', 'desc' }, limit = 30 }),
    }
end

Phone.Callback('services:account', function(src, data)
    local c = Phone.GetCompany(data.company)
    local flags = c and manageFlags(Phone.Member(src, c.id))
    if not flags or not (flags.deposit or flags.withdraw) then return { error = 'forbidden' } end
    return accountOf(c)
end)

local function moveMoney(src, data, p, deposit)
    local c, m = bossOf(src, data.company, deposit and 'Deposit' or 'Withdraw')
    if not c then return { error = m } end
    local amount = math.floor(tonumber(data.amount) or 0)
    if amount <= 0 then return { error = 'invalid_amount' } end
    if amount > Config.Wallet.MaxTransfer then return { error = 'limit' } end
    if deposit then
        if not Bridge.RemoveMoney(p.number, src, amount, 'company_deposit') then return { error = 'no_money' } end
        Bridge.AddCompanyMoney(c.id, amount)
        Phone.AddTransaction(p.number, -amount, L('company_deposit', c.name), c.name)
        Phone.AddTransaction('co:' .. c.id, amount, L('deposit'), p.name)
    else
        if not Bridge.RemoveCompanyMoney(c.id, amount) then return { error = 'no_money' } end
        Bridge.AddMoney(p.number, src, amount, 'company_withdraw')
        Phone.AddTransaction(p.number, amount, L('company_withdraw', c.name), c.name)
        Phone.AddTransaction('co:' .. c.id, -amount, L('withdrawal'), p.name)
    end
    Phone.Push(src, 'wallet:update', { balance = Bridge.GetBalance(p.number, src) })
    return accountOf(c)
end

Phone.Callback('services:deposit', function(src, data, p) return moveMoney(src, data, p, true) end)
Phone.Callback('services:withdraw', function(src, data, p) return moveMoney(src, data, p, false) end)

-- -------------------------------------------------------------- messages
local function threadShape(t, viewerIsCompany)
    local c = Phone.GetCompany(t.company)
    return {
        id = t.id, company = t.company, companyName = c and c.name, color = c and c.color, icon = c and c.icon,
        number = viewerIsCompany and t.number or nil,
        lastMessage = t.last_message, lastAt = t.last_at,
        unread = viewerIsCompany and t.unread_company or t.unread_customer,
    }
end

local function canSeeThread(src, p, t)
    if t.number == p.number then return 'customer' end
    if Phone.IsEmployee(src, t.company) then return 'company' end
end

Phone.Callback('services:threads', function(src, data, p)
    local list = {}
    if data.company then
        if not Phone.IsEmployee(src, data.company) then return {} end
        for _, t in ipairs(DB.Find('phone_company_threads', { company = data.company }, { order = { 'last_at', 'desc' }, limit = 100 })) do
            local s = threadShape(t, true)
            s.name = Phone.DisplayName(p.number, t.number)
            list[#list + 1] = s
        end
    else
        for _, t in ipairs(DB.Find('phone_company_threads', { number = p.number }, { order = { 'last_at', 'desc' } })) do
            list[#list + 1] = threadShape(t, false)
        end
    end
    return list
end)

Phone.Callback('services:messages', function(src, data, p)
    local t
    if data.threadId then
        t = DB.FindOne('phone_company_threads', { id = data.threadId })
    elseif data.company then
        t = DB.FindOne('phone_company_threads', { company = data.company, number = p.number })
        if not t then return { thread = false, messages = {} } end
    end
    if not t then return { error = 'not_found' } end
    local role = canSeeThread(src, p, t)
    if not role then return { error = 'forbidden' } end
    if role == 'company' then
        DB.Update('phone_company_threads', { id = t.id }, { unread_company = 0 })
    else
        DB.Update('phone_company_threads', { id = t.id }, { unread_customer = 0 })
    end
    local rows = DB.Find('phone_chat_messages', { channel = 'company:' .. t.id }, { order = { 'id', 'desc' }, limit = 100 })
    local out = {}
    for i = #rows, 1, -1 do
        local r = rows[i]
        local fromCompany = r.sender ~= t.number
        out[#out + 1] = {
            id = r.id, content = r.content, attachments = r.attachments, createdAt = r.created_at,
            mine = (role == 'company') == fromCompany, senderName = fromCompany and r.sender_name or nil,
        }
    end
    local s = threadShape(t, role == 'company')
    s.role = role
    return { thread = s, messages = out }
end)

Phone.Callback('services:send', function(src, data, p)
    if p.settings.airplane then return { error = 'airplane' } end
    local content = XPhone.Limit(data.content or '', 1000) or ''
    local attachments
    if type(data.location) == 'table' and tonumber(data.location.x) then
        attachments = { { type = 'location', x = tonumber(data.location.x), y = tonumber(data.location.y), z = tonumber(data.location.z) or 0.0 } }
    end
    if content == '' and not attachments then return { error = 'empty' } end

    local t, role
    if data.threadId then
        t = DB.FindOne('phone_company_threads', { id = data.threadId })
        if not t then return { error = 'not_found' } end
        role = canSeeThread(src, p, t)
        if not role then return { error = 'forbidden' } end
    else
        local c = Phone.GetCompany(data.company)
        if not c or not c.canMessage then return { error = 'invalid' } end
        t = DB.FindOne('phone_company_threads', { company = c.id, number = p.number })
        role = 'customer'
        if not t then
            if S.MessageOffline == false and #employeesOnDuty(c.id) == 0 then return { error = 'company_closed' } end
            local id = DB.Insert('phone_company_threads', { company = c.id, number = p.number, last_at = Phone.Now() })
            t = DB.FindOne('phone_company_threads', { id = id })
        end
    end
    if role == 'customer' and S.MessageOffline == false and #employeesOnDuty(t.company) == 0 then
        return { error = 'company_closed' }
    end

    local now = Phone.Now()
    local c = Phone.GetCompany(t.company)
    local id = DB.Insert('phone_chat_messages', {
        channel = 'company:' .. t.id,
        sender = role == 'customer' and p.number or ('emp:' .. p.number),
        sender_name = role == 'company' and p.name or nil,
        content = content, attachments = attachments,
    })
    local text = content ~= '' and content:sub(1, 120) or L('att_location')
    DB.Update('phone_company_threads', { id = t.id }, {
        last_message = text, last_at = now,
        unread_company = role == 'customer' and DB.INC(1) or 0,
        unread_customer = role == 'company' and DB.INC(1) or 0,
    })

    local msg = { id = id, content = content, attachments = attachments, createdAt = now }
    if role == 'customer' then
        for _, e in ipairs(employeesOnDuty(t.company)) do
            if e ~= src then
                local ep = Phone.players[e]
                Phone.Push(e, 'services:message', { threadId = t.id, company = t.company, message = msg, fromCompany = false })
                Phone.Notify(ep.number, { app = 'services', title = (c and c.name or '') .. ' · ' .. Phone.DisplayName(ep.number, p.number), content = text, data = { thread = t.id, company = t.company }, persist = false })
            end
        end
    else
        msg.senderName = p.name
        Phone.PushNumber(t.number, 'services:message', { threadId = t.id, company = t.company, message = msg, fromCompany = true })
        Phone.Notify(t.number, { app = 'services', title = c and c.name or L('services'), content = text, data = { thread = t.id, company = t.company } })
        -- keep the other employees in sync
        for _, e in ipairs(employeesOnDuty(t.company)) do
            if e ~= src then Phone.Push(e, 'services:message', { threadId = t.id, company = t.company, message = msg, fromCompany = true, silent = true }) end
        end
    end
    msg.mine = true
    return { message = msg, threadId = t.id }
end)

Phone.Callback('services:deleteThread', function(src, data, p)
    if S.DeleteConversations == false then return false end
    local t = DB.FindOne('phone_company_threads', { id = data.id })
    if not t or not Phone.IsEmployee(src, t.company) then return false end
    DB.Delete('phone_chat_messages', { channel = 'company:' .. t.id })
    DB.Delete('phone_company_threads', { id = t.id })
    return true
end)

-- -------------------------------------------------------------- requests
-- short-lived requests (kept in memory): message + location of the customer,
-- employees on duty accept / decline them, the accepted one gets a waypoint
local Requests, Cooldowns, nextRequestId = {}, {}, 0

local function requestShape(r, forEmployee, viewer)
    local c = Phone.GetCompany(r.company)
    local hide = forEmployee and r.anonymous
    return {
        id = r.id, company = r.company,
        companyName = c and c.name, color = c and c.color, icon = c and c.icon,
        message = r.message, createdAt = r.created, status = r.status, anonymous = r.anonymous,
        name = hide and L('anonymous_caller') or r.name,
        number = (not hide) and r.number or nil,
        coords = forEmployee and r.coords or nil,
        acceptedBy = r.acceptedByName,
        mine = viewer ~= nil and r.acceptedBy == viewer or nil,
    }
end

local function requestTargets(c)
    if S.RequireDuty ~= false then return employeesOnDuty(c.id) end
    local list = {}
    for src in pairs(Phone.players) do
        if members[src] and members[src][c.id] then list[#list + 1] = src end
    end
    return list
end

local function canHandle(src, companyId)
    if not Phone.IsEmployee(src, companyId) then return false end
    return S.RequireDuty == false or (Phone.duty[src] or {})[companyId] == true
end

local function pushRequestUpdate(r)
    Phone.PushNumber(r.number, 'services:requestUpdate', requestShape(r, false))
end

Phone.Callback('services:request', function(src, data, p)
    if S.Requests == false then return { error = 'disabled' } end
    if p.settings.airplane then return { error = 'airplane' } end
    local c = Phone.GetCompany(data.company)
    if not c then return { error = 'not_found' } end
    local message = XPhone.Trim(XPhone.Limit(tostring(data.message or ''), 200) or '')
    if message == '' then return { error = 'empty' } end
    local anonymous = data.anonymous == true and Phone.CompanyAllowsAnonymous(c)

    local now = Phone.Now()
    local cdKey = p.number .. ':' .. c.id
    if Cooldowns[cdKey] and Cooldowns[cdKey] > now then
        return { error = 'cooldown', wait = Cooldowns[cdKey] - now }
    end
    local staff = {}
    for _, e in ipairs(requestTargets(c)) do if e ~= src then staff[#staff + 1] = e end end
    if #staff == 0 then return { error = 'no_employees', company = c.name } end

    local coords = GetEntityCoords(GetPlayerPed(src))
    nextRequestId = nextRequestId + 1
    local r = {
        id = nextRequestId, company = c.id, number = p.number, src = src, name = p.name,
        message = message, anonymous = anonymous, created = now, status = 'open', declined = {},
        coords = { x = coords.x + 0.0, y = coords.y + 0.0, z = coords.z + 0.0 },
    }
    Requests[r.id] = r
    Cooldowns[cdKey] = now + (tonumber(S.Cooldown) or 30)

    local pub = requestShape(r, true)
    for _, e in ipairs(staff) do
        local ep = Phone.players[e]
        Phone.Push(e, 'services:request', pub)
        Phone.Notify(ep.number, {
            app = 'services', title = c.name .. ' · ' .. L('company_request'),
            content = ('%s: %s'):format(pub.name, message), data = { request = r.id, company = c.id }, persist = false,
        })
    end
    return requestShape(r, false)
end)

-- my requests (customer) + inbox of every company I handle (employee)
Phone.Callback('services:requests', function(src, data, p)
    local mine, inbox = {}, {}
    for _, r in pairs(Requests) do
        if r.number == p.number and r.status ~= 'closed' then mine[#mine + 1] = requestShape(r, false) end
        if r.number ~= p.number and canHandle(src, r.company) and not r.declined[p.number]
            and (r.status == 'open' or r.acceptedBy == p.number) then
            inbox[#inbox + 1] = requestShape(r, true, p.number)
        end
    end
    table.sort(mine, function(a, b) return a.id > b.id end)
    table.sort(inbox, function(a, b) return a.id > b.id end)
    return { mine = mine, inbox = inbox }
end)

Phone.Callback('services:respond', function(src, data, p)
    local r = Requests[tonumber(data.id) or 0]
    if not r or r.status == 'closed' then return { error = 'not_found' } end
    if not canHandle(src, r.company) then return { error = 'forbidden' } end
    local c = Phone.GetCompany(r.company)
    if data.accept then
        if r.status ~= 'open' then return { error = 'already_taken' } end
        r.status, r.acceptedBy, r.acceptedByName = 'accepted', p.number, p.name
        Phone.Notify(r.number, { app = 'services', title = c and c.name or L('services'), content = L('company_request_accepted', p.name) })
        pushRequestUpdate(r)
        -- the other employees drop it from their inbox
        for _, e in ipairs(requestTargets(c)) do
            if e ~= src then Phone.Push(e, 'services:requestUpdate', requestShape(r, true)) end
        end
        return { coords = r.coords, request = requestShape(r, true, p.number) }
    end
    r.declined[p.number] = true
    if r.acceptedBy == p.number then
        r.status, r.acceptedBy, r.acceptedByName = 'open', nil, nil
        pushRequestUpdate(r)
        for _, e in ipairs(requestTargets(c)) do
            if e ~= src then Phone.Push(e, 'services:request', requestShape(r, true)) end
        end
    end
    return true
end)

Phone.Callback('services:closeRequest', function(src, data, p)
    local r = Requests[tonumber(data.id) or 0]
    if not r then return { error = 'not_found' } end
    if r.number ~= p.number and r.acceptedBy ~= p.number then return { error = 'forbidden' } end
    r.status = 'closed'
    Requests[r.id] = nil
    pushRequestUpdate(r)
    local c = Phone.GetCompany(r.company)
    if c then
        for _, e in ipairs(requestTargets(c)) do
            if e ~= src then Phone.Push(e, 'services:requestUpdate', requestShape(r, true)) end
        end
    end
    return true
end)

CreateThread(function()
    while true do
        Wait(60000)
        local now = Phone.Now()
        local timeout = tonumber(S.RequestTimeout) or 900
        for id, r in pairs(Requests) do
            if now - r.created > timeout then
                Requests[id] = nil
                r.status = 'closed'
                pushRequestUpdate(r)
            end
        end
        for k, t in pairs(Cooldowns) do if t <= now then Cooldowns[k] = nil end end
    end
end)

-- ------------------------------------------------------- keeping in sync
Phone.OnDrop(function(src, p)
    if p and roster[src] then
        for _, row in pairs(roster[src]) do
            DB.Update('phone_company_employees', { id = row.id }, { last_seen = Phone.Now() })
        end
    end
    roster[src], members[src] = nil, nil
    Phone.companyCalls[src] = nil
    broadcastStatus()
end)

-- framework job changes (hire / fire from another script, /setjob …)
local function onJobUpdate(src)
    src = tonumber(src)
    if src and Phone.players[src] then Phone.RefreshMembership(src, true) end
end
AddEventHandler('esx:setJob', function(src) onJobUpdate(src) end)
AddEventHandler('QBCore:Server:OnJobUpdate', function(src) onJobUpdate(src) end)
AddEventHandler('QBCore:Server:SetDuty', function(src, onDuty)
    src = tonumber(src)
    if not src or not Phone.players[src] or not members[src] then return end
    for id, m in pairs(members[src]) do
        if m.via == 'job' and (Phone.duty[src] or {})[id] ~= (onDuty == true) then
            Phone.duty[src][id] = onDuty == true
            Phone.Push(src, 'services:companies', Phone.CompaniesFor(src))
            broadcastStatus()
        end
    end
end)

-- ACE rights and jobs can change without an event: re-check every minute
CreateThread(function()
    while true do
        Wait(60000)
        for src in pairs(Phone.players) do
            local before = members[src] or {}
            local snapshot = {}
            for id, m in pairs(before) do snapshot[id] = m.grade .. ':' .. tostring(m.boss) end
            Phone.RefreshMembership(src, false)
            local now = members[src] or {}
            local diff = false
            for id, m in pairs(now) do if snapshot[id] ~= m.grade .. ':' .. tostring(m.boss) then diff = true end end
            for id in pairs(snapshot) do if not now[id] then diff = true end end
            if diff then Phone.Push(src, 'services:companies', Phone.CompaniesFor(src)) end
        end
    end
end)
