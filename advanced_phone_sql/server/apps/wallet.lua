-- ============================================================================
--  Wallet (bank) + Crypto
-- ============================================================================

function Phone.AddTransaction(number, amount, label, counterparty)
    DB.Insert('phone_transactions', {
        number = number, amount = amount,
        label = XPhone.Limit(label or '', 120), counterparty = XPhone.Limit(counterparty or '', 64),
    })
end

-- returns ok, error
function Phone.Transfer(p, to, amount, note)
    to = XPhone.CleanNumber(to)
    amount = math.floor(tonumber(amount) or 0)
    if not to or to == '' then return false, 'invalid_number' end
    if to == p.number then return false, 'self' end
    if amount <= 0 then return false, 'invalid_amount' end
    if amount > Config.Wallet.MaxTransfer then return false, 'limit' end
    local target = DB.FindOne('phone_phones', { number = to })
    if not target then return false, 'invalid_number' end
    local tsrc = Phone.numbers[to]
    local targetName = (target.name and target.name ~= '') and target.name or XPhone.FormatNumber(to)
    local outNote = Bridge.BankNote('transfer_to', ('%s (%s)'):format(targetName, XPhone.FormatNumber(to)))
    local inNote = Bridge.BankNote('transfer_from', ('%s (%s)'):format(p.name or '', XPhone.FormatNumber(p.number)))
    if note and note ~= '' then outNote, inNote = outNote .. ' – ' .. note, inNote .. ' – ' .. note end
    if not Bridge.RemoveMoney(p.number, p.src, amount, outNote) then return false, 'no_money' end
    if not Bridge.AddMoney(to, tsrc, amount, inNote) then
        -- the receiver could not be credited (e.g. offline without a bank profile): refund
        Bridge.AddMoney(p.number, p.src, amount, 'refund')
        return false, 'invalid_number'
    end

    Phone.AddTransaction(p.number, -amount, note or L('payment_sent'), Phone.DisplayName(p.number, to))
    Phone.AddTransaction(to, amount, note or L('payment_received'), Phone.DisplayName(to, p.number))

    Phone.Push(p.src, 'wallet:update', { balance = Bridge.GetBalance(p.number, p.src) })
    if tsrc then Phone.Push(tsrc, 'wallet:update', { balance = Bridge.GetBalance(to, tsrc) }) end
    Phone.Notify(to, {
        app = 'wallet', title = L('payment_received'),
        content = L('payment_notify', Phone.DisplayName(to, p.number), Phone.Money(amount)),
    })
    return true
end

function Phone.Money(amount)
    local s = tostring(math.floor(math.abs(amount)))
    s = s:reverse():gsub('(%d%d%d)', '%1 '):reverse():gsub('^ ', '')
    return (amount < 0 and '-' or '') .. s .. ' $'
end

Phone.Callback('wallet:get', function(src, data, p)
    return {
        provider = Bridge.BankProvider(),
        cash = Bridge.GetCash(src),
        balance = Bridge.GetBalance(p.number, src),
        transactions = DB.Find('phone_transactions', { number = p.number }, { order = { 'created_at', 'desc' }, limit = 60 }),
        card = {
            name = p.name,
            bank = Config.Wallet.CardName,
            last4 = ('%04d'):format((p.id * 7919) % 10000),
            currency = Config.Wallet.Currency,
        },
    }
end)

Phone.Callback('wallet:transfer', function(src, data, p)
    if p.settings.airplane then return { error = 'airplane' } end
    local ok, err = Phone.Transfer(p, data.number, data.amount, XPhone.Limit(data.note, 80))
    if not ok then return { error = err } end
    return { balance = Bridge.GetBalance(p.number, src), provider = Bridge.BankProvider() }
end)

-- -------------------------------------------------------------------- crypto
local prices = {}   -- id -> { price, history = { {t, price} } }

local function coinDef(id)
    for _, c in ipairs(Config.Crypto.Coins) do if c.id == id then return c end end
end

local function persistPrices()
    local row = DB.FindOne('phone_kv', { k = 'crypto' })
    if row then DB.Update('phone_kv', { id = row.id }, { v = prices }) else DB.Insert('phone_kv', { k = 'crypto', v = prices }) end
end

