-- ============================================================================
--  Shadow (anonymous dark chat)
-- ============================================================================

-- every phone gets a stable anonymous key, so the UI can tell own messages apart
local function keyOf(number) return Phone.Hash('shadow:' .. number):sub(1, 10) end

local function isMember(channelId, number)
    return DB.FindOne('phone_shadow_members', { channel_id = channelId, number = number }) ~= nil
end

Phone.Callback('shadow:me', function(src, data, p)
    return { name = p.settings.shadowName or false, key = keyOf(p.number) }
end)

Phone.Callback('shadow:setName', function(src, data, p)
    local name = tostring(data.name or ''):gsub('[^%w_%-%.]', '')
    if #name < 3 or #name > 20 then return { error = 'invalid' } end
    p.settings.shadowName = name
    Phone.SaveSettings(src)
    return { name = name }
end)

Phone.Callback('shadow:channels', function(src, data, p)
    local ids = {}
    for _, m in ipairs(DB.Find('phone_shadow_members', { number = p.number })) do ids[#ids + 1] = m.channel_id end
    local list = {}
    for _, c in ipairs(DB.Find('phone_shadow_channels', { id = DB.IN(ids) }, { order = { 'last_at', 'desc' } })) do
        list[#list + 1] = {
            id = c.id, name = c.name, lastMessage = c.last_message, lastAt = c.last_at, locked = c.password ~= nil and c.password ~= '',
            members = DB.Count('phone_shadow_members', { channel_id = c.id }), owner = c.owner == p.number,
        }
    end
    return list
end)

Phone.Callback('shadow:join', function(src, data, p)
    local name = tostring(data.name or ''):lower():gsub('[^%w_%-]', '')
    if #name < 2 or #name > 24 then return { error = 'invalid' } end
    local password = tostring(data.password or '')
    local ch = DB.FindOne('phone_shadow_channels', { name = name })
    if ch then
        if ch.password and ch.password ~= '' and ch.password ~= Phone.Hash(password) then return { error = 'wrong_password' } end
    else
        local id = DB.Insert('phone_shadow_channels', { name = name, password = password ~= '' and Phone.Hash(password) or nil, owner = p.number, last_at = Phone.Now() })
        ch = DB.FindOne('phone_shadow_channels', { id = id })
    end
    if not isMember(ch.id, p.number) then
        DB.Insert('phone_shadow_members', { channel_id = ch.id, number = p.number })
    end
    return { id = ch.id, name = ch.name }
end)

Phone.Callback('shadow:leave', function(src, data, p)
    DB.Delete('phone_shadow_members', { channel_id = data.id, number = p.number })
    if DB.Count('phone_shadow_members', { channel_id = data.id }) == 0 then
        DB.Delete('phone_chat_messages', { channel = 'shadow:' .. tostring(data.id) })
        DB.Delete('phone_shadow_channels', { id = data.id })
    end
    return true
end)

Phone.Callback('shadow:messages', function(src, data, p)
    if not isMember(data.id, p.number) then return { error = 'not_member' } end
    local rows = DB.Find('phone_chat_messages', { channel = 'shadow:' .. tostring(data.id) }, { order = { 'id', 'desc' }, limit = 100 })
    local out = {}
    for i = #rows, 1, -1 do
        local r = rows[i]
        out[#out + 1] = { id = r.id, name = r.sender_name, key = r.sender, content = r.content, attachments = r.attachments, createdAt = r.created_at }
    end
    return out
end)

Phone.Callback('shadow:send', function(src, data, p)
    if not p.settings.shadowName then return { error = 'no_name' } end
    if not isMember(data.id, p.number) then return { error = 'not_member' } end
    local content = XPhone.Limit(data.content or '', 1000) or ''
    local attachments
    if type(data.image) == 'string' and Phone.ValidMediaUrl(data.image) then attachments = { { type = 'image', url = data.image } } end
    if content == '' and not attachments then return { error = 'empty' } end
    local key = keyOf(p.number)
    local now = Phone.Now()
    local id = DB.Insert('phone_chat_messages', { channel = 'shadow:' .. tostring(data.id), sender = key, sender_name = p.settings.shadowName, content = content, attachments = attachments })
    DB.Update('phone_shadow_channels', { id = data.id }, { last_message = content ~= '' and content:sub(1, 120) or '📷', last_at = now })
    local ch = DB.FindOne('phone_shadow_channels', { id = data.id })
    local msg = { id = id, name = p.settings.shadowName, key = key, content = content, attachments = attachments, createdAt = now }
    for _, m in ipairs(DB.Find('phone_shadow_members', { channel_id = data.id })) do
        if m.number ~= p.number then
            local tsrc = Phone.numbers[m.number]
            if tsrc then
                Phone.Push(tsrc, 'shadow:message', { channelId = data.id, message = msg })
                Phone.Notify(m.number, { app = 'shadow', title = '#' .. (ch and ch.name or '?'), content = ('%s: %s'):format(msg.name, content ~= '' and content:sub(1, 70) or '📷'), persist = false, data = { channel = data.id } })
            end
        end
    end
    return msg
end)
