-- ============================================================================
--  BRIDGE – napojení na framework / inventář
--  Standalone verze funguje bez úprav. Pokud chceš telefon propojit s ESX, QB,
--  ox_inventory apod., uprav funkce níže. Nic jiného měnit nemusíš.
-- ============================================================================

Bridge = {}

-- vyžaduje se předmět? (Config.Item.Require = true / false / 'auto')
function Bridge.ItemRequired()
    local r = Config.Item.Require
    if r == 'auto' then
        return GetResourceState('ox_inventory') == 'started' or GetResourceState('qs-inventory') == 'started'
    end
    return r == true
end

local function itemNames()
    local list = Config.Item.Names or {}
    if #list == 0 and Config.Item.Name then list = { Config.Item.Name } end
    return list
end

local function itemCount(src, name)
    if GetResourceState('ox_inventory') == 'started' then
        return exports.ox_inventory:Search(src, 'count', name) or 0
    end
    if GetResourceState('qs-inventory') == 'started' then
        return exports['qs-inventory']:GetItemTotalAmount(src, name) or 0
    end
    return nil
end

-- má hráč u sebe telefon?
function Bridge.HasPhoneItem(src)
    if not Bridge.ItemRequired() then return true end
    local unknown = true
    for _, name in ipairs(itemNames()) do
        local n = itemCount(src, name)
        if n ~= nil then unknown = false end
        if (n or 0) > 0 then return true end
    end
    return unknown   -- inventář, který neumíme přečíst: nepřekážet
end

-- ------------------------------------------------------------- framework
-- Joby se čtou z ESX / QBCore / Qbox, pokud běží (Config.Framework = 'auto').
-- Bez frameworku vrací GetJob nil a zaměstnance určuje ACE nebo najmutí v telefonu.

local FW, ESX, QB
local function framework()
    if FW ~= nil then return FW end
    local want = Config.Framework or 'auto'
    if want == 'standalone' then FW = false return FW end
    local function started(res) return GetResourceState(res) == 'started' end
    if (want == 'auto' or want == 'qbx') and started('qbx_core') then
        FW = 'qbx'
    elseif (want == 'auto' or want == 'qb') and started('qb-core') then
        local ok, obj = pcall(function() return exports['qb-core']:GetCoreObject() end)
        if ok and obj then FW, QB = 'qb', obj end
    elseif (want == 'auto' or want == 'esx') and started('es_extended') then
        local ok, obj = pcall(function() return exports.es_extended:getSharedObject() end)
        if ok and obj then FW, ESX = 'esx', obj end
    end
    if FW == nil then
        -- framework se ještě nespustil: zkusíme to znovu příště
        if want ~= 'auto' then print(('^3[' .. XPhone.Tag .. '] Config.Framework = %q, but it is not started^7'):format(want)) end
        return false
    end
    print(('^2[' .. XPhone.Tag .. '] framework: %s^7'):format(FW))
    return FW
end
Bridge.Framework = framework

local function fwPlayer(src)
    local fw = framework()
    if fw == 'qbx' then return exports.qbx_core:GetPlayer(src) end
    if fw == 'qb' then return QB.Functions.GetPlayer(src) end
    if fw == 'esx' then return ESX.GetPlayerFromId(src) end
end

-- odebere 1 kus předmětu (SIM karta, powerbanka); slot = slot z ox_inventory.
-- Vrací false, když hráč předmět nemá – bez inventáře se nic nedá „použít“ zadarmo.
function Bridge.RemoveItem(src, name, slot)
    if GetResourceState('ox_inventory') == 'started' then
        return exports.ox_inventory:RemoveItem(src, name, 1, nil, slot) == true
    end
    if GetResourceState('qs-inventory') == 'started' then
        if (exports['qs-inventory']:GetItemTotalAmount(src, name) or 0) < 1 then return false end
        return exports['qs-inventory']:RemoveItem(src, name, 1, slot) ~= false
    end
    local fw = framework()
    local player = fw and fwPlayer(src)
    if not player then return false end
    if fw == 'esx' then
        local item = player.getInventoryItem and player.getInventoryItem(name)
        if not item or (tonumber(item.count) or 0) < 1 then return false end
        player.removeInventoryItem(name, 1)
        return true
    end
    return player.Functions and player.Functions.RemoveItem and player.Functions.RemoveItem(name, 1, slot) == true or false
