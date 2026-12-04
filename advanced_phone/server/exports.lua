-- ============================================================================
--  Server exports – use them from your other scripts
--  exports.advanced_phone:GetPhoneNumber(source)
-- ============================================================================

local function resolveNumber(target)
    if type(target) == 'number' then
        local p = Phone.players[target]
        return p and p.number
    end
    return XPhone.CleanNumber(target)
end

-- server id -> phone number
exports('GetPhoneNumber', function(src)
    local p = Phone.players[tonumber(src)]
    return p and p.number or nil
end)

-- phone number -> server id (online players only)
exports('GetSourceFromNumber', function(number)
    return Phone.GetSource(number)
end)

exports('FormatNumber', function(number)
    return XPhone.FormatNumber(number)
end)

-- exports.advanced_phone:SendNotification(source or number, { app = 'messages', title = 'Ahoj', content = '...' })
exports('SendNotification', function(target, data)
    local number = resolveNumber(target)
    if not number or type(data) ~= 'table' then return false end
    Phone.Notify(number, data)
    return true
end)

-- exports.advanced_phone:SendMail({ to = 'jmeno@xenon.mail' or number, sender = 'banka@xenon.mail', senderName = 'Banka', subject = '...', body = '...' })
exports('SendMail', function(data)
    if type(data) ~= 'table' then return false end
    if type(data.to) == 'number' then data.to = resolveNumber(data.to) end
    return Phone.SendMail(data)
end)

exports('GetEmail', function(target)
    local number = resolveNumber(target)
    local row = number and DB.FindOne('phone_phones', { number = number })
    return row and row.email or nil
end)

-- SMS from a number (can be any string e.g. "Banka") to a phone number
exports('SendMessage', function(from, to, content, attachments)
    return Phone.SendMessage(from, resolveNumber(to) or to, content, attachments) ~= false
end)

exports('AddContact', function(target, contact)
    local number = resolveNumber(target)
    if not number or type(contact) ~= 'table' or not contact.number then return false end
    return DB.Insert('phone_contacts', {
        owner = number, name = XPhone.Limit(contact.name or contact.number, 64),
        number = XPhone.CleanNumber(contact.number), avatar = contact.avatar, email = contact.email,
    }) ~= nil
end)

-- standalone wallet
exports('GetBalance', function(target)
    local number = resolveNumber(target)
    return number and Bridge.GetBalance(number, Phone.GetSource(number)) or 0
end)

exports('AddMoney', function(target, amount, label)
    local number = resolveNumber(target)
    amount = math.floor(tonumber(amount) or 0)
    if not number or amount <= 0 then return false end
    Bridge.AddMoney(number, Phone.GetSource(number), amount, label)
    Phone.AddTransaction(number, amount, label or L('deposit'), Config.Wallet.CardName)
    Phone.PushNumber(number, 'wallet:update', { balance = Bridge.GetBalance(number) })
    return true
end)

exports('RemoveMoney', function(target, amount, label)
    local number = resolveNumber(target)
    amount = math.floor(tonumber(amount) or 0)
    if not number or amount <= 0 then return false end
    if not Bridge.RemoveMoney(number, Phone.GetSource(number), amount, label) then return false end
    Phone.AddTransaction(number, -amount, label or L('payment'), Config.Wallet.CardName)
    Phone.PushNumber(number, 'wallet:update', { balance = Bridge.GetBalance(number) })
    return true
end)

exports('IsInCall', function(src) return Phone.IsInCall(tonumber(src)) end)

exports('EndCall', function(src)
    src = tonumber(src)
    for _, call in pairs(Phone.calls) do
        if call.caller == src or call.callee == src then Phone.FinishCall(call, 'ended', src) end
    end
end)

exports('GetCompanyEmployeesOnDuty', function(companyId)
    return Phone.EmployeesOnDuty(companyId)
end)

-- force a save of the JSON files (no-op in the MySQL version)
exports('Save', function() return DB.Flush() end)
