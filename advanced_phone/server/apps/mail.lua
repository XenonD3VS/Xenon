-- ============================================================================
--  Mail
-- ============================================================================

local function cleanAttachments(list)
    if type(list) ~= 'table' then return nil end
    local out = {}
    for i = 1, math.min(#list, 5) do
        local a = list[i]
        if type(a) == 'table' and a.type == 'image' and Phone.ValidMediaUrl(a.url) then
            out[#out + 1] = { type = 'image', url = a.url }
        end
    end
    return #out > 0 and out or nil
end

-- data = { to (email or phone number), sender, senderName, subject, body, attachments, actions }
function Phone.SendMail(data)
    local to = data.to
    if not to then return false end
    if not tostring(to):find('@') then
        local row = DB.FindOne('phone_phones', { number = XPhone.CleanNumber(to) })
        to = row and row.email
    end
    if not to then return false end
    local recipient = DB.FindOne('phone_phones', { email = to })
    if not recipient then return false end
    local mail = {
        owner = to,
        box = 'inbox',
        sender = data.sender or ('noreply@' .. Config.Mail.Domain),
        sender_name = XPhone.Limit(data.senderName or data.sender or 'System', 64),
        recipient = to,
        subject = XPhone.Limit(data.subject or '', 160) or '',
        body = XPhone.Limit(data.body or data.message or '', 20000) or '',
        attachments = data.attachments,
        is_read = false,
    }
    mail.id = DB.Insert('phone_mails', mail)
    local src = Phone.numbers[recipient.number]
    if src then
        Phone.Push(src, 'mail:new', mail)
        Phone.Push(src, 'badge', { app = 'mail', delta = 1 })
    end
    Phone.Notify(recipient.number, { app = 'mail', title = mail.sender_name, content = mail.subject ~= '' and mail.subject or mail.body:sub(1, 80), data = { id = mail.id } })
    return mail.id
end

Phone.Callback('mail:create', function(src, data, p)
    if p.email then return { email = p.email } end
    local user = tostring(data.username or ''):lower():gsub('[^%w%.%-_]', '')
    if #user < 3 or #user > 24 then return { error = 'invalid' } end
    local email = user .. '@' .. Config.Mail.Domain
    if DB.FindOne('phone_phones', { email = email }) then return { error = 'taken' } end
    DB.Update('phone_phones', { id = p.id }, { email = email })
    p.email = email
    return { email = email }
end)

Phone.Callback('mail:list', function(src, data, p)
    if not p.email then return { error = 'no_account' } end
    local box = ({ inbox = true, sent = true, trash = true })[data.box] and data.box or 'inbox'
    return DB.Find('phone_mails', { owner = p.email, box = box }, { order = { 'created_at', 'desc' }, limit = 100 })
end)

Phone.Callback('mail:counts', function(src, data, p)
    if not p.email then return {} end
    return {
        inbox = DB.Count('phone_mails', { owner = p.email, box = 'inbox' }),
        unread = DB.Count('phone_mails', { owner = p.email, box = 'inbox', is_read = false }),
        sent = DB.Count('phone_mails', { owner = p.email, box = 'sent' }),
        trash = DB.Count('phone_mails', { owner = p.email, box = 'trash' }),
    }
end)

Phone.Callback('mail:read', function(src, data, p)
    if not p.email then return false end
    return DB.Update('phone_mails', { id = data.id, owner = p.email }, { is_read = true }) > 0
end)

Phone.Callback('mail:send', function(src, data, p)
    if not p.email then return { error = 'no_account' } end
    local to = tostring(data.to or ''):lower():gsub('%s', '')
    local recipient = DB.FindOne('phone_phones', { email = to })
    if not recipient then return { error = 'not_found' } end
    local subject = XPhone.Limit(data.subject or '', 160) or ''
    local body = XPhone.Limit(data.body or '', 20000) or ''
    if subject == '' and body == '' then return { error = 'empty' } end
    local attachments = cleanAttachments(data.attachments)
    DB.Insert('phone_mails', {
        owner = p.email, box = 'sent', sender = p.email, sender_name = p.name, recipient = to,
        subject = subject, body = body, attachments = attachments, is_read = true,
    })
    Phone.SendMail({ to = to, sender = p.email, senderName = p.name, subject = subject, body = body, attachments = attachments })
    return true
end)

Phone.Callback('mail:delete', function(src, data, p)
    if not p.email then return false end
    local mail = DB.FindOne('phone_mails', { id = data.id, owner = p.email })
    if not mail then return false end
    if mail.box == 'trash' then
        DB.Delete('phone_mails', { id = mail.id })
    else
        DB.Update('phone_mails', { id = mail.id }, { box = 'trash' })
    end
    return true
end)
