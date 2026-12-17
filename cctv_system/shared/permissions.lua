-- Sdílené definice oprávnění (klíče a bitové příznaky)
SP = SP or {}

SP.BusinessPermissions = { 'view', 'install', 'rename', 'remove', 'repair', 'category', 'manage_perms' }
SP.PolicePermissions   = { 'view', 'install', 'rename', 'remove', 'repair', 'category', 'viewBusiness' }

-- Akce prováděné nad konkrétní kamerou (pro bitovou masku v mapě přístupu)
SP.CameraActions = { 'view', 'rename', 'remove', 'repair', 'category' }
SP.Bit = { view = 1, rename = 2, remove = 4, repair = 8, category = 16 }

function SP.Pack(can)
    local mask = 0
    for action, bit in pairs(SP.Bit) do
        if can[action] then mask = mask | bit end
    end
    return mask
end

function SP.Has(mask, action)
    local bit = SP.Bit[action]
    return bit ~= nil and mask ~= nil and (mask & bit) ~= 0
end

function SP.IsBusinessPermission(key)
    for _, k in ipairs(SP.BusinessPermissions) do if k == key then return true end end
    return false
end

SP.Status = { OK = 'ok', DAMAGED = 'damaged', DESTROYED = 'destroyed' }
