-- Vstupní bod serveru: callbacky, eventy, itemy, příkazy, exporty
local function errMsg(err) return err and U.L(err) or nil end

---------------------------------------------------------------------
-- Inicializace
---------------------------------------------------------------------
MySQL.ready(function()
    DB.Init()
    Perms.Load()
    Cameras.InitDamage()
    Cameras.Load()
    print('^2[cctv_system] Spuštěno (autor: XenonD3VS)^7')
end)

CreateThread(function()
    while true do
        Wait(30000)
        Cameras.FlushHealth()
    end
end)

CreateThread(function()
    while true do
        Wait((Config.AccessRefreshInterval or 60) * 1000)
        Cameras.QueueAccessRefresh()
    end
end)

AddEventHandler('onResourceStop', function(res)
    if res ~= GetCurrentResourceName() then return end
    Cameras.FlushHealth()
    Cameras.DespawnAll()
end)

AddEventHandler('playerDropped', function()
    local src = source
    Cameras.PlayerDropped(src)
    Perms.ClearCache(src)
end)

AddEventHandler('explosionEvent', function(sender, ev)
    if ev and ev.posX then Cameras.Explosion(sender, ev.posX, ev.posY, ev.posZ, ev.explosionType) end
end)

---------------------------------------------------------------------
-- Itemy (ox_inventory: server = { export = 'cctv_system.useBusiness' } atd.)
---------------------------------------------------------------------
exports('useBusiness', function(event, item, inventory)
    if event == 'usingItem' then Cameras.UseItem(inventory.id, 'business') return false end
end)

exports('usePolice', function(event, item, inventory)
    if event == 'usingItem' then Cameras.UseItem(inventory.id, 'police') return false end
end)

exports('useTablet', function(event, item, inventory)
    if event == 'usingItem' then
        if Cameras.RateOk(inventory.id, 'use') and not Cameras.viewing[inventory.id] then
            TriggerClientEvent('cctv_system:client:openTablet', inventory.id)
        end
        return false
    end
end)

---------------------------------------------------------------------
-- Síťové eventy (vše se ověřuje)
---------------------------------------------------------------------
RegisterNetEvent('cctv_system:server:ready', function()
    local src = source
    if not Cameras.RateOk(src, 'ready', 5000) then return end
    Cameras.ready[src] = true
    Cameras.PushAccess(src, true)
    -- návrat po pádu během pohledu (teleport režim)
    local ident = Perms.Identifier(src)
    if ident and not Cameras.viewing[src] then
        local raw = GetResourceKvpString('return:' .. ident)
        if raw then
            local ok, pos = pcall(json.decode, raw)
            DeleteResourceKvp('return:' .. ident)
            if ok and type(pos) == 'table' and U.IsNum(pos.x) then
                TriggerClientEvent('cctv_system:client:restorePosition', src, pos)
            end
        end
    end
end)

RegisterNetEvent('cctv_system:server:cancelPlacement', function()
    Cameras.CancelPlacement(source)
end)

RegisterNetEvent('cctv_system:server:hit', function(id, weaponHash, ix, iy, iz)
    Cameras.Hit(source, id, weaponHash, ix, iy, iz)
end)

---------------------------------------------------------------------
-- Callbacky (klient -> server)
---------------------------------------------------------------------
lib.callback.register('cctv_system:beginPlacement', function(src, system, targetId, modelKey)
    local ok, res = Cameras.BeginPlacement(src, system, targetId, modelKey)
    if ok then return true, res end
    return false, errMsg(res)
end)

lib.callback.register('cctv_system:install', function(src, req)
    local ok, res = Cameras.Install(src, req)
    if ok then return true, res end
    return false, errMsg(res)
end)

lib.callback.register('cctv_system:getTablet', function(src, focusId)
    if not Cameras.RateOk(src, 'tablet') then return nil end
    local hasItem = Cameras.Inv.Count(src, Config.Items.tablet) >= 1
    if not hasItem and not (focusId and not Config.Tablet.requireItemForTarget) then
        Cameras.Deny(src, 'tablet_without_item')
        return nil, errMsg('no_tablet')
    end
    return Cameras.TabletPayload(src)
end)

lib.callback.register('cctv_system:createBusiness', function(src, name)
    local ok, res = Cameras.CreateBusiness(src, name)
    if ok then return true, res end
    return false, errMsg(res)
end)

