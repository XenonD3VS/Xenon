-- ============================================================================
--  Flame (dating)
-- ============================================================================

local function myProfile(p)
    return DB.FindOne('phone_flame_profiles', { owner = p.number })
end

local function publicProfile(pr)
    if not pr then return nil end
    return { id = pr.id, name = pr.name, age = pr.age, bio = pr.bio, photos = pr.photos or {}, interests = pr.interests or {}, gender = pr.gender }
end

local function profileOwnerSrc(profileId)
    local pr = DB.FindOne('phone_flame_profiles', { id = profileId })
    return pr and Phone.numbers[pr.owner], pr
end

Phone.Callback('flame:me', function(src, data, p)
    local pr = myProfile(p)
    if not pr then return { profile = false } end
    local out = publicProfile(pr)
    out.lookingFor = pr.looking_for
    out.active = pr.active
    return { profile = out }
end)

Phone.Callback('flame:save', function(src, data, p)
    local photos = {}
    if type(data.photos) == 'table' then
        for i = 1, math.min(#data.photos, 6) do
            if Phone.ValidMediaUrl(data.photos[i]) then photos[#photos + 1] = data.photos[i] end
        end
    end
    if #photos == 0 then return { error = 'photo_required' } end
    local interests = {}
    if type(data.interests) == 'table' then
        for i = 1, math.min(#data.interests, 8) do interests[#interests + 1] = XPhone.Limit(tostring(data.interests[i]), 24) end
    end
    local row = {
        name = XPhone.Limit(data.name, 32),
        age = XPhone.Clamp(math.floor(tonumber(data.age) or 18), 18, 99),
        bio = XPhone.Limit(data.bio or '', 500),
        photos = photos,
        interests = interests,
        gender = ({ m = true, f = true, x = true })[data.gender] and data.gender or 'x',
        looking_for = ({ m = true, f = true, all = true })[data.lookingFor] and data.lookingFor or 'all',
        active = data.active ~= false,
    }
    if not row.name or row.name == '' then return { error = 'invalid' } end
    local pr = myProfile(p)
    if pr then
        DB.Update('phone_flame_profiles', { id = pr.id }, row)
    else
        row.owner = p.number
        DB.Insert('phone_flame_profiles', row)
    end
    return { ok = true }
end)

Phone.Callback('flame:deck', function(src, data, p)
    local me = myProfile(p)
    if not me then return {} end
    local swiped = {}
    for _, s in ipairs(DB.Find('phone_flame_swipes', { swiper = me.id })) do swiped[s.swiped] = true end
    local where = { active = true, id = DB.NE(me.id) }
    if me.looking_for ~= 'all' then where.gender = me.looking_for end
    local list = {}
    for _, pr in ipairs(DB.Find('phone_flame_profiles', where, { order = { 'id', 'desc' }, limit = 300 })) do
        if not swiped[pr.id] and (pr.looking_for == 'all' or pr.looking_for == me.gender) then
            local pub = publicProfile(pr)
            -- did they like me already? (super likes are shown with a star)
            local s = DB.FindOne('phone_flame_swipes', { swiper = pr.id, swiped = me.id, liked = true })
            pub.superLikedYou = s and s.super or false
            list[#list + 1] = pub
        end
        if #list >= 25 then break end
    end
    -- shuffle a bit so everybody gets a fair chance
    for i = #list, 2, -1 do
        local j = math.random(i)
        list[i], list[j] = list[j], list[i]
    end
    return list
end)

Phone.Callback('flame:swipe', function(src, data, p)
    local me = myProfile(p)
    if not me or not data.id or data.id == me.id then return { error = 'invalid' } end
    local target = DB.FindOne('phone_flame_profiles', { id = data.id })
    if not target then return { error = 'not_found' } end
    if DB.FindOne('phone_flame_swipes', { swiper = me.id, swiped = target.id }) then return { match = false } end
    local liked = data.liked == true
    DB.Insert('phone_flame_swipes', { swiper = me.id, swiped = target.id, liked = liked, super = data.super == true })
    if not liked then return { match = false } end

    local back = DB.FindOne('phone_flame_swipes', { swiper = target.id, swiped = me.id, liked = true })
    if data.super and not back then
        Phone.Notify(target.owner, { app = 'flame', title = 'Flame', content = L('super_like'), persist = false })
    end
    if not back then return { match = false } end

    local id = DB.Insert('phone_flame_matches', { a = me.id, b = target.id, last_at = Phone.Now() })
    local tsrc = Phone.numbers[target.owner]
    if tsrc then Phone.Push(tsrc, 'flame:match', { id = id, profile = publicProfile(me) }) end
    Phone.Notify(target.owner, { app = 'flame', title = L('new_match'), content = L('match_text', me.name) })
    return { match = true, matchId = id, profile = publicProfile(target) }
end)

local function matchesFor(me)
    local list = {}
    local rows = DB.Find('phone_flame_matches', { a = me.id })
    for _, r in ipairs(DB.Find('phone_flame_matches', { b = me.id })) do rows[#rows + 1] = r end
    table.sort(rows, function(x, y) return (x.last_at or 0) > (y.last_at or 0) end)
    for _, r in ipairs(rows) do
        local other = DB.FindOne('phone_flame_profiles', { id = r.a == me.id and r.b or r.a })
        if other then
            list[#list + 1] = { id = r.id, profile = publicProfile(other), lastMessage = r.last_message, lastAt = r.last_at, createdAt = r.created_at }
        end
    end
    return list
end

local function getMatch(me, id)
    local m = DB.FindOne('phone_flame_matches', { id = id })
    if not m or (m.a ~= me.id and m.b ~= me.id) then return nil end
    return m
end

Phone.Callback('flame:matches', function(src, data, p)
    local me = myProfile(p)
    if not me then return {} end
    return matchesFor(me)
end)

Phone.Callback('flame:messages', function(src, data, p)
    local me = myProfile(p)
    local m = me and getMatch(me, data.id)
    if not m then return { error = 'not_found' } end
    local msgs = DB.Find('phone_chat_messages', { channel = 'flame:' .. m.id }, { order = { 'id', 'desc' }, limit = 80 })
    local out = {}
    for i = #msgs, 1, -1 do
        local x = msgs[i]
        out[#out + 1] = { id = x.id, content = x.content, attachments = x.attachments, createdAt = x.created_at, mine = x.sender == tostring(me.id) }
    end
    return out
end)

Phone.Callback('flame:send', function(src, data, p)
    local me = myProfile(p)
    local m = me and getMatch(me, data.id)
    if not m then return { error = 'not_found' } end
    local content = XPhone.Limit(data.content or '', 1000) or ''
    if content == '' then return { error = 'empty' } end
    local now = Phone.Now()
    local id = DB.Insert('phone_chat_messages', { channel = 'flame:' .. m.id, sender = tostring(me.id), sender_name = me.name, content = content })
    DB.Update('phone_flame_matches', { id = m.id }, { last_message = content:sub(1, 120), last_at = now })
    local otherId = m.a == me.id and m.b or m.a
    local tsrc, other = profileOwnerSrc(otherId)
    local msg = { id = id, content = content, createdAt = now }
    if tsrc then Phone.Push(tsrc, 'flame:message', { matchId = m.id, message = msg }) end
    if other then Phone.Notify(other.owner, { app = 'flame', title = me.name, content = content:sub(1, 90), data = { match = m.id }, persist = false }) end
    msg.mine = true
    return msg
end)

Phone.Callback('flame:unmatch', function(src, data, p)
    local me = myProfile(p)
    local m = me and getMatch(me, data.id)
    if not m then return false end
    DB.Delete('phone_chat_messages', { channel = 'flame:' .. m.id })
    DB.Delete('phone_flame_matches', { id = m.id })
    return true
end)

Phone.Callback('flame:reset', function(src, data, p)
    local me = myProfile(p)
    if not me then return false end
    DB.Delete('phone_flame_swipes', { swiper = me.id, liked = false })
    return true
end)
