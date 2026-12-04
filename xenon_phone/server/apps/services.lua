-- ============================================================================
--  Services (companies) – messaging between citizens and companies
-- ============================================================================

local function employeesOnDuty(companyId)
    local list = {}
    for src in pairs(Phone.players) do
        if Phone.duty[src] and Phone.duty[src][companyId] then list[#list + 1] = src end
    end
    return list
end
Phone.EmployeesOnDuty = employeesOnDuty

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
    if Bridge.IsEmployee(src, t.company) then return 'company' end
end

Phone.Callback('services:duty', function(src, data, p)
    local c = Phone.GetCompany(data.company)
    if not c or not Bridge.IsEmployee(src, c.id) then return false end
    Phone.duty[src] = Phone.duty[src] or {}
    Phone.duty[src][c.id] = data.value == true
    return Phone.CompaniesFor(src)
end)

Phone.Callback('services:threads', function(src, data, p)
    local list = {}
    if data.company then
        if not Bridge.IsEmployee(src, data.company) then return {} end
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
        if not t then
            local id = DB.Insert('phone_company_threads', { company = c.id, number = p.number, last_at = Phone.Now() })
            t = DB.FindOne('phone_company_threads', { id = id })
        end
        role = 'customer'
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
    local t = DB.FindOne('phone_company_threads', { id = data.id })
    if not t or not Bridge.IsEmployee(src, t.company) then return false end
    DB.Delete('phone_chat_messages', { channel = 'company:' .. t.id })
    DB.Delete('phone_company_threads', { id = t.id })
    return true
end)