lib.callback.register('cctv_system:view', function(src, id)
    local ok, res = Cameras.View(src, id)
    if ok then return true, res end
    return false, errMsg(res)
end)

lib.callback.register('cctv_system:leaveView', function(src)
    return Cameras.LeaveView(src)
end)

lib.callback.register('cctv_system:rename', function(src, id, name)
    local ok, err = Cameras.Rename(src, id, name)
    return ok, errMsg(err)
end)

lib.callback.register('cctv_system:setCategory', function(src, id, category)
    local ok, err = Cameras.SetCategory(src, id, category)
    return ok, errMsg(err)
end)

lib.callback.register('cctv_system:createCategory', function(src, system, businessId, name)
    local ok, err = Cameras.CreateCategory(src, system, businessId, name)
    return ok, errMsg(err)
end)

lib.callback.register('cctv_system:remove', function(src, id)
    local ok, err = Cameras.Remove(src, id)
    return ok, errMsg(err)
end)

lib.callback.register('cctv_system:beginRepair', function(src, id)
    local ok, res = Cameras.BeginRepair(src, id)
    if ok then return true, res end
    return false, errMsg(res)
end)

lib.callback.register('cctv_system:finishRepair', function(src, id)
    local ok, err = Cameras.FinishRepair(src, id)
    return ok, errMsg(err)
end)

lib.callback.register('cctv_system:members', function(src, businessId)
    local ok, res = Cameras.GetMembers(src, businessId)
    if ok then return true, res end
    return false, errMsg(res)
end)

lib.callback.register('cctv_system:addMember', function(src, businessId, targetId, perms)
    local ok, err = Cameras.AddMember(src, businessId, targetId, perms)
    return ok, errMsg(err)
end)

lib.callback.register('cctv_system:removeMember', function(src, businessId, identifier)
    local ok, err = Cameras.RemoveMember(src, businessId, identifier)
    return ok, errMsg(err)
end)

lib.callback.register('cctv_system:setMemberPerms', function(src, businessId, identifier, perms)
    local ok, err = Cameras.SetMemberPerms(src, businessId, identifier, perms)
    return ok, errMsg(err)
end)

---------------------------------------------------------------------
-- Exporty pro integraci business scriptů (pouze server)
---------------------------------------------------------------------
local function resolveIdentifier(v)
    if type(v) == 'number' then return Perms.Identifier(v) end
    if type(v) == 'string' and tonumber(v) and GetPlayerName(tonumber(v)) then return Perms.Identifier(tonumber(v)) end
    return type(v) == 'string' and v or nil
end

exports('RegisterBusiness', function(id, name, owner, cameraLimit, zone)
    local ident = resolveIdentifier(owner)
    if not ident then return false, 'invalid_owner' end
    local ok, err = Perms.RegisterBusiness(id, name, ident, cameraLimit, zone)
    if ok then Log.Event('business', nil, nil, { business = id, action = 'register', owner = ident }) end
    return ok, err
end)

exports('RemoveBusiness', function(id, removeCameras)
    if removeCameras ~= false then Cameras.RemoveBusinessCameras(id) end
    local ok = Perms.RemoveBusiness(id)
    if ok then Log.Event('business', nil, nil, { business = id, action = 'remove' }) end
    return ok
end)

exports('AddBusinessMember', function(id, player, perms, name)
    local ident = resolveIdentifier(player)
    if not ident then return false, 'invalid_player' end
    local ok, err = Perms.AddMember(id, ident, perms, name or (type(player) == 'number' and GetPlayerName(player)) or nil)
    if ok then Log.Event('permissions', nil, nil, { business = id, action = 'add_member', target = ident }) end
    return ok, err
end)

exports('RemoveBusinessMember', function(id, player)
    local ident = resolveIdentifier(player)
    return ident and Perms.RemoveMember(id, ident) or false
end)

exports('SetBusinessMemberPermissions', function(id, player, perms)
    local ident = resolveIdentifier(player)
    local m = ident and Perms.members[id] and Perms.members[id][ident]
    if not m then return false end
    return Perms.AddMember(id, ident, perms, m.name)
end)

