-- ============================================================================
--  Social apps: Chirp (microblog), Pixly (photos + stories), Vibe (short videos)
--  All three share the same tables, separated by the `app` column.
-- ============================================================================

local APPS = { chirp = 'Chirp', pixly = 'Pixly', vibe = 'Vibe' }
local PAGE = 20

local function validApp(app) return APPS[app] ~= nil end

local function isVerifiedName(app, username)
    for _, u in ipairs((Config.Social.Verified or {})[app] or {}) do
        if u:lower() == username:lower() then return true end
    end
    return false
end

local function publicAccount(a)
    if not a then return nil end
    return {
        id = a.id, username = a.username, displayName = a.display_name, avatar = a.avatar,
        banner = a.banner, bio = a.bio, verified = a.verified, private = a.private,
    }
end

local function currentAccount(p, app)
    local id = p.settings.accounts and p.settings.accounts[app]
    if not id then return nil end
    local acc = DB.FindOne('phone_social_accounts', { id = id, app = app })
    if not acc then
        p.settings.accounts[app] = nil
        Phone.SaveSettings(p.src)
    end
    return acc
end

local function setCurrent(p, app, id)
    p.settings.accounts = p.settings.accounts or {}
    p.settings.accounts[app] = id
    Phone.SaveSettings(p.src)
end

