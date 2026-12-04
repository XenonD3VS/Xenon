-- ============================================================================
--  Notes, AirShare and other small things
-- ============================================================================

-- -------------------------------------------------------------------- notes
Phone.Callback('notes:list', function(src, data, p)
    return DB.Find('phone_notes', { owner = p.number }, { order = { { 'pinned', 'desc' }, { 'updated_at', 'desc' } } })
end)

Phone.Callback('notes:save', function(src, data, p)
    local title = XPhone.Limit(data.title or '', 120) or ''
    local content = XPhone.Limit(data.content or '', 20000) or ''
    local now = os.time()
    if data.id then
        local n = DB.FindOne('phone_notes', { id = data.id, owner = p.number })
        if not n then return { error = 'not_found' } end
        DB.Update('phone_notes', { id = n.id }, { title = title, content = content, pinned = data.pinned == true, updated_at = now })
        return DB.FindOne('phone_notes', { id = n.id })
    end
    if title == '' and content == '' then return { error = 'empty' } end
    if DB.Count('phone_notes', { owner = p.number }) >= 200 then return { error = 'limit' } end
    local id = DB.Insert('phone_notes', { owner = p.number, title = title, content = content, pinned = data.pinned == true, updated_at = now })
    return DB.FindOne('phone_notes', { id = id })
end)

Phone.Callback('notes:delete', function(src, data, p)
    return DB.Delete('phone_notes', { id = data.id, owner = p.number }) > 0
end)

-- ----------------------------------------------------------------- airshare
local shares = {}
local nextShare = 1
local AIRSHARE_RANGE = 6.0

local function coordsOf(src)
    local ped = GetPlayerPed(src)
    if not ped or ped == 0 then return nil end
    return GetEntityCoords(ped)
end

Phone.Callback('airshare:nearby', function(src, data, p)
    local mine = coordsOf(src)
    if not mine then return {} end
    local list = {}
    for other, op in pairs(Phone.players) do
        if other ~= src and not op.settings.airplane and op.settings.airshare ~= false then
            local c = coordsOf(other)
            if c and #(c - mine) <= AIRSHARE_RANGE then
                list[#list + 1] = { id = other, name = op.name }
            end
        end
    end
    return list
end)

Phone.Callback('airshare:send', function(src, data, p)
    local target = tonumber(data.target)
    local tp = target and Phone.players[target]
    if not tp then return { error = 'not_found' } end
    local a, b = coordsOf(src), coordsOf(target)
    if not a or not b or #(a - b) > AIRSHARE_RANGE + 2.0 then return { error = 'too_far' } end
    local kind = data.type
    if kind ~= 'photo' and kind ~= 'contact' and kind ~= 'location' then return { error = 'invalid' } end
    local payload = data.payload or {}
    if kind == 'photo' and not Phone.ValidMediaUrl(payload.url) then return { error = 'invalid' } end
    if kind == 'contact' then
        payload = { name = XPhone.Limit(payload.name, 64), number = XPhone.CleanNumber(payload.number) }
    end
    local id = nextShare
    nextShare = nextShare + 1
    shares[id] = { from = src, to = target, type = kind, payload = payload, at = os.time() }
    Phone.Push(target, 'airshare:incoming', { id = id, from = p.name, type = kind, payload = payload })
    SetTimeout(30000, function() shares[id] = nil end)
    return { ok = true }
end)

Phone.Callback('airshare:respond', function(src, data, p)
    local share = shares[data.id]
    if not share or share.to ~= src then return false end
    shares[data.id] = nil
    if data.accept and share.type == 'photo' then
        DB.Insert('phone_photos', { owner = p.number, url = share.payload.url, kind = 'shared' })
    end
    Phone.Push(share.from, 'airshare:result', { accepted = data.accept == true, name = p.name, type = share.type })
    return { ok = true, type = share.type, payload = share.payload }
end)
