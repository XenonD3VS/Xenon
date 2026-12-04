-- ============================================================================
--  Photos (gallery) + media upload
-- ============================================================================

local function validUrl(url)
    if type(url) ~= 'string' or #url > 2000 then return false end
    return url:find('^https?://') ~= nil or url:find('^xmedia://%d+$') ~= nil
end
Phone.ValidMediaUrl = validUrl

Phone.Callback('photos:list', function(src, data, p)
    local where = { owner = p.number }
    if data.favourites then where.favourite = true end
    return DB.Find('phone_photos', where, { order = { 'created_at', 'desc' }, limit = 300 })
end)

Phone.Callback('photos:save', function(src, data, p)
    if not validUrl(data.url) then return { error = 'invalid' } end
    if data.kind == 'import' and not Config.AllowExternalImages then return { error = 'disabled' } end
    local kind = ({ photo = true, selfie = true, video = true, import = true, shared = true })[data.kind] and data.kind or 'photo'
    local id = DB.Insert('phone_photos', { owner = p.number, url = data.url, kind = kind })
    return DB.FindOne('phone_photos', { id = id })
end)

Phone.Callback('photos:delete', function(src, data, p)
    local ids = type(data.ids) == 'table' and data.ids or { data.id }
    local photos = DB.Find('phone_photos', { owner = p.number, id = DB.IN(ids) })
    for _, ph in ipairs(photos) do
        DB.Delete('phone_photos', { id = ph.id })
        -- free the locally stored image only when nothing else uses it any more
        -- (the same picture can be a post, an ad, a Flame photo, an avatar, a message…)
        local mid = ph.url:match('^xmedia://(%d+)$')
        if mid and not Phone.MediaInUse(ph.url) then
            DB.Delete('phone_media', { id = tonumber(mid), owner = p.number })
        end
    end
    return #photos
end)

