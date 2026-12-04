-- ============================================================================
--  vel_banking – accounts and history for the Wallet app
--  The phone only uses vel_banking's public events (nothing in the bank is
--  changed by the phone itself, transfers go through the bank's own handlers).
-- ============================================================================

local Vel = { data = nil, history = {}, waiters = {}, histWaiters = {}, lastNotify = nil }

local function running() return GetResourceState('vel_banking') == 'started' end

local function wait(list, timeout)
    local p = promise.new()
    list[#list + 1] = p
    SetTimeout(timeout or 3000, function() if p.state == 0 then p:resolve(nil) end end)
    return Citizen.Await(p)
end

local function resolveAll(list, value)
    for i = #list, 1, -1 do
        if list[i].state == 0 then list[i]:resolve(value) end
        list[i] = nil
    end
end

RegisterNetEvent('vel_banking:update', function(data)
    if type(data) ~= 'table' then return end
    Vel.data = data
    resolveAll(Vel.waiters, data)
    if Phone.loaded then Phone.Send('push', { event = 'velbank:update', payload = data }) end
end)

RegisterNetEvent('vel_banking:history', function(accountId, list)
    local id = tonumber(accountId) or 0
    Vel.history[id] = list
    if Vel.histWaiters[id] then resolveAll(Vel.histWaiters[id], list) end
end)

RegisterNetEvent('vel_banking:notify', function(message, kind)
    Vel.lastNotify = { message = message, kind = kind, at = GetGameTimer() }
end)

local function fetchData()
    TriggerServerEvent('vel_banking:requestData')
    return wait(Vel.waiters, 3000) or Vel.data
end

RegisterNUICallback('velbank', function(data, cb)
    if type(data) ~= 'table' or not running() then return cb({ ok = false }) end
    local action = data.action or 'data'

    if action == 'data' then
        local d = fetchData()
        return cb({ ok = d ~= nil, data = d })
    elseif action == 'history' then
        local id = tonumber(data.id)
        if not id then return cb({ ok = false }) end
        Vel.histWaiters[id] = Vel.histWaiters[id] or {}
        TriggerServerEvent('vel_banking:requestHistory', id)
        return cb({ ok = true, data = wait(Vel.histWaiters[id], 3000) or Vel.history[id] or {} })
    elseif action == 'setDefault' then
        local id = tonumber(data.id)
        if not id then return cb({ ok = false }) end
        TriggerServerEvent('vel_banking:saveSettings', { defaultAccount = id })
        return cb({ ok = true, data = wait(Vel.waiters, 3000) or Vel.data })
    elseif action == 'move' then
        local from, to, amount = tonumber(data.from), tonumber(data.to), math.floor(tonumber(data.amount) or 0)
        if not from or not to or amount <= 0 then return cb({ ok = false }) end
        local before = GetGameTimer()
        TriggerServerEvent('vel_banking:transfer', from, 'own', to, amount)
        local updated = wait(Vel.waiters, 3000)
        Wait(50)
        local n = Vel.lastNotify
        local msg = n and n.at >= before and n or nil
        return cb({ ok = updated ~= nil and (not msg or msg.kind ~= 'error'), data = updated or Vel.data, message = msg and msg.message })
    end
    cb({ ok = false })
end)
