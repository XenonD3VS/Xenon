-- ============================================================================
--  Contacts + calls
-- ============================================================================

-- ----------------------------------------------------------------- contacts
local function sanitizeContact(data)
    return {
        name = XPhone.Limit(data.name, 64),
        number = XPhone.CleanNumber(data.number),
        email = XPhone.Limit(data.email, 100),
        avatar = XPhone.Limit(data.avatar, 2000),
        favourite = data.favourite == true,
    }
end

Phone.Callback('contacts:get', function(src, data, p)
    return DB.Find('phone_contacts', { owner = p.number }, { order = { 'name', 'asc' } })
end)

Phone.Callback('contacts:save', function(src, data, p)
    local c = sanitizeContact(data)
    if not c.name or c.name == '' or not c.number or c.number == '' then return { error = 'invalid' } end
    if data.id then
        local existing = DB.FindOne('phone_contacts', { id = data.id, owner = p.number })
        if not existing then return { error = 'not_found' } end
        DB.Update('phone_contacts', { id = data.id }, c)
        return DB.FindOne('phone_contacts', { id = data.id })
    end
    if DB.Count('phone_contacts', { owner = p.number }) >= 500 then return { error = 'limit' } end
    c.owner = p.number
    local id = DB.Insert('phone_contacts', c)
    return DB.FindOne('phone_contacts', { id = id })
end)

Phone.Callback('contacts:delete', function(src, data, p)
    return DB.Delete('phone_contacts', { id = data.id, owner = p.number }) > 0
end)

Phone.Callback('contacts:favourite', function(src, data, p)
    return DB.Update('phone_contacts', { id = data.id, owner = p.number }, { favourite = data.value == true }) > 0
end)

