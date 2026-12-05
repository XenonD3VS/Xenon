-- ============================================================================
--  Inventory items (ox_inventory client exports – same names as advanced_phone)
--    phone / phone_pro -> exports.advanced_phone:usePhone
--    phone_sim         -> exports.advanced_phone:useSim
--    powerbank         -> exports.advanced_phone:usePowerbank
-- ============================================================================

-- GTA / ox_lib notification (the phone itself may be closed)
function Phone.GameNotify(text, kind)
    if GetResourceState('ox_lib') == 'started' then
        TriggerEvent('ox_lib:notify', { description = text, type = kind or 'inform' })
        return
    end
    if GetResourceState('es_extended') == 'started' then
        TriggerEvent('esx:showNotification', text, kind)
        return
    end
    BeginTextCommandThefeedPost('STRING')
    AddTextComponentSubstringPlayerName(text)
    EndTextCommandThefeedPostTicker(false, true)
end

local function slotOf(slot)
    if type(slot) == 'table' then return slot.slot end
    return tonumber(slot)
end

exports('usePhone', function(data, slot)
    Phone.Toggle()
end)

exports('useSim', function(data, slot)
    if not Phone.loaded then return end
    local res = Phone.Await('phone:useSim', { slot = slotOf(slot) })
    if res and res.number then
        Phone.GameNotify(L('sim_inserted', XPhone.FormatNumber(res.number)), 'success')
    else
        Phone.GameNotify(res and res.error == 'no_phone' and L('no_phone') or L('sim_failed'), 'error')
    end
end)

local charging = false
exports('usePowerbank', function(data, slot)
    if charging or not Phone.loaded then return end
    charging = true
    local duration = tonumber(Config.Item.PowerbankTime) or 4000
    local done = true
    if GetResourceState('ox_lib') == 'started' then
        local ok, res = pcall(function()
            return exports.ox_lib:progressCircle({
                duration = duration, label = L('powerbank_label'), position = 'bottom',
                canCancel = true, disable = { combat = true },
            })
        end)
        if ok then done = res == true else Wait(duration) end
    else
        Wait(duration)
    end
    if done then
        local res = Phone.Await('phone:usePowerbank', { slot = slotOf(slot) })
        if res and res.battery then
            Phone.SetBattery(res.battery)
            Phone.GameNotify(L('powerbank_used'), 'success')
        else
            Phone.GameNotify(res and res.error == 'no_phone' and L('no_phone') or res and res.error == 'battery_disabled' and L('powerbank_not_needed') or L('powerbank_failed'), 'error')
        end
    end
    charging = false
end)