end

-- ------------------------------------------------------------ identita
-- S frameworkem patří telefon postavě (ESX identifier / QBCore citizenid),
-- takže multichar funguje a peníze jdou na správný účet.
-- Bez frameworku se použije license hráče.
function Bridge.GetIdentifier(src)
    local fw = framework()
    if fw then
        local player = fwPlayer(src)
        if not player then return nil end           -- postava ještě není načtená
        if fw == 'esx' then return player.identifier end
        return player.PlayerData and player.PlayerData.citizenid
    end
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
    local fw = framework()
    local player = fw and fwPlayer(src)
    if player then
        if fw == 'esx' then
            local ok, name = pcall(function() return player.getName() end)
            if ok and type(name) == 'string' and name ~= '' then return name end
        else
            local ci = player.PlayerData and player.PlayerData.charinfo
            if ci and ci.firstname then return (ci.firstname .. ' ' .. (ci.lastname or '')):gsub('%s+$', '') end
        end
    end
    return GetPlayerName(src) or ('Player ' .. src)
end

-- job hráče: { name, grade (číslo), gradeName, gradeLabel, isBoss, onDuty } nebo nil
function Bridge.GetJob(src)
    local fw = framework()
    if not fw then return nil end
    local player = fwPlayer(src)
    if not player then return nil end
    if fw == 'esx' then
        local j = player.job or (player.getJob and player.getJob())
        if not j then return nil end
        return { name = j.name, grade = tonumber(j.grade) or 0, gradeName = j.grade_name, gradeLabel = j.grade_label, isBoss = j.grade_name == 'boss' }
    end
    local j = player.PlayerData and player.PlayerData.job
    if not j then return nil end
    local g = type(j.grade) == 'table' and j.grade or { level = j.grade }
    return { name = j.name, grade = tonumber(g.level) or 0, gradeName = g.name, gradeLabel = g.name, isBoss = j.isboss == true, onDuty = j.onduty }
end

-- nastaví job online hráči (najmutí, propuštění = job 'unemployed', povýšení)
function Bridge.SetJob(src, job, grade)
    local fw = framework()
    local player = fw and fwPlayer(src)
    if not player then return false end
    if fw == 'esx' then player.setJob(job, grade) return true end
    if fw == 'qbx' then return exports.qbx_core:SetJob(src, job, grade) ~= false end
    return player.Functions.SetJob(job, grade) ~= false
end

-- služba ve frameworku (QBCore / Qbox ji mají, ESX ne)
function Bridge.SetDuty(src, value)
    local fw = framework()
    if fw == 'qbx' then exports.qbx_core:SetJobDuty(src, value) return end
    if fw == 'qb' then
        local player = QB.Functions.GetPlayer(src)
        if player then player.Functions.SetJobDuty(value) end
    end
end