exports('GetBusiness', function(id)
    local b = Perms.businesses[id]
    if not b then return nil end
    return { id = b.id, name = b.name, owner = b.owner, limit = b.limit, cameras = Cameras.counts.business[id] or 0 }
end)

exports('GetBusinessCameraCount', function(id) return Cameras.counts.business[id] or 0 end)
exports('GetIdentifier', function(src) return Perms.Identifier(src) end)
exports('GetCamera', function(id)
    local c = Cameras.list[tonumber(id)]
    if not c then return nil end
    return { id = c.id, system = c.system, name = c.name, status = c.status, business_id = c.business_id, department = c.department }
end)
exports('RemoveCamera', function(id) return Cameras.Remove(0, tonumber(id), true) end)

-- Serverové eventy (nelze je vyvolat z klienta – nejsou registrované jako net eventy)
AddEventHandler('cctv_system:registerBusiness', function(id, name, owner, cameraLimit, zone)
    exports['cctv_system']:RegisterBusiness(id, name, owner, cameraLimit, zone)
end)
AddEventHandler('cctv_system:addBusinessMember', function(id, player, perms, name)
    exports['cctv_system']:AddBusinessMember(id, player, perms, name)
end)
AddEventHandler('cctv_system:removeBusinessMember', function(id, player)
    exports['cctv_system']:RemoveBusinessMember(id, player)
end)

---------------------------------------------------------------------
-- Admin příkazy (konzole nebo ACE cctv_system.admin)
---------------------------------------------------------------------
local function isAdmin(src) return src == 0 or IsPlayerAceAllowed(src, 'cctv_system.admin') end
local function reply(src, msg)
    if src == 0 then print('[cctv_system] ' .. msg) else TriggerClientEvent('cctv_system:client:notify', src, msg, 'inform') end
end

-- /cctv_business_create <id> <serverId|identifier> <limit|-> <název...>
RegisterCommand('cctv_business_create', function(src, args)
    if not isAdmin(src) then return end
    local id, owner, limit = args[1], args[2], args[3]
    local name = table.concat(args, ' ', 4)
    if not id or not owner or name == '' then return reply(src, 'Použití: /cctv_business_create <id> <serverId|identifier> <limit|-> <název>') end
    local ok, err = exports['cctv_system']:RegisterBusiness(id, name, owner, tonumber(limit), nil)
    reply(src, ok and ('Business %s vytvořen/aktualizován.'):format(id) or ('Chyba: ' .. tostring(err)))
end, false)

RegisterCommand('cctv_business_delete', function(src, args)
    if not isAdmin(src) or not args[1] then return end
    reply(src, exports['cctv_system']:RemoveBusiness(args[1], true) and 'Business smazán (včetně kamer).' or 'Business nenalezen.')
end, false)

-- /cctv_business_member <add|remove> <businessId> <serverId|identifier>
RegisterCommand('cctv_business_member', function(src, args)
    if not isAdmin(src) then return end
    local action, id, target = args[1], args[2], args[3]
    if not action or not id or not target then return reply(src, 'Použití: /cctv_business_member <add|remove> <businessId> <serverId|identifier>') end
    if action == 'add' then
        local ok, err = exports['cctv_system']:AddBusinessMember(id, tonumber(target) or target, nil, nil)
        reply(src, ok and 'Člen přidán.' or ('Chyba: ' .. tostring(err)))
    elseif action == 'remove' then
        reply(src, exports['cctv_system']:RemoveBusinessMember(id, tonumber(target) or target) and 'Člen odebrán.' or 'Člen nenalezen.')
    end
end, false)

RegisterCommand('cctv_camera_remove', function(src, args)
    if not isAdmin(src) or not args[1] then return end
    local ok, err = Cameras.Remove(src, tonumber(args[1]), true)
    reply(src, ok and 'Kamera odstraněna.' or ('Chyba: ' .. tostring(err)))
end, false)

RegisterCommand('cctv_camera_info', function(src, args)
    if not isAdmin(src) or not args[1] then return end
    local c = Cameras.list[tonumber(args[1])]
    if not c then return reply(src, 'Kamera nenalezena.') end
    reply(src, ('#%d %s | %s | %s | stav %s (%d HP) | %s'):format(c.id, c.name, c.system, c.business_id or c.department or '-', c.status, c.health, c.installer))
end, false)