-- every place a locally stored image (xmedia://id) can be referenced from
local MEDIA_REFS = {
    { 'phone_photos', 'url' },
    { 'phone_contacts', 'avatar' },
    { 'phone_conversations', 'avatar' },
    { 'phone_social_accounts', 'avatar' },
    { 'phone_phones', 'settings', true },
    { 'phone_messages', 'attachments', true },
    { 'phone_mails', 'attachments', true },
    { 'phone_chat_messages', 'attachments', true },
    { 'phone_social_posts', 'media', true },
    { 'phone_flame_profiles', 'photos', true },
    { 'phone_ads', 'media', true },
}

function Phone.MediaInUse(url)
    for _, ref in ipairs(MEDIA_REFS) do
        -- json columns hold the url as a quoted string, the closing quote stops xmedia://1 matching xmedia://12
        local cond = ref[3] and DB.LIKE('%' .. url .. '"%') or url
        if DB.Count(ref[1], { [ref[2]] = cond }) > 0 then return true end
    end
    return false
end

Phone.Callback('photos:favourite', function(src, data, p)
    return DB.Update('phone_photos', { id = data.id, owner = p.number }, { favourite = data.value == true }) > 0
end)

-- -------------------------------------------------------------- uploading
-- The NUI only gets the compression settings. API keys / endpoints stay on the
-- server: every photo is sent here (latent event) and uploaded from the server.
Phone.Callback('upload:config', function()
    local u = Config.Upload
    return { method = u.Method, quality = u.Quality, maxWidth = u.MaxWidth }
end)

local B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
local B64DEC = {}
for i = 1, #B64 do B64DEC[B64:byte(i)] = i - 1 end

local function b64decode(s)
    s = s:gsub('[^%w%+/]', '')
    local rem = #s % 4
    local full = #s - rem
    local out, n = {}, 0
    for i = 1, full, 4 do
        local a, b, c, d = s:byte(i, i + 3)
        local v = (B64DEC[a] << 18) | (B64DEC[b] << 12) | (B64DEC[c] << 6) | B64DEC[d]
        n = n + 1
        out[n] = string.char((v >> 16) & 255, (v >> 8) & 255, v & 255)
    end
    if rem >= 2 then
        local a, b, c = s:byte(full + 1, full + 3)
        local v = (B64DEC[a] << 18) | (B64DEC[b] << 12) | (c and (B64DEC[c] << 6) or 0)
        n = n + 1
        out[n] = rem == 3 and string.char((v >> 16) & 255, (v >> 8) & 255) or string.char((v >> 16) & 255)
    end
    return table.concat(out)
end
Phone.B64Decode = b64decode

local function pick(tbl, path)
    for key in tostring(path or 'url'):gmatch('[^%.]+') do
        if type(tbl) ~= 'table' then return nil end
        tbl = tbl[tonumber(key) or key]
    end
    return tbl
end

-- uploads the image to fivemanage / a custom endpoint, returns the public url
local function uploadRemote(dataUrl)
    local u = Config.Upload
    local mime, b64 = dataUrl:match('^data:(image/[%w%+]+);base64,(.+)$')
    if not mime then return nil, 'invalid' end
    local url, field, path
    if u.Method == 'fivemanage' then
        url, field, path = 'https://api.fivemanage.com/api/image', 'image', 'url'
    else
        url, field, path = u.CustomUrl, u.CustomField or 'file', u.ResponsePath or 'url'
    end
    if not url or url == '' then return nil, 'disabled' end

    local ext = mime:match('/(%w+)') or 'jpg'
    local boundary = ('----xphone%d%d'):format(os.time(), math.random(100000, 999999))
    local body = table.concat({
        '--', boundary, '\r\n',
        'Content-Disposition: form-data; name="', field, '"; filename="photo.', ext, '"\r\n',
        'Content-Type: ', mime, '\r\n\r\n',
        b64decode(b64), '\r\n',
        '--', boundary, '--\r\n',
    })
    local headers = { ['Content-Type'] = 'multipart/form-data; boundary=' .. boundary }
    if u.ApiKey and u.ApiKey ~= '' then headers['Authorization'] = u.ApiKey end

    local p = promise.new()
    PerformHttpRequest(url, function(status, response)
        p:resolve({ status = status, body = response })
    end, 'POST', body, headers)
    SetTimeout(30000, function() p:resolve({ status = 0 }) end)
    local res = Citizen.Await(p)

    if not res.status or res.status < 200 or res.status >= 300 or not res.body then
        print(('^1[' .. XPhone.Tag .. '] upload failed (%s): %s^7'):format(tostring(res.status), tostring(res.body):sub(1, 200)))
        return nil, 'upload_failed'
    end
    local ok, decoded = pcall(json.decode, res.body)
    local final = ok and pick(decoded, path)
    if type(final) ~= 'string' or not final:find('^https?://') then
        print('^1[' .. XPhone.Tag .. '] upload: no url in response ^7' .. tostring(res.body):sub(1, 200))
        return nil, 'upload_failed'
    end
    return final
end

local uploadsThisMinute = {}
Phone.Callback('media:upload', function(src, data, p)
    local d = data.data
    if type(d) ~= 'string' or not d:find('^data:image/[%w%+]+;base64,') then return { error = 'invalid' } end
    if #d > (Config.Upload.MaxLocalKB or 900) * 1024 * 1.37 then return { error = 'too_large' } end

    local now = os.time()
    local u = uploadsThisMinute[src]
    if not u or now - u.t >= 60 then u = { t = now, n = 0 } uploadsThisMinute[src] = u end
    u.n = u.n + 1
    if u.n > 20 then return { error = 'rate_limited' } end

    if Config.Upload.Method == 'fivemanage' or Config.Upload.Method == 'custom' then
        local url, err = uploadRemote(d)
        if not url then return { error = err } end
        return { url = url }
    end

    local id = DB.Insert('phone_media', { owner = p.number, mime = d:match('^data:(image/[%w%+]+)'), data = d })
    if not id then return { error = 'server_error' } end
    return { url = 'xmedia://' .. id }
end)

-- media is fetched by id (everybody may see shared media)
Phone.Callback('media:get', function(src, data)
    local id = tonumber(data.id)
    if not id then return false end
    local row = DB.FindOne('phone_media', { id = id })
    return row and row.data or false
end, true)

Phone.OnDrop(function(src) uploadsThisMinute[src] = nil end)