-- hodnosti jobu ve frameworku: { { grade = 0, name = 'recruit', label = 'Kadet' }, ... } nebo nil
function Bridge.GetJobGrades(job)
    local fw = framework()
    local list = {}
    if fw == 'esx' then
        local jobs = ESX.GetJobs and ESX.GetJobs() or ESX.Jobs
        local j = jobs and jobs[job]
        if not j or not j.grades then return nil end
        for _, g in pairs(j.grades) do list[#list + 1] = { grade = tonumber(g.grade) or 0, name = g.name, label = g.label } end
    elseif fw == 'qb' or fw == 'qbx' then
        local jobs = fw == 'qbx' and exports.qbx_core:GetJobs() or QB.Shared.Jobs
        local j = jobs and jobs[job]
        if not j or not j.grades then return nil end
        for level, g in pairs(j.grades) do list[#list + 1] = { grade = tonumber(level) or 0, name = g.name, label = g.name, boss = g.isboss == true } end
    else
        return nil
    end
    table.sort(list, function(a, b) return a.grade < b.grade end)
    return list
end

-- ------------------------------------------------------- firemní účet
-- Standalone: zůstatek firmy je v tabulce phone_company_accounts.
-- S frameworkem sem můžeš napojit společný účet (esx_society, qb-management, Renewed-Banking…).

function Bridge.GetCompanyBalance(company)
    local row = DB.FindOne('phone_company_accounts', { company = company })
    return row and row.balance or 0
end

function Bridge.AddCompanyMoney(company, amount)
    if DB.Update('phone_company_accounts', { company = company }, { balance = DB.INC(amount) }) == 0 then
        DB.Insert('phone_company_accounts', { company = company, balance = amount })
    end
    return true
end

function Bridge.RemoveCompanyMoney(company, amount)
    if Bridge.GetCompanyBalance(company) < amount then return false end
    return DB.Update('phone_company_accounts', { company = company }, { balance = DB.INC(-amount) }) > 0
end

-- ---------------------------------------------------------------- peníze
-- Config.Wallet.Provider:
--   'auto'        – vel_banking, když běží; jinak banka frameworku (ESX / QBCore / Qbox);
--                   bez frameworku vlastní účet v telefonu
--   'vel_banking' – vždy vel_banking (exporty getBank / addBank / removeBank / addBankByIdentifier)
--   'framework'   – bankovní účet ESX / QBCore / Qbox
--   'phone'       – vlastní účet v telefonu (sloupec balance)
-- `number` je číslo telefonu, `src` server id (nil, když je hráč offline).

local warned = false
local function provider()
    local want = Config.Wallet.Provider or 'auto'
    if want == 'phone' then return 'phone' end
    if want ~= 'framework' and GetResourceState('vel_banking') == 'started' then return 'vel' end
    if want == 'vel_banking' and not warned then
        warned = true
        print('^3[' .. GetCurrentResourceName() .. '] Config.Wallet.Provider = vel_banking, but vel_banking is not started^7')
    end
    if framework() then return 'fw' end
    return 'phone'
end

local NAMES = { vel = 'vel_banking', fw = 'framework', phone = 'phone' }
function Bridge.BankProvider() return NAMES[provider()] end

-- popisek transakce: vel_banking má vlastní překládané kódy (@transfer_to|…), ostatní dostanou text
function Bridge.BankNote(key, arg)
    if provider() == 'vel' then return ('@%s|%s'):format(key, arg or '') end
    return L('bank_' .. key, arg or '')
end

local function reasonText(reason)
    if type(reason) ~= 'string' or reason == '' then return L('reason_phone') end
    if reason:sub(1, 1) == '@' then
        if provider() == 'vel' then return reason end
        local key, arg = reason:match('^@([%w_]+)|?(.*)$')
        return key and L('bank_' .. key, arg or '') or reason
    end
    local key = 'reason_' .. reason
    local text = L(key)
    return text ~= key and text or reason
end

local function sqlUpdate(query, params)
    if MySQL and MySQL.update and MySQL.update.await then return MySQL.update.await(query, params) end
    if GetResourceState('oxmysql') ~= 'started' then return 0 end
    local p = promise.new()
    exports.oxmysql:update(query, params, function(affected) p:resolve(affected) end)
    return Citizen.Await(p)
end

local function identifierOf(number)
    local row = number and DB.FindOne('phone_phones', { number = number })
    return row and row.identifier
end

local function phoneBalance(number)
    local row = DB.FindOne('phone_phones', { number = number })
    return row and row.balance or 0
end

local function fwBalance(player, fw)
    if fw == 'esx' then
        local acc = player.getAccount and player.getAccount('bank')
        return acc and tonumber(acc.money) or 0
    end
    return tonumber(player.PlayerData and player.PlayerData.money and player.PlayerData.money.bank) or 0
end

-- připsání offline hráči přímo v databázi frameworku
local function fwOffline(fw, identifier, amount)
    if fw == 'esx' then
        return (sqlUpdate("UPDATE users SET accounts = JSON_SET(accounts, '$.bank', COALESCE(JSON_EXTRACT(accounts, '$.bank'), 0) + ?) WHERE identifier = ?", { amount, identifier }) or 0) > 0
    end
    return (sqlUpdate("UPDATE players SET money = JSON_SET(money, '$.bank', COALESCE(JSON_EXTRACT(money, '$.bank'), 0) + ?) WHERE citizenid = ?", { amount, identifier }) or 0) > 0
end

function Bridge.GetBalance(number, src)
    src = src or (number and Phone.numbers[number])
    local pv = provider()
    if pv == 'vel' and src then return tonumber(exports.vel_banking:getBank(src)) or 0 end
    if pv == 'fw' and src then
        local player = fwPlayer(src)
        if player then return fwBalance(player, framework()) end
        return 0
    end
    if pv ~= 'phone' then return 0 end
    return phoneBalance(number)
end

function Bridge.AddMoney(number, src, amount, reason)
    amount = math.floor(tonumber(amount) or 0)
    if amount <= 0 then return false end
    src = src or (number and Phone.numbers[number])
    local pv = provider()
    local text = reasonText(reason)
    if pv == 'vel' then
        if src then return exports.vel_banking:addBank(src, amount, text) == true end
        local identifier = identifierOf(number)
        if not identifier then return false end
        if exports.vel_banking:addBankByIdentifier(identifier, amount, text) == true then return true end
        -- postava ještě nemá profil ve vel_banking: připíše se do frameworku, vel_banking si ho převezme
        local fw = framework()
        return fw and fwOffline(fw, identifier, amount) or false
    end
    if pv == 'fw' then
        local fw = framework()
        local player = src and fwPlayer(src)
        if player then
            if fw == 'esx' then player.addAccountMoney('bank', amount, text) return true end
            return player.Functions.AddMoney('bank', amount, text) ~= false
        end
        local identifier = identifierOf(number)
        return identifier and fwOffline(fw, identifier, amount) or false
    end
    return DB.Update('phone_phones', { number = number }, { balance = DB.INC(amount) }) > 0
end

-- hotovost u sebe (jen s frameworkem, pro kartu „Hotovost“ v Peněžence)
function Bridge.GetCash(src)
    local fw = framework()
    local player = fw and src and fwPlayer(src)
    if not player then return nil end
    if fw == 'esx' then
        local acc = player.getAccount and player.getAccount('money')
        return acc and tonumber(acc.money) or (player.getMoney and tonumber(player.getMoney())) or 0
    end
    return tonumber(player.PlayerData and player.PlayerData.money and player.PlayerData.money.cash) or 0
end

-- vrací true jen když se platba povedla (účet nejde do mínusu)
function Bridge.RemoveMoney(number, src, amount, reason)
    amount = math.floor(tonumber(amount) or 0)
    if amount <= 0 then return false end
    src = src or (number and Phone.numbers[number])
    local pv = provider()
    local text = reasonText(reason)
    if pv == 'vel' then
        return src ~= nil and exports.vel_banking:removeBank(src, amount, text) == true
    end
    if pv == 'fw' then
        local fw = framework()
        local player = src and fwPlayer(src)
        if not player or fwBalance(player, fw) < amount then return false end
        if fw == 'esx' then player.removeAccountMoney('bank', amount, text) return true end
        return player.Functions.RemoveMoney('bank', amount, text) ~= false
    end
    if phoneBalance(number) < amount then return false end
    return DB.Update('phone_phones', { number = number }, { balance = DB.INC(-amount) }) > 0
end

-- vel_banking / framework se mění i mimo telefon: aplikace si zůstatek přečte znovu
AddEventHandler('esx:setAccountMoney', function(src, account)
    src = tonumber(src)
    if src and Phone.players[src] and (type(account) ~= 'table' or account.name == 'bank') then
        Phone.Push(src, 'wallet:update', { balance = Bridge.GetBalance(Phone.players[src].number, src) })
    end
end)
