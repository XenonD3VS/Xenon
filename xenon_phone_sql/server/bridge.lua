-- ============================================================================
--  BRIDGE – napojení na framework / inventář
--  Standalone verze funguje bez úprav. Pokud chceš telefon propojit s ESX, QB,
--  ox_inventory apod., uprav funkce níže. Nic jiného měnit nemusíš.
-- ============================================================================

Bridge = {}

-- unikátní identifikátor hráče (pro multichar si sem dej ID postavy)
function Bridge.GetIdentifier(src)
    local id = GetPlayerIdentifierByType(src, 'license2') or GetPlayerIdentifierByType(src, 'license')
    if not id then
        for _, v in ipairs(GetPlayerIdentifiers(src)) do
            if not v:find('^ip:') then id = v break end
        end
    end
    return id
end

-- výchozí jméno (hráč si ho může změnit v Nastavení)
function Bridge.GetName(src)
    return GetPlayerName(src) or ('Player ' .. src)
end

-- má hráč u sebe telefon? (jen když Config.Item.Require = true)
function Bridge.HasPhoneItem(src)
    if not Config.Item.Require then return true end
    if GetResourceState('ox_inventory') == 'started' then
        return (exports.ox_inventory:Search(src, 'count', Config.Item.Name) or 0) > 0
    end
    if GetResourceState('qs-inventory') == 'started' then
        return (exports['qs-inventory']:GetItemTotalAmount(src, Config.Item.Name) or 0) > 0
    end
    return true
end

-- je hráč zaměstnancem firmy? (Config.Companies)
function Bridge.IsEmployee(src, companyId)
    return IsPlayerAceAllowed(src, 'xphone.company.' .. companyId)
end

-- ---------------------------------------------------------------- peníze
-- Standalone: peníze jsou uložené přímo v telefonu (sloupec balance).
-- Pro framework vrať / uprav peníze v bance hráče. `number` je číslo telefonu,
-- `src` je server id (nil když je hráč offline).

function Bridge.GetBalance(number, src)
    local row = DB.FindOne('phone_phones', { number = number })
    return row and row.balance or 0
end

function Bridge.AddMoney(number, src, amount, reason)
    return DB.Update('phone_phones', { number = number }, { balance = DB.INC(amount) }) > 0
end

function Bridge.RemoveMoney(number, src, amount, reason)
    local balance = Bridge.GetBalance(number, src)
    if balance < amount then return false end
    return DB.Update('phone_phones', { number = number }, { balance = DB.INC(-amount) }) > 0
end