Phone.Callback('contacts:block', function(src, data, p)
    local number = XPhone.CleanNumber(data.number)
    if not number then return false end
    local blocked = p.settings.blocked or {}
    local idx
    for i, n in ipairs(blocked) do if n == number then idx = i end end
    if data.value and not idx then blocked[#blocked + 1] = number end
    if not data.value and idx then table.remove(blocked, idx) end
    p.settings.blocked = blocked
    Phone.SaveSettings(src)
    return blocked
end)

-- -------------------------------------------------------------------- calls
Phone.calls = {}
local inCall = {}   -- src -> call id
local nextCallId = 1

local function isBlocked(settings, number)
    for _, n in ipairs(settings.blocked or {}) do
        if n == number then return true end
    end
    return false
end

local voice = Config.Voice.System
CreateThread(function()
    if voice == 'auto' then
        if GetResourceState('pma-voice') == 'started' then voice = 'pma-voice'
        elseif GetResourceState('saltychat') == 'started' then voice = 'saltychat'
        elseif GetResourceState('mumble-voip') == 'started' then voice = 'mumble-voip'
        else voice = 'none' end
    end
    print('^2[' .. XPhone.Tag .. ']^7 ' .. L('voice_system', voice))
end)

local function voiceJoin(call)
    if voice == 'saltychat' then
        pcall(function() exports.saltychat:AddPlayersToCall('xphone_' .. call.id, { call.caller, call.callee }) end)
    end
end

local function voiceLeave(call)
    if voice == 'saltychat' then
        local list = {}
        if call.caller then list[#list + 1] = call.caller end
        if call.callee then list[#list + 1] = call.callee end
        pcall(function() exports.saltychat:RemovePlayersFromCall('xphone_' .. call.id, list) end)
    end
end

-- tell nearby players to play / stop the ringtone of `src`
local function ringNearby(src, ringtone, playing)
    local dist = Config.Calls.NearbyRingDistance or 0
    if dist <= 0 then return end
    local ped = GetPlayerPed(src)
    if not ped or ped == 0 then return end
    local coords = GetEntityCoords(ped)
    for other in pairs(Phone.players) do
        if other ~= src then
            local oped = GetPlayerPed(other)
            if oped and oped ~= 0 and #(GetEntityCoords(oped) - coords) < dist + 30.0 then
                TriggerClientEvent('xphone:client:ringNearby', other, src, ringtone, playing)
            end
        end
    end
end

local function callInfo(call, forSrc)
    local outgoing = forSrc == call.caller
    local info = {
        id = call.id,
        state = call.state,
        outgoing = outgoing,
        hidden = call.hidden,
        company = call.company and { id = call.company.id, name = call.company.name, color = call.company.color, icon = call.company.icon } or nil,
        startedAt = call.answeredAt,
    }
    if outgoing then
        info.number = call.calleeNumber
    else
        info.number = (not call.hidden) and call.callerNumber or nil
        if info.number then
            local p = Phone.players[forSrc]
            info.name = p and Phone.DisplayName(p.number, info.number)
        end
        if call.company then info.companyCall = true end
    end
    return info
end

local function finishCall(call, reason, by)
    if call.finished then return end
    call.finished = true
    Phone.calls[call.id] = nil

    local duration = call.answeredAt and (Phone.Now() - call.answeredAt) or 0
    local status = reason
    if call.answeredAt then status = 'answered' end

    DB.Insert('phone_calls', {
        caller = call.callerNumber,
        callee = call.calleeNumber,
        status = status,
        duration = duration,
        hidden = call.hidden,
        company = call.company and call.company.id or nil,
    })

    voiceLeave(call)

    local targets = {}
    if call.caller then targets[#targets + 1] = call.caller end
    if call.callee then
        targets[#targets + 1] = call.callee
    elseif call.targets then
        for _, t in ipairs(call.targets) do targets[#targets + 1] = t end
    end
    for _, t in ipairs(targets) do
        if inCall[t] == call.id then inCall[t] = nil end
        Phone.Push(t, 'call:ended', { id = call.id, reason = status, duration = duration, by = by })
        if t ~= call.caller then ringNearby(t, nil, false) end
    end

    if status == 'missed' and not call.company then
        local p = call.calleeNumber and Phone.numbers[call.calleeNumber] and Phone.players[Phone.numbers[call.calleeNumber]]
        local title = call.hidden and L('hidden_number') or Phone.DisplayName(call.calleeNumber, call.callerNumber)
        Phone.Notify(call.calleeNumber, {
            app = 'phone', title = title, content = L('missed_call'),
            data = { number = (not call.hidden) and call.callerNumber or nil },
        })
        if p then Phone.Push(p.src, 'badge', { app = 'phone', delta = 1 }) end
    end
end
Phone.FinishCall = finishCall

local function endCallOf(src, reason)
    local id = inCall[src]
    local call = id and Phone.calls[id]
    if call then
        if call.state == 'ringing' and src ~= call.caller and call.targets and #call.targets > 1 then
            -- one employee declined, keep ringing the others
            for i, t in ipairs(call.targets) do
                if t == src then table.remove(call.targets, i) break end
            end
            inCall[src] = nil
            Phone.Push(src, 'call:ended', { id = call.id, reason = 'declined' })
            return
        end
        finishCall(call, reason, src)
    end
    inCall[src] = nil
end

Phone.Callback('call:start', function(src, data, p)
    if inCall[src] then return { error = 'busy_self' } end
    local raw = tostring(data.number or '')
    local hidden = data.hidden == true
    local prefix = Config.Calls.HideNumberPrefix
    if prefix and raw:sub(1, #prefix) == prefix then
        hidden = true
        raw = raw:sub(#prefix + 1)
    end
    local number = XPhone.CleanNumber(raw)
    if not number or number == '' then return { error = 'invalid' } end
    if number == p.number then return { error = 'self' } end
    if p.settings.airplane then return { error = 'airplane' } end
    if Config.Signal.Enabled and (p.signal or 4) <= 0 then return { error = 'no_signal' } end

    local call = {
        id = nextCallId,
        caller = src,
        callerNumber = p.number,
        calleeNumber = number,
        hidden = hidden,
        state = 'ringing',
        startedAt = Phone.Now(),
    }
    nextCallId = nextCallId + 1

    local company = Phone.IsCompanyNumber(number)
    local targets = {}
    if company then
        if not company.canCall then return { error = 'unavailable' } end
        if hidden and not Phone.CompanyAllowsAnonymous(company) then return { error = 'anonymous_disabled' } end
        call.company = company
        -- rings every employee on duty who takes company calls (job / ACE / hired in the phone)
        for _, s in ipairs(Phone.EmployeesOnDuty(company.id, true)) do
            local tp = Phone.players[s]
            if s ~= src and not inCall[s] and tp and not tp.settings.airplane and (tp.battery or 100) > 0
                and not (Config.Signal.Enabled and (tp.signal or 4) <= 0) then
                targets[#targets + 1] = s
            end
        end
        if #targets == 0 then return { error = 'unavailable', company = company.name, companyId = company.id } end
    else
        local target = Phone.numbers[number]
        local tp = target and Phone.players[target]
        local exists = tp or DB.FindOne('phone_phones', { number = number })
        if not exists then return { error = 'invalid_number' } end
        local blocked = isBlocked((tp and tp.settings) or (type(exists.settings) == 'table' and exists.settings) or {}, p.number)
        local unavailable = blocked or not tp or tp.settings.airplane or (tp.battery or 100) <= 0
            or (Config.Signal.Enabled and (tp.signal or 4) <= 0) or not Bridge.HasPhoneItem(target)
        if unavailable then
            if not blocked then
                DB.Insert('phone_calls', { caller = p.number, callee = number, status = 'missed', hidden = hidden })
                Phone.Notify(number, { app = 'phone', title = hidden and L('hidden_number') or Phone.DisplayName(number, p.number), content = L('missed_call'), data = { number = (not hidden) and p.number or nil } })
            end
            return { error = 'unavailable' }
        end
        if inCall[target] then
            DB.Insert('phone_calls', { caller = p.number, callee = number, status = 'busy', hidden = hidden })
            return { error = 'busy' }
        end
        targets = { target }
    end

    call.targets = targets
    Phone.calls[call.id] = call
    inCall[src] = call.id
    for _, t in ipairs(targets) do
        inCall[t] = call.id
        Phone.Push(t, 'call:incoming', callInfo(call, t))
        local tp = Phone.players[t]
        if tp and not tp.settings.silent then ringNearby(t, tp.settings.ringtone, true) end
    end

    SetTimeout(Config.Calls.RingTime * 1000, function()
        if Phone.calls[call.id] and call.state == 'ringing' then finishCall(call, 'missed') end
    end)

    return callInfo(call, src)
end)

Phone.Callback('call:accept', function(src, data, p)
    local call = Phone.calls[data.id]
    if not call or call.state ~= 'ringing' or src == call.caller then return { error = 'not_found' } end
    local isTarget = false
    for _, t in ipairs(call.targets or {}) do if t == src then isTarget = true end end
    if not isTarget then return { error = 'not_found' } end

    call.state = 'active'
    call.callee = src
    call.answeredAt = Phone.Now()
    if call.company then call.calleeNumber = call.calleeNumber end
    -- other employees stop ringing
    for _, t in ipairs(call.targets) do
        if t ~= src then
            if inCall[t] == call.id then inCall[t] = nil end
            Phone.Push(t, 'call:ended', { id = call.id, reason = 'answered_elsewhere' })
            ringNearby(t, nil, false)
        end
    end
    ringNearby(src, nil, false)
    voiceJoin(call)
    Phone.Push(call.caller, 'call:connected', callInfo(call, call.caller))
    return callInfo(call, src)
end)

Phone.Callback('call:decline', function(src)
    endCallOf(src, 'declined')
    return true
end)

Phone.Callback('call:end', function(src)
    local id = inCall[src]
    local call = id and Phone.calls[id]
    if call and call.state == 'ringing' and src == call.caller then
        finishCall(call, 'missed', src)
    else
        endCallOf(src, 'ended')
    end
    return true
end)

-- the other side should see that we muted / toggled speaker
Phone.Callback('call:action', function(src, data)
    local call = inCall[src] and Phone.calls[inCall[src]]
    if not call or call.state ~= 'active' then return false end
    local other = src == call.caller and call.callee or call.caller
    Phone.Push(other, 'call:remote', { action = data.action, value = data.value })
    return true
end)

Phone.Callback('calls:recent', function(src, data, p)
    local since = p.settings.callsClearedAt or 0
    local out = DB.Find('phone_calls', { caller = p.number, created_at = DB.GT(since) }, { order = { 'created_at', 'desc' }, limit = 80 })
    local incoming = DB.Find('phone_calls', { callee = p.number, created_at = DB.GT(since) }, { order = { 'created_at', 'desc' }, limit = 80 })
    local list = {}
    for _, c in ipairs(out) do
        list[#list + 1] = { id = c.id, number = c.callee, outgoing = true, status = c.status, duration = c.duration, created_at = c.created_at, company = c.company }
    end
    for _, c in ipairs(incoming) do
        list[#list + 1] = { id = c.id, number = (not c.hidden) and c.caller or nil, hidden = c.hidden, outgoing = false, status = c.status, duration = c.duration, created_at = c.created_at, company = c.company }
    end
    table.sort(list, function(a, b) return a.created_at > b.created_at end)
    while #list > 80 do table.remove(list) end
    p.settings.callsSeenAt = Phone.Now()
    Phone.SaveSettings(src)
    return list
end)

Phone.Callback('calls:clear', function(src, data, p)
    p.settings.callsClearedAt = Phone.Now()
    Phone.SaveSettings(src)
    return true
end)

Phone.OnDrop(function(src)
    if inCall[src] then endCallOf(src, 'ended') end
end)

function Phone.IsInCall(src) return inCall[src] ~= nil end
