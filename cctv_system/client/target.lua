-- ox_target na fyzických kamerách (jen zobrazení – oprávnění vždy ověřuje server)
local models = {}
for _, list in pairs(Config.Models) do
    for _, m in ipairs(list) do models[#models + 1] = m.model end
end

local function camId(entity)
    local ok, id = pcall(function() return Entity(entity).state.cctvId end)
    return ok and id or nil
end

local function hasTablet()
    if not Config.Target.viewRequiresTablet then return true end
    return (exports.ox_inventory:Search('count', Config.Items.tablet) or 0) > 0
end

exports.ox_target:addModel(models, {
    {
        name = 'cctv_view', icon = 'fa-solid fa-video', label = U.L('target_view'), distance = Config.Target.distance,
        canInteract = function(entity)
            local id = camId(entity)
            return id ~= nil and Client.Can(id, 'view') and hasTablet() and not Client.viewing
        end,
        onSelect = function(data)
            local id = camId(data.entity)
            if id then CameraView.Start(id, false) end
        end,
    },
    {
        name = 'cctv_manage', icon = 'fa-solid fa-gear', label = U.L('target_manage'), distance = Config.Target.distance,
        canInteract = function(entity)
            local id = camId(entity)
            if not id or Client.viewing then return false end
            return Client.Can(id, 'rename') or Client.Can(id, 'remove') or Client.Can(id, 'repair') or Client.Can(id, 'category')
        end,
        onSelect = function(data)
            local id = camId(data.entity)
            if id then Tablet.Open(id) end
        end,
    },
    {
        name = 'cctv_repair', icon = 'fa-solid fa-screwdriver-wrench', label = U.L('target_repair'), distance = Config.Target.distance,
        canInteract = function(entity)
            local id = camId(entity)
            if not id or Client.viewing then return false end
            local status = Entity(entity).state.cctvStatus
            return Client.Can(id, 'repair') and status ~= nil and status ~= 'ok'
        end,
        onSelect = function(data)
            local id = camId(data.entity)
            if id then Tablet.Repair(id) end
        end,
    },
})
