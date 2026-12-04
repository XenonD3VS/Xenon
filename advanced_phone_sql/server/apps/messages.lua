-- ============================================================================
--  Messages (1:1 + groups)
-- ============================================================================

local PAGE = 40

local function preview(content, attachments)
    if content and content ~= '' then return content:sub(1, 120) end
    local a = attachments and attachments[1]
    if not a then return '' end
    if a.type == 'image' then return L('att_photo') end
    if a.type == 'location' then return L('att_location') end
    if a.type == 'contact' then return L('att_contact') end
    if a.type == 'payment' then return '💸 Platba' end
    return L('att_file')
end

local function sanitizeAttachments(list)
    if type(list) ~= 'table' then return nil end
    local out = {}
    for i = 1, math.min(#list, 6) do
        local a = list[i]
        if type(a) == 'table' and type(a.type) == 'string' then
            if a.type == 'image' and type(a.url) == 'string' then
                out[#out + 1] = { type = 'image', url = a.url:sub(1, 2000) }
            elseif a.type == 'location' and tonumber(a.x) and tonumber(a.y) then
                out[#out + 1] = { type = 'location', x = tonumber(a.x), y = tonumber(a.y), z = tonumber(a.z) or 0.0, label = XPhone.Limit(a.label, 80) }
            elseif a.type == 'contact' and a.number then
                out[#out + 1] = { type = 'contact', name = XPhone.Limit(a.name, 64), number = XPhone.CleanNumber(a.number) }
            end
        end
    end
    return #out > 0 and out or nil
end

local function members(convId)
    return DB.Find('phone_conversation_members', { conversation_id = convId })
end

local function memberNumbers(convId)
    local list = {}
    for _, m in ipairs(members(convId)) do list[#list + 1] = m.number end
    return list
end

local function getMember(convId, number)
    return DB.FindOne('phone_conversation_members', { conversation_id = convId, number = number })
end

local function findDirect(a, b)
    local mine = DB.Find('phone_conversation_members', { number = a })
    if #mine == 0 then return nil end
    local ids = {}
    for i, m in ipairs(mine) do ids[i] = m.conversation_id end
    local theirs = DB.Find('phone_conversation_members', { number = b, conversation_id = DB.IN(ids) })
    for _, m in ipairs(theirs) do
        local conv = DB.FindOne('phone_conversations', { id = m.conversation_id })
        if conv and not conv.is_group then return conv end
    end
end

local function createConversation(numbers, isGroup, name, owner)
    local id = DB.Insert('phone_conversations', { is_group = isGroup, name = name, owner = owner, last_at = Phone.Now() })
    for _, n in ipairs(numbers) do
        DB.Insert('phone_conversation_members', { conversation_id = id, number = n, hidden = isGroup and false or (n ~= owner) })
    end
    return DB.FindOne('phone_conversations', { id = id })
end

local function summary(conv, me)
    local mem = members(conv.id)
    local numbers, my = {}, nil
    for _, m in ipairs(mem) do
        numbers[#numbers + 1] = m.number
        if m.number == me then my = m end
    end
    return {
        id = conv.id,
        isGroup = conv.is_group,
        name = conv.name,
        avatar = conv.avatar,
        owner = conv.owner,
        members = numbers,
        lastMessage = conv.last_message,
        lastSender = conv.last_sender,
        lastAt = conv.last_at,
        unread = my and my.unread or 0,
        muted = my and my.muted or false,
    }
end

-- inserts a message and fans it out to everybody in the conversation
local function postMessage(conv, sender, content, attachments, system)
    local now = Phone.Now()
    local msg = {
        conversation_id = conv.id,
        sender = sender,
        content = content,
        attachments = attachments,
        created_at = now,
    }
    msg.id = DB.Insert('phone_messages', msg)
    local text = preview(content, attachments)
    DB.Update('phone_conversations', { id = conv.id }, { last_message = text, last_sender = sender, last_at = now })
    conv.last_message, conv.last_sender, conv.last_at = text, sender, now

    for _, m in ipairs(members(conv.id)) do
        if m.number ~= sender then
            DB.Update('phone_conversation_members', { id = m.id }, { unread = DB.INC(1), hidden = false })
        elseif m.hidden then
            DB.Update('phone_conversation_members', { id = m.id }, { hidden = false })
        end
    end

    for _, m in ipairs(members(conv.id)) do
        local src = Phone.numbers[m.number]
        if src then
            Phone.Push(src, 'messages:new', { message = msg, conversation = summary(conv, m.number) })
        end
        if m.number ~= sender and not system and not m.muted then
            local title = Phone.DisplayName(m.number, sender)
            if conv.is_group then title = (conv.name or 'Skupina') .. ' · ' .. title end
            Phone.Notify(m.number, {
                app = 'messages', title = title, content = text, persist = true,
                data = { conversationId = conv.id },
            })
        end
    end
    return msg
end
Phone.PostMessage = postMessage

-- used by exports / other scripts
function Phone.SendMessage(from, to, content, attachments)
    local rawFrom = tostring(from or '')
    from, to = XPhone.CleanNumber(from), XPhone.CleanNumber(to)
    if from == '' then from = rawFrom:sub(1, 20) end -- named sender, e.g. "Banka"
    if not from or from == '' or not to or to == '' or from == to then return false end
    local conv = findDirect(from, to) or createConversation({ from, to }, false, nil, from)
    return postMessage(conv, from, content, attachments)
end

Phone.Callback('messages:list', function(src, data, p)
    local mine = DB.Find('phone_conversation_members', { number = p.number, hidden = false })
    if #mine == 0 then return {} end
    local ids = {}
    for i, m in ipairs(mine) do ids[i] = m.conversation_id end
    local convs = DB.Find('phone_conversations', { id = DB.IN(ids) }, { order = { 'last_at', 'desc' } })
    local list = {}
    for _, c in ipairs(convs) do list[#list + 1] = summary(c, p.number) end
    return list
end)

Phone.Callback('messages:open', function(src, data, p)
    local conv
    if data.conversationId then
        conv = DB.FindOne('phone_conversations', { id = data.conversationId })
    elseif data.number then
        local number = XPhone.CleanNumber(data.number)
        if not number or number == '' then return { error = 'invalid' } end
        conv = findDirect(p.number, number)
        if not conv then
            -- conversation is created lazily with the first message
            return { conversation = { id = false, isGroup = false, members = { p.number, number } }, messages = {} }
        end
    end
    if not conv then return { error = 'not_found' } end
    local me = getMember(conv.id, p.number)
    if not me then return { error = 'not_member' } end

    local where = { conversation_id = conv.id, created_at = DB.GT(me.cleared_at or 0) }
    if data.before then where.id = DB.LT(data.before) end
    local msgs = DB.Find('phone_messages', where, { order = { 'id', 'desc' }, limit = PAGE })
    local ordered = {}
    for i = #msgs, 1, -1 do ordered[#ordered + 1] = msgs[i] end

    if not data.before then
        local now = Phone.Now()
        DB.Update('phone_conversation_members', { id = me.id }, { unread = 0, last_read = now })
        for _, m in ipairs(members(conv.id)) do
            if m.number ~= p.number then
                Phone.PushNumber(m.number, 'messages:read', { conversationId = conv.id, number = p.number, at = now })
            end
        end
    end

    -- read state of the others (for "Přečteno")
    local reads = {}
    for _, m in ipairs(members(conv.id)) do
        if m.number ~= p.number then reads[m.number] = m.last_read end
    end

    local s = summary(conv, p.number)
    s.unread = 0
    return { conversation = s, messages = ordered, reads = reads, more = #msgs == PAGE }
end)

Phone.Callback('messages:read', function(src, data, p)
    local me = data.conversationId and getMember(data.conversationId, p.number)
    if not me then return false end
    local now = Phone.Now()
    DB.Update('phone_conversation_members', { id = me.id }, { unread = 0, last_read = now })
    for _, m in ipairs(members(data.conversationId)) do
        if m.number ~= p.number then
            Phone.PushNumber(m.number, 'messages:read', { conversationId = data.conversationId, number = p.number, at = now })
        end
    end
    return true
end)

Phone.Callback('messages:send', function(src, data, p)
    if p.settings.airplane then return { error = 'airplane' } end
    local content = XPhone.Limit(data.content or '', 2000) or ''
    local attachments = sanitizeAttachments(data.attachments)

    -- money inside a message
    if data.payment then
        local amount = math.floor(tonumber(data.payment) or 0)
        local to = XPhone.CleanNumber(data.number)
        if not to and data.conversationId then
            for _, n in ipairs(memberNumbers(data.conversationId)) do if n ~= p.number then to = n end end
        end
        local ok, err = Phone.Transfer(p, to, amount, content ~= '' and content or nil)
        if not ok then return { error = err } end
        attachments = { { type = 'payment', amount = amount } }
    end

    if content == '' and not attachments then return { error = 'empty' } end

    local conv
    if data.conversationId then
        conv = DB.FindOne('phone_conversations', { id = data.conversationId })
        if not conv or not getMember(conv.id, p.number) then return { error = 'not_member' } end
    else
        local number = XPhone.CleanNumber(data.number)
        if not number or number == '' or number == p.number then return { error = 'invalid' } end
        if Phone.IsCompanyNumber(number) then return { error = 'company' } end
        if not DB.FindOne('phone_phones', { number = number }) then return { error = 'invalid_number' } end
        conv = findDirect(p.number, number) or createConversation({ p.number, number }, false, nil, p.number)
    end

    -- blocked by the receiver (1:1 only): pretend it was delivered
    if not conv.is_group then
        for _, n in ipairs(memberNumbers(conv.id)) do
            if n ~= p.number then
                local tsrc = Phone.numbers[n]
                local settings = tsrc and Phone.players[tsrc].settings
                if not settings then
                    local row = DB.FindOne('phone_phones', { number = n })
                    settings = row and row.settings or {}
                end
                for _, b in ipairs(settings.blocked or {}) do
                    if b == p.number then
                        return { message = { id = -1, conversation_id = conv.id, sender = p.number, content = content, attachments = attachments, created_at = Phone.Now() }, conversationId = conv.id }
                    end
                end
            end
        end
    end

    local msg = postMessage(conv, p.number, content, attachments)
    return { message = msg, conversationId = conv.id }
end)

Phone.Callback('messages:createGroup', function(src, data, p)
    local name = XPhone.Limit(data.name, 48)
    if type(data.members) ~= 'table' or #data.members < 1 then return { error = 'invalid' } end
    local numbers, seen = { p.number }, { [p.number] = true }
    for _, n in ipairs(data.members) do
        n = XPhone.CleanNumber(n)
        if n and n ~= '' and not seen[n] and DB.FindOne('phone_phones', { number = n }) then
            seen[n] = true
            numbers[#numbers + 1] = n
        end
        if #numbers >= 32 then break end
    end
    if #numbers < 2 then return { error = 'invalid_number' } end
    local conv = createConversation(numbers, true, (name and name ~= '') and name or nil, p.number)
    postMessage(conv, p.number, L('group_created', p.name), { { type = 'system' } }, true)
    return summary(conv, p.number)
end)

Phone.Callback('messages:renameGroup', function(src, data, p)
    local conv = DB.FindOne('phone_conversations', { id = data.conversationId })
    if not conv or not conv.is_group or not getMember(conv.id, p.number) then return false end
    local name = XPhone.Limit(data.name, 48)
    DB.Update('phone_conversations', { id = conv.id }, { name = name, avatar = data.avatar and XPhone.Limit(data.avatar, 2000) or conv.avatar })
    conv.name = name
    postMessage(conv, p.number, L('group_renamed', p.name, name or ''), { { type = 'system' } }, true)
    return true
end)

Phone.Callback('messages:addMember', function(src, data, p)
    local conv = DB.FindOne('phone_conversations', { id = data.conversationId })
    if not conv or not conv.is_group or not getMember(conv.id, p.number) then return false end
    local n = XPhone.CleanNumber(data.number)
    if not n or getMember(conv.id, n) or not DB.FindOne('phone_phones', { number = n }) then return false end
    DB.Insert('phone_conversation_members', { conversation_id = conv.id, number = n, cleared_at = Phone.Now() - 1 })
    postMessage(conv, p.number, L('group_added', p.name, XPhone.FormatNumber(n)), { { type = 'system' } }, true)
    return true
end)

Phone.Callback('messages:removeMember', function(src, data, p)
    local conv = DB.FindOne('phone_conversations', { id = data.conversationId })
    if not conv or not conv.is_group or conv.owner ~= p.number then return false end
    local n = XPhone.CleanNumber(data.number)
    if n == p.number then return false end
    DB.Delete('phone_conversation_members', { conversation_id = conv.id, number = n })
    Phone.PushNumber(n, 'messages:removed', { conversationId = conv.id })
    postMessage(conv, p.number, L('group_removed', p.name, XPhone.FormatNumber(n)), { { type = 'system' } }, true)
    return true
end)

Phone.Callback('messages:leave', function(src, data, p)
    local conv = DB.FindOne('phone_conversations', { id = data.conversationId })
    if not conv or not conv.is_group then return false end
    DB.Delete('phone_conversation_members', { conversation_id = conv.id, number = p.number })
    if DB.Count('phone_conversation_members', { conversation_id = conv.id }) == 0 then
        DB.Delete('phone_messages', { conversation_id = conv.id })
        DB.Delete('phone_conversations', { id = conv.id })
    else
        postMessage(conv, p.number, L('group_left', p.name), { { type = 'system' } }, true)
    end
    return true
end)

Phone.Callback('messages:delete', function(src, data, p)
    local me = getMember(data.conversationId, p.number)
    if not me then return false end
    DB.Update('phone_conversation_members', { id = me.id }, { hidden = true, unread = 0, cleared_at = Phone.Now() })
    return true
end)

Phone.Callback('messages:deleteMessage', function(src, data, p)
    local msg = DB.FindOne('phone_messages', { id = data.id, sender = p.number })
    if not msg then return false end
    DB.Delete('phone_messages', { id = msg.id })
    for _, n in ipairs(memberNumbers(msg.conversation_id)) do
        Phone.PushNumber(n, 'messages:deleted', { conversationId = msg.conversation_id, id = msg.id })
    end
    return true
end)

Phone.Callback('messages:mute', function(src, data, p)
    local me = getMember(data.conversationId, p.number)
    if not me then return false end
    DB.Update('phone_conversation_members', { id = me.id }, { muted = data.value == true })
    return true
end)