local function tick()
    local now = os.time()
    for _, c in ipairs(Config.Crypto.Coins) do
        local entry = prices[c.id]
        if not entry then
            entry = { price = c.price, history = {} }
            -- seed some history so the charts are not empty on a fresh install
            local p = c.price
            for i = Config.Crypto.HistoryPoints, 1, -1 do
                p = p * (1 + (math.random() - 0.5) * c.volatility / 100)
                table.insert(entry.history, { t = now - i * Config.Crypto.UpdateInterval * 60, p = p })
            end
            entry.price = p
            prices[c.id] = entry
        end
        -- random walk with soft pull towards the configured base price
        local drift = (c.price - entry.price) / c.price * 0.04
        local change = (math.random() - 0.5) * 2 * c.volatility / 100 + drift
        entry.price = math.max(c.price * 0.05, entry.price * (1 + change))
        table.insert(entry.history, { t = now, p = entry.price })
        while #entry.history > Config.Crypto.HistoryPoints do table.remove(entry.history, 1) end
    end
    persistPrices()
end

CreateThread(function()
    if not Config.Crypto.Enabled then return end
    while not DB.ready do Wait(250) end
    local row = DB.FindOne('phone_kv', { k = 'crypto' })
    if row and type(row.v) == 'table' then prices = row.v end
    tick()
    while true do
        Wait(Config.Crypto.UpdateInterval * 60 * 1000)
        tick()
        local payload = {}
        for id, e in pairs(prices) do payload[id] = e.price end
        TriggerClientEvent('xphone:client:push', -1, 'crypto:prices', payload)
    end
end)

local function coinsPayload()
    local list = {}
    for _, c in ipairs(Config.Crypto.Coins) do
        local e = prices[c.id] or { price = c.price, history = {} }
        local first = e.history[1] and e.history[1].p or e.price
        local hist = {}
        for i, h in ipairs(e.history) do hist[i] = h.p end
        list[#list + 1] = {
            id = c.id, name = c.name, symbol = c.symbol, color = c.color,
            price = e.price, change = first > 0 and ((e.price - first) / first * 100) or 0, history = hist,
        }
    end
    return list
end

local function holdings(number)
    local rows = DB.Find('phone_crypto', { number = number })
    local out = {}
    for _, r in ipairs(rows) do out[r.coin] = { amount = r.amount, invested = r.invested } end
    return out
end

Phone.Callback('crypto:get', function(src, data, p)
    if not Config.Crypto.Enabled then return { error = 'disabled' } end
    return { coins = coinsPayload(), holdings = holdings(p.number), balance = Bridge.GetBalance(p.number, src) }
end)

Phone.Callback('crypto:buy', function(src, data, p)
    local c = coinDef(data.coin)
    local usd = math.floor(tonumber(data.amount) or 0)
    if not c or usd <= 0 or usd > Config.Wallet.MaxTransfer then return { error = 'invalid' } end
    local price = prices[c.id] and prices[c.id].price or c.price
    if not Bridge.RemoveMoney(p.number, src, usd, 'crypto_buy') then return { error = 'no_money' } end
    local qty = usd / price
    local row = DB.FindOne('phone_crypto', { number = p.number, coin = c.id })
    if row then
        DB.Update('phone_crypto', { id = row.id }, { amount = row.amount + qty, invested = row.invested + usd })
    else
        DB.Insert('phone_crypto', { number = p.number, coin = c.id, amount = qty, invested = usd })
    end
    Phone.AddTransaction(p.number, -usd, L('crypto_buy', c.symbol), L('crypto'))
    return { holdings = holdings(p.number), balance = Bridge.GetBalance(p.number, src) }
end)

Phone.Callback('crypto:sell', function(src, data, p)
    local c = coinDef(data.coin)
    local qty = tonumber(data.amount) or 0
    if not c or qty <= 0 then return { error = 'invalid' } end
    local row = DB.FindOne('phone_crypto', { number = p.number, coin = c.id })
    if not row or row.amount + 1e-9 < qty then return { error = 'not_enough' } end
    local price = prices[c.id] and prices[c.id].price or c.price
    local usd = math.floor(qty * price)
    local ratio = qty / row.amount
    local left = row.amount - qty
    if left < 1e-8 then
        DB.Delete('phone_crypto', { id = row.id })
    else
        DB.Update('phone_crypto', { id = row.id }, { amount = left, invested = row.invested * (1 - ratio) })
    end
    if usd > 0 then
        Bridge.AddMoney(p.number, src, usd, 'crypto_sell')
        Phone.AddTransaction(p.number, usd, L('crypto_sell', c.symbol), L('crypto'))
    end
    return { holdings = holdings(p.number), balance = Bridge.GetBalance(p.number, src) }
end)
