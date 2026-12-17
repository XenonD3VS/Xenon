-- Klient: sdílený stav, notifikace, mapa oprávnění, sledování streamovaných kamer
Client = {
    access = {},      -- id kamery -> bitová maska oprávnění (jen kamery, ke kterým máš právo)
    streamed = {},    -- id kamery -> entita (jen kamery v dosahu streamování)
    viewing = false,
    placing = false,
    tabletOpen = false,
}

function Client.Notify(message, ntype)
    message = U.L(tostring(message or 'error_generic'))
    if Config.Notify then return Config.Notify(message, ntype or 'inform') end
    lib.notify({ title = 'CCTV', description = message, type = ntype or 'inform', position = 'top' })
end

RegisterNetEvent('cctv_system:client:notify', function(message, ntype) Client.Notify(message, ntype) end)

RegisterNetEvent('cctv_system:client:access', function(map)
    Client.access = map or {}
end)

function Client.Can(id, action)
    return SP.Has(Client.access[id], action)
end

-- Název ulice / lokace pro zobrazení
function Client.Location(x, y, z)
    local s1, s2 = GetStreetNameAtCoord(x, y, z)
    local street = GetStreetNameFromHashKey(s1)
    local cross = s2 ~= 0 and GetStreetNameFromHashKey(s2) or nil
    local zone = GetLabelText(GetNameOfZone(x, y, z))
    local loc = street ~= '' and street or zone
    if cross and cross ~= '' then loc = loc .. ' / ' .. cross end
    if zone and zone ~= 'NULL' and zone ~= '' and street ~= '' then loc = loc .. ' (' .. zone .. ')' end
    return loc
end

---------------------------------------------------------------------
-- Sledování streamovaných kamer (bez smyček – přes statebag handler)
---------------------------------------------------------------------
AddStateBagChangeHandler('cctvId', nil, function(bagName, _, value)
    if not value then return end
    CreateThread(function()
        local entity, tries = 0, 0
        while entity == 0 and tries < 60 do
            entity = GetEntityFromStateBagName(bagName)
            if entity == 0 then Wait(100) end
            tries = tries + 1
        end
        if entity ~= 0 and DoesEntityExist(entity) then
            Client.streamed[value] = entity
            TriggerEvent('cctv_system:internal:streamedIn', value, entity)
        end
    end)
end)

-- Odstranění zaniklých entit z cache (voláno ze systémů, které s nimi pracují)
function Client.GetStreamed(id)
    local e = Client.streamed[id]
    if e and not DoesEntityExist(e) then
        Client.streamed[id] = nil
        return nil
    end
    return e
end

---------------------------------------------------------------------
-- Připojení k serveru
---------------------------------------------------------------------
CreateThread(function()
    while not NetworkIsPlayerActive(PlayerId()) do Wait(500) end
    Wait(2500)
    TriggerServerEvent('cctv_system:server:ready')
end)

-- Návrat na původní pozici po pádu během pohledu (teleport režim)
RegisterNetEvent('cctv_system:client:restorePosition', function(pos)
    local ped = PlayerPedId()
    DoScreenFadeOut(300)
    Wait(350)
    SetEntityCoordsNoOffset(ped, pos.x, pos.y, pos.z, false, false, false)
    SetEntityHeading(ped, pos.h or 0.0)
    FreezeEntityPosition(ped, false)
    SetEntityVisible(ped, true, false)
    SetEntityCollision(ped, true, true)
    SetEntityInvincible(ped, false)
    DoScreenFadeIn(300)
end)

-- Pomocné vytvoření NUI zprávy
function Client.NUI(action, data)
    data = data or {}
    data.action = action
    if (action == 'camHud' and data.visible) or (action == 'placeHud' and data.visible) then data.strings = Client.UIStrings() end
    SendNUIMessage(data)
end

-- Překlady pro NUI
function Client.UIStrings()
    local loc = Locales[Config.Locale] or Locales.en
    return loc.ui or {}
end

exports('isViewingCamera', function() return Client.viewing end)