-- account id -> list of phone numbers currently logged into it (online only)
local function onlineSessionsOf(app, accountId)
    local list = {}
    for src, pl in pairs(Phone.players) do
        if pl.settings.accounts and pl.settings.accounts[app] == accountId then list[#list + 1] = src end
    end
    return list
end

local function notifyAccount(app, accountId, title, content, data, persist)
    for _, src in ipairs(onlineSessionsOf(app, accountId)) do
        local pl = Phone.players[src]
        Phone.Notify(pl.number, { app = app, title = title, content = content, data = data, persist = persist })
    end
end

local function activity(app, accountId, fromId, type, postId)
    if accountId == fromId then return end
    DB.Insert('phone_social_activity', { app = app, account_id = accountId, from_id = fromId, type = type, post_id = postId })
end

-- adds author / liked flags / repost source to a list of posts
local function enrich(app, posts, me)
    if #posts == 0 then return posts end
    local accIds, postIds, repostIds = {}, {}, {}
    for _, ps in ipairs(posts) do
        accIds[#accIds + 1] = ps.account_id
        postIds[#postIds + 1] = ps.id
        if ps.repost_of then repostIds[#repostIds + 1] = ps.repost_of end
    end
    local originals = {}
    if #repostIds > 0 then
        for _, o in ipairs(DB.Find('phone_social_posts', { id = DB.IN(repostIds) })) do
            originals[o.id] = o
            accIds[#accIds + 1] = o.account_id
            postIds[#postIds + 1] = o.id
        end
    end
    local accounts = {}
    for _, a in ipairs(DB.Find('phone_social_accounts', { id = DB.IN(accIds) })) do accounts[a.id] = publicAccount(a) end
    local liked, reposted = {}, {}
    if me then
        for _, l in ipairs(DB.Find('phone_social_likes', { account_id = me.id, post_id = DB.IN(postIds) })) do
            if l.kind == 'repost' then reposted[l.post_id] = true else liked[l.post_id] = true end
        end
    end
    local function shape(ps)
        return {
            id = ps.id, kind = ps.kind, content = ps.content, media = ps.media, replyTo = ps.reply_to,
            likes = ps.likes, reposts = ps.reposts, replies = ps.replies, views = ps.views,
            createdAt = ps.created_at, author = accounts[ps.account_id] or { id = 0, username = 'deleted', displayName = L('deleted_account') },
            liked = liked[ps.id] == true, reposted = reposted[ps.id] == true,
            mine = me and ps.account_id == me.id or false,
        }
    end
    local out = {}
    for _, ps in ipairs(posts) do
        local s = shape(ps)
        if ps.repost_of then
            local o = originals[ps.repost_of]
            if o then
                s.repost = shape(o)
            else
                s = nil
            end
        end
        if s then out[#out + 1] = s end
    end
    return out
end

local function followingIds(app, accountId)
    local ids = {}
    for _, f in ipairs(DB.Find('phone_social_follows', { app = app, follower = accountId })) do ids[#ids + 1] = f.followed end
    return ids
end

local function isFollowing(app, follower, followed)
    return DB.FindOne('phone_social_follows', { app = app, follower = follower, followed = followed }) ~= nil
end

local function stats(app, accountId)
    return {
        posts = DB.Count('phone_social_posts', { app = app, account_id = accountId, kind = 'post' }),
        followers = DB.Count('phone_social_follows', { app = app, followed = accountId }),
        following = DB.Count('phone_social_follows', { app = app, follower = accountId }),
    }
end

-- ------------------------------------------------------------- accounts
Phone.Callback('social:me', function(src, data, p)
    if not validApp(data.app) then return false end
    local acc = currentAccount(p, data.app)
    if not acc then
        -- list accounts owned by this phone for quick switch
        local owned = DB.Find('phone_social_accounts', { app = data.app, owner = p.number })
        local list = {}
        for _, a in ipairs(owned) do list[#list + 1] = publicAccount(a) end
        return { account = false, owned = list }
    end
    local out = publicAccount(acc)
    out.stats = stats(data.app, acc.id)
    out.unread = DB.Count('phone_social_activity', { app = data.app, account_id = acc.id, created_at = DB.GT(p.settings['seen_' .. data.app] or 0) })
    return { account = out }
end)

Phone.Callback('social:register', function(src, data, p)
    local app = data.app
    if not validApp(app) then return { error = 'invalid' } end
    local username = tostring(data.username or ''):lower()
    if not username:find('^[%w_%.]+$') or #username < 3 or #username > 20 then return { error = 'invalid_username' } end
    local password = tostring(data.password or '')
    if #password < 4 then return { error = 'short_password' } end
    if DB.FindOne('phone_social_accounts', { app = app, username = username }) then return { error = 'taken' } end
    if DB.Count('phone_social_accounts', { app = app, owner = p.number }) >= 5 then return { error = 'limit' } end
    local id = DB.Insert('phone_social_accounts', {
        app = app, owner = p.number, username = username,
        display_name = XPhone.Limit(data.displayName, 48) ~= '' and XPhone.Limit(data.displayName, 48) or username,
        password = Phone.Hash(password), avatar = data.avatar and Phone.ValidMediaUrl(data.avatar) and data.avatar or nil,
        verified = isVerifiedName(app, username),
    })
    if not id then return { error = 'taken' } end
    setCurrent(p, app, id)
    return { ok = true }
end)

Phone.Callback('social:login', function(src, data, p)
    if not validApp(data.app) then return { error = 'invalid' } end
    local acc = DB.FindOne('phone_social_accounts', { app = data.app, username = tostring(data.username or ''):lower() })
    if not acc or acc.password ~= Phone.Hash(tostring(data.password or '')) then return { error = 'wrong_login' } end
    setCurrent(p, data.app, acc.id)
    return { ok = true }
end)

Phone.Callback('social:logout', function(src, data, p)
    if not validApp(data.app) then return false end
    setCurrent(p, data.app, nil)
    return true
end)

Phone.Callback('social:editProfile', function(src, data, p)
    local acc = validApp(data.app) and currentAccount(p, data.app)
    if not acc then return { error = 'no_account' } end
    local changes = {}
    if data.displayName then changes.display_name = XPhone.Limit(data.displayName, 48) end
    if data.bio then changes.bio = XPhone.Limit(data.bio, 300) end
    if data.avatar ~= nil then changes.avatar = Phone.ValidMediaUrl(data.avatar) and data.avatar or DB.NULL end
    if data.banner ~= nil then changes.banner = Phone.ValidMediaUrl(data.banner) and data.banner or DB.NULL end
    if data.private ~= nil then changes.private = data.private == true end
    if data.password and #tostring(data.password) >= 4 then changes.password = Phone.Hash(tostring(data.password)) end
    DB.Update('phone_social_accounts', { id = acc.id }, changes)
    return publicAccount(DB.FindOne('phone_social_accounts', { id = acc.id }))
end)

Phone.Callback('social:deleteAccount', function(src, data, p)
    local acc = validApp(data.app) and currentAccount(p, data.app)
    if not acc or acc.password ~= Phone.Hash(tostring(data.password or '')) then return { error = 'wrong_login' } end
    DB.Delete('phone_social_posts', { account_id = acc.id })
    DB.Delete('phone_social_likes', { account_id = acc.id })
    DB.Delete('phone_social_follows', { follower = acc.id })
    DB.Delete('phone_social_follows', { followed = acc.id })
    DB.Delete('phone_social_activity', { account_id = acc.id })
    DB.Delete('phone_social_accounts', { id = acc.id })
    setCurrent(p, data.app, nil)
    return true
end)

-- ---------------------------------------------------------------- feeds
Phone.Callback('social:feed', function(src, data, p)
    local app = data.app
    if not validApp(app) then return {} end
    local me = currentAccount(p, app)
    local where = { app = app, kind = 'post' }
    if data.tab == 'following' and me then
        local ids = followingIds(app, me.id)
        ids[#ids + 1] = me.id
        where.account_id = DB.IN(ids)
    end
    if data.before then where.id = DB.LT(data.before) end
    if app == 'pixly' or app == 'vibe' then where.media = DB.NOTNULL end
    local posts = DB.Find('phone_social_posts', where, { order = { 'id', 'desc' }, limit = PAGE })
    -- views counter (cheap popularity metric)
    if #posts > 0 then
        local ids = {}
        for i, ps in ipairs(posts) do ids[i] = ps.id end
        DB.Update('phone_social_posts', { id = DB.IN(ids) }, { views = DB.INC(1) })
    end
    return enrich(app, posts, me)
end)

Phone.Callback('social:explore', function(src, data, p)
    local app = data.app
    if not validApp(app) then return {} end
    local me = currentAccount(p, app)
    local posts = DB.Find('phone_social_posts', { app = app, kind = 'post', media = DB.NOTNULL, created_at = DB.GT(Phone.Now() - 14 * 86400) }, { order = { 'likes', 'desc' }, limit = 60 })
    return enrich(app, posts, me)
end)

Phone.Callback('social:post', function(src, data, p)
    local app = data.app
    local me = validApp(app) and currentAccount(p, app)
    if not me then return { error = 'no_account' } end
    local max = app == 'chirp' and Config.Social.ChirpMaxLength or 2200
    local content = XPhone.Limit(data.content or '', max) or ''
    local media
    if type(data.media) == 'table' then
        media = {}
        for i = 1, math.min(#data.media, 4) do
            local m = data.media[i]
            if type(m) == 'table' and Phone.ValidMediaUrl(m.url) then
                media[#media + 1] = { type = m.type == 'video' and 'video' or 'image', url = m.url }
            end
        end
        if #media == 0 then media = nil end
    end
    if content == '' and not media then return { error = 'empty' } end
    if (app == 'pixly' or app == 'vibe') and not media and data.kind ~= 'reply' then return { error = 'media_required' } end

    local kind = data.kind == 'story' and 'story' or (data.replyTo and 'reply' or 'post')
    local parent
    if kind == 'reply' then
        parent = DB.FindOne('phone_social_posts', { id = data.replyTo, app = app })
        if not parent then return { error = 'not_found' } end
    end
    local id = DB.Insert('phone_social_posts', {
        app = app, kind = kind, account_id = me.id, content = content, media = media, reply_to = parent and parent.id or nil,
    })

    if parent then
        DB.Update('phone_social_posts', { id = parent.id }, { replies = DB.INC(1) })
        activity(app, parent.account_id, me.id, 'reply', parent.id)
        if parent.account_id ~= me.id then
            notifyAccount(app, parent.account_id, APPS[app], ('@%s: %s'):format(me.username, content:sub(1, 80)), { post = parent.id })
        end
    end

    -- @mentions
    for name in content:gmatch('@([%w_%.]+)') do
        local acc = DB.FindOne('phone_social_accounts', { app = app, username = name:lower() })
        if acc and acc.id ~= me.id then
            activity(app, acc.id, me.id, 'mention', id)
            notifyAccount(app, acc.id, APPS[app], L('mentioned_you', me.username), { post = id })
        end
    end

    if kind == 'post' and Config.Social.NotifyFollowers then
        for _, f in ipairs(DB.Find('phone_social_follows', { app = app, followed = me.id })) do
            notifyAccount(app, f.follower, me.display_name or me.username,
                content ~= '' and content:sub(1, 90) or (app == 'vibe' and L('new_video') or L('new_photo')),
                { post = id }, false)
        end
    end

    local post = DB.FindOne('phone_social_posts', { id = id })
    return enrich(app, { post }, me)[1]
end)

Phone.Callback('social:delete', function(src, data, p)
    local me = validApp(data.app) and currentAccount(p, data.app)
    if not me then return false end
    local post = DB.FindOne('phone_social_posts', { id = data.id, account_id = me.id })
    if not post then return false end
    if post.reply_to then DB.Update('phone_social_posts', { id = post.reply_to }, { replies = DB.INC(-1) }) end
    DB.Delete('phone_social_posts', { id = post.id })
    DB.Delete('phone_social_posts', { repost_of = post.id })
    DB.Delete('phone_social_likes', { post_id = post.id })
    DB.Delete('phone_social_activity', { post_id = post.id })
    return true
end)

Phone.Callback('social:like', function(src, data, p)
    local app = data.app
    local me = validApp(app) and currentAccount(p, app)
    if not me then return { error = 'no_account' } end
    local post = DB.FindOne('phone_social_posts', { id = data.id, app = app })
    if not post then return { error = 'not_found' } end
    local existing = DB.FindOne('phone_social_likes', { post_id = post.id, account_id = me.id, kind = 'like' })
    if existing then
        DB.Delete('phone_social_likes', { id = existing.id })
        DB.Update('phone_social_posts', { id = post.id }, { likes = DB.INC(-1) })
        return { liked = false, likes = math.max(0, post.likes - 1) }
    end
    DB.Insert('phone_social_likes', { app = app, post_id = post.id, account_id = me.id, kind = 'like' })
    DB.Update('phone_social_posts', { id = post.id }, { likes = DB.INC(1) })
    activity(app, post.account_id, me.id, 'like', post.id)
    if post.account_id ~= me.id then
        notifyAccount(app, post.account_id, APPS[app], L('liked_post', me.username), { post = post.id }, false)
    end
    return { liked = true, likes = post.likes + 1 }
end)

Phone.Callback('social:repost', function(src, data, p)
    local app = data.app
    local me = validApp(app) and currentAccount(p, app)
    if not me then return { error = 'no_account' } end
    local post = DB.FindOne('phone_social_posts', { id = data.id, app = app })
    if not post or post.repost_of then return { error = 'not_found' } end
    local existing = DB.FindOne('phone_social_likes', { post_id = post.id, account_id = me.id, kind = 'repost' })
    if existing then
        DB.Delete('phone_social_likes', { id = existing.id })
        DB.Delete('phone_social_posts', { repost_of = post.id, account_id = me.id })
        DB.Update('phone_social_posts', { id = post.id }, { reposts = DB.INC(-1) })
        return { reposted = false, reposts = math.max(0, post.reposts - 1) }
    end
    DB.Insert('phone_social_likes', { app = app, post_id = post.id, account_id = me.id, kind = 'repost' })
    DB.Insert('phone_social_posts', { app = app, kind = 'post', account_id = me.id, content = '', repost_of = post.id })
    DB.Update('phone_social_posts', { id = post.id }, { reposts = DB.INC(1) })
    activity(app, post.account_id, me.id, 'repost', post.id)
    return { reposted = true, reposts = post.reposts + 1 }
end)

Phone.Callback('social:thread', function(src, data, p)
    local app = data.app
    if not validApp(app) then return false end
    local me = currentAccount(p, app)
    local post = DB.FindOne('phone_social_posts', { id = data.id, app = app })
    if not post then return { error = 'not_found' } end
    local replies = DB.Find('phone_social_posts', { app = app, reply_to = post.id }, { order = { 'id', 'asc' }, limit = 100 })
    local parent = post.reply_to and DB.FindOne('phone_social_posts', { id = post.reply_to })
    return {
        post = enrich(app, { post }, me)[1],
        parent = parent and enrich(app, { parent }, me)[1] or nil,
        replies = enrich(app, replies, me),
    }
end)

-- -------------------------------------------------------------- profiles
Phone.Callback('social:profile', function(src, data, p)
    local app = data.app
    if not validApp(app) then return false end
    local me = currentAccount(p, app)
    local acc
    if data.id then acc = DB.FindOne('phone_social_accounts', { id = data.id, app = app })
    elseif data.username then acc = DB.FindOne('phone_social_accounts', { app = app, username = tostring(data.username):lower() }) end
    if not acc then return { error = 'not_found' } end
    local out = publicAccount(acc)
    out.stats = stats(app, acc.id)
    out.following = me and isFollowing(app, me.id, acc.id) or false
    out.followsYou = me and isFollowing(app, acc.id, me.id) or false
    out.isMe = me and me.id == acc.id or false
    local hidden = acc.private and not out.following and not out.isMe
    local where = { app = app, account_id = acc.id, kind = data.tab == 'replies' and 'reply' or 'post' }
    if data.tab == 'media' then where.media = DB.NOTNULL end
    out.posts = hidden and {} or enrich(app, DB.Find('phone_social_posts', where, { order = { 'id', 'desc' }, limit = 60 }), me)
    out.hidden = hidden
    return out
end)

Phone.Callback('social:follow', function(src, data, p)
    local app = data.app
    local me = validApp(app) and currentAccount(p, app)
    if not me or me.id == data.id then return { error = 'invalid' } end
    local target = DB.FindOne('phone_social_accounts', { id = data.id, app = app })
    if not target then return { error = 'not_found' } end
    local existing = DB.FindOne('phone_social_follows', { app = app, follower = me.id, followed = target.id })
    if existing then
        DB.Delete('phone_social_follows', { id = existing.id })
        return { following = false, followers = DB.Count('phone_social_follows', { app = app, followed = target.id }) }
    end
    DB.Insert('phone_social_follows', { app = app, follower = me.id, followed = target.id })
    activity(app, target.id, me.id, 'follow')
    notifyAccount(app, target.id, APPS[app], L('followed_you', me.username), { profile = me.id })
    return { following = true, followers = DB.Count('phone_social_follows', { app = app, followed = target.id }) }
end)

Phone.Callback('social:followList', function(src, data, p)
    local app = data.app
    if not validApp(app) then return {} end
    local rows = data.type == 'following'
        and DB.Find('phone_social_follows', { app = app, follower = data.id })
        or DB.Find('phone_social_follows', { app = app, followed = data.id })
    local ids = {}
    for _, r in ipairs(rows) do ids[#ids + 1] = data.type == 'following' and r.followed or r.follower end
    local list = {}
    for _, a in ipairs(DB.Find('phone_social_accounts', { id = DB.IN(ids) })) do list[#list + 1] = publicAccount(a) end
    return list
end)

Phone.Callback('social:search', function(src, data, p)
    local app = data.app
    if not validApp(app) then return {} end
    local query = XPhone.Limit(tostring(data.query or ''), 40) or ''
    if query == '' then return { accounts = {}, posts = {} } end
    local me = currentAccount(p, app)
    local accounts = {}
    local seen = {}
    for _, col in ipairs({ 'username', 'display_name' }) do
        for _, a in ipairs(DB.Find('phone_social_accounts', { app = app, [col] = DB.LIKE('%' .. query:gsub('^@', '') .. '%') }, { limit = 15 })) do
            if not seen[a.id] then seen[a.id] = true accounts[#accounts + 1] = publicAccount(a) end
        end
    end
    local posts = DB.Find('phone_social_posts', { app = app, kind = 'post', content = DB.LIKE('%' .. query .. '%') }, { order = { 'id', 'desc' }, limit = 30 })
    return { accounts = accounts, posts = enrich(app, posts, me) }
end)

Phone.Callback('social:trending', function(src, data, p)
    local app = data.app
    if not validApp(app) then return {} end
    local posts = DB.Find('phone_social_posts', { app = app, created_at = DB.GT(Phone.Now() - 7 * 86400) }, { order = { 'id', 'desc' }, limit = 400 })
    local counts = {}
    for _, ps in ipairs(posts) do
        for tag in (ps.content or ''):gmatch('#([%w_]+)') do
            tag = tag:lower()
            counts[tag] = (counts[tag] or 0) + 1
        end
    end
    local list = {}
    for tag, n in pairs(counts) do list[#list + 1] = { tag = tag, count = n } end
    table.sort(list, function(a, b) return a.count > b.count end)
    while #list > 10 do table.remove(list) end
    return list
end)

Phone.Callback('social:activity', function(src, data, p)
    local app = data.app
    local me = validApp(app) and currentAccount(p, app)
    if not me then return {} end
    local rows = DB.Find('phone_social_activity', { app = app, account_id = me.id }, { order = { 'id', 'desc' }, limit = 60 })
    local ids, postIds = {}, {}
    for _, r in ipairs(rows) do
        ids[#ids + 1] = r.from_id
        if r.post_id then postIds[#postIds + 1] = r.post_id end
    end
    local accounts, posts = {}, {}
    for _, a in ipairs(DB.Find('phone_social_accounts', { id = DB.IN(ids) })) do accounts[a.id] = publicAccount(a) end
    for _, ps in ipairs(DB.Find('phone_social_posts', { id = DB.IN(postIds) })) do posts[ps.id] = { id = ps.id, content = ps.content, media = ps.media } end
    local out = {}
    for _, r in ipairs(rows) do
        if accounts[r.from_id] then
            out[#out + 1] = { id = r.id, type = r.type, from = accounts[r.from_id], post = r.post_id and posts[r.post_id] or nil, createdAt = r.created_at }
        end
    end
    p.settings['seen_' .. app] = Phone.Now()
    Phone.SaveSettings(src)
    return out
end)

-- ---------------------------------------------------------------- stories
Phone.Callback('social:stories', function(src, data, p)
    local app = data.app or 'pixly'
    local me = currentAccount(p, app)
    local since = Phone.Now() - (Config.Social.StoryHours or 24) * 3600
    local where = { app = app, kind = 'story', created_at = DB.GT(since) }
    if me then
        local ids = followingIds(app, me.id)
        ids[#ids + 1] = me.id
        where.account_id = DB.IN(ids)
    end
    local stories = DB.Find('phone_social_posts', where, { order = { 'id', 'asc' }, limit = 200 })
    local grouped, order = {}, {}
    for _, s in ipairs(enrich(app, stories, me)) do
        local aid = s.author.id
        if not grouped[aid] then
            grouped[aid] = { author = s.author, items = {}, mine = s.mine }
            order[#order + 1] = aid
        end
        table.insert(grouped[aid].items, s)
    end
    local out = {}
    for _, aid in ipairs(order) do out[#out + 1] = grouped[aid] end
    table.sort(out, function(a, b) return (a.mine and 1 or 0) > (b.mine and 1 or 0) end)
    return out
end)

-- admin: verify accounts in game
RegisterCommand('phoneverify', function(src, args)
    if src ~= 0 and not IsPlayerAceAllowed(src, Config.AdminAce) then return end
    local app, username = args[1], args[2] and args[2]:lower()
    if not validApp(app) or not username then
        print(L('cmd_usage_verify'))
        return
    end
    local acc = DB.FindOne('phone_social_accounts', { app = app, username = username })
    if not acc then print(L('cmd_no_account')) return end
    DB.Update('phone_social_accounts', { id = acc.id }, { verified = not acc.verified })
    print(('[' .. XPhone.Tag .. '] @%s verified = %s'):format(username, tostring(not acc.verified)))
end, false)
