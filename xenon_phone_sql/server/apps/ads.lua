-- ============================================================================
--  Yellow Pages + Marketplace
-- ============================================================================

local APPS = { pages = true, market = true }
local lastPost = {}

local function shape(ad, me)
    return {
        id = ad.id, app = ad.app, author = ad.author, number = ad.owner, title = ad.title, description = ad.description,
        price = ad.price, category = ad.category, media = ad.media or {}, sold = ad.sold, createdAt = ad.created_at,
        mine = ad.owner == me,
    }
end

Phone.Callback('ads:list', function(src, data, p)
    if not APPS[data.app] then return {} end
    local where = { app = data.app }
    if data.category and data.category ~= 'all' then where.category = data.category end
    if data.mine then where.owner = p.number end
    if data.query and data.query ~= '' then where.title = DB.LIKE('%' .. XPhone.Limit(data.query, 40) .. '%') end
    local list = {}
    for _, ad in ipairs(DB.Find('phone_ads', where, { order = { 'created_at', 'desc' }, limit = 100 })) do
        list[#list + 1] = shape(ad, p.number)
    end
    return list
end)

Phone.Callback('ads:post', function(src, data, p)
    local app = data.app
    if not APPS[app] then return { error = 'invalid' } end
    local now = os.time()
    if lastPost[src] and now - lastPost[src] < 10 then return { error = 'rate_limited' } end
    local title = XPhone.Limit(data.title, 120)
    if not title or title == '' then return { error = 'invalid' } end
    if DB.Count('phone_ads', { owner = p.number, app = app }) >= (Config.Ads.MaxPerPlayer or 10) then return { error = 'limit' } end
    local media = {}
    if type(data.media) == 'table' then
        for i = 1, math.min(#data.media, 6) do
            if Phone.ValidMediaUrl(data.media[i]) then media[#media + 1] = data.media[i] end
        end
    end
    local cost = app == 'pages' and Config.Ads.PagesCost or Config.Ads.MarketCost
    if cost and cost > 0 then
        if not Bridge.RemoveMoney(p.number, src, cost, 'ad') then return { error = 'no_money' } end
        Phone.AddTransaction(p.number, -cost, app == 'pages' and L('ad_pages') or L('ad_market'), '')
    end
    lastPost[src] = now
    local id = DB.Insert('phone_ads', {
        app = app, owner = p.number, author = p.name, title = title,
        description = XPhone.Limit(data.description or '', 2000),
        price = tonumber(data.price) and math.max(0, math.floor(tonumber(data.price))) or nil,
        category = XPhone.Limit(data.category or 'other', 24),
        media = #media > 0 and media or nil,
    })
    return shape(DB.FindOne('phone_ads', { id = id }), p.number)
end)

Phone.Callback('ads:delete', function(src, data, p)
    return DB.Delete('phone_ads', { id = data.id, owner = p.number }) > 0
end)

Phone.Callback('ads:sold', function(src, data, p)
    return DB.Update('phone_ads', { id = data.id, owner = p.number }, { sold = data.value == true }) > 0
end)

Phone.OnDrop(function(src) lastPost[src] = nil end)
