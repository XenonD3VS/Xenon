--[[
    ██╗  ██╗███████╗███╗   ██╗ ██████╗ ███╗   ██╗    ██████╗ ██╗  ██╗ ██████╗ ███╗   ██╗███████╗
    ╚██╗██╔╝██╔════╝████╗  ██║██╔═══██╗████╗  ██║    ██╔══██╗██║  ██║██╔═══██╗████╗  ██║██╔════╝
     ╚███╔╝ █████╗  ██╔██╗ ██║██║   ██║██╔██╗ ██║    ██████╔╝███████║██║   ██║██╔██╗ ██║█████╗
     ██╔██╗ ██╔══╝  ██║╚██╗██║██║   ██║██║╚██╗██║    ██╔═══╝ ██╔══██║██║   ██║██║╚██╗██║██╔══╝
    ██╔╝ ██╗███████╗██║ ╚████║╚██████╔╝██║ ╚████║    ██║     ██║  ██║╚██████╔╝██║ ╚████║███████╗
    ╚═╝  ╚═╝╚══════╝╚═╝  ╚═══╝ ╚═════╝ ╚═╝  ╚═══╝    ╚═╝     ╚═╝  ╚═╝ ╚═════╝ ╚═╝  ╚═══╝╚══════╝

    Xenon Phone – standalone smartphone pro FiveM
    Vše, co je potřeba nastavit, je v tomto souboru. Tabulky / datové soubory se vytvoří samy.
]]

Config = {}

Config.Debug = false            -- vypisuje ladicí informace do konzole
Config.Locale = 'cs'            -- 'cs' nebo 'en' (texty v telefonu)
Config.DateLocale = 'cs-CZ'     -- formát datumu v UI (Intl.DateTimeFormat)
Config.Use24Hour = true         -- 24h formát času
Config.RealTime = true          -- true = reálný čas hráče, false = herní čas
Config.CityName = 'Los Santos'  -- město v aplikaci Počasí

--[[ ÚLOŽIŠTĚ ]]--------------------------------------------------------------
Config.Storage = {
    TablePrefix = 'xphone_',    -- (jen verze s DB) prefix tabulek – nekoliduje s tabulkami jiného telefonu (phone_*)
    SaveInterval = 30,          -- (jen verze bez DB) jak často se ukládají změněné soubory, v sekundách
    PrettyJson = false,         -- (jen verze bez DB) čitelné JSON soubory (větší velikost)
}

--[[ OVLÁDÁNÍ ]]--------------------------------------------------------------
Config.Keys = {
    Open = 'F1',                -- otevření / zavření telefonu (hráč si může změnit v nastavení FiveM)
    Focus = 'LMENU',            -- přepnutí kurzoru, když je telefon otevřený (Levý ALT)
}
Config.OpenCommand = 'phone'    -- příkaz pro otevření telefonu
Config.KeepInput = true         -- s otevřeným telefonem se dá chodit
Config.DisableOpenWhenDead = true

--[[ PŘEDMĚTY ]]--------------------------------------------------------------
-- Require: true = telefon jde otevřít jen s předmětem, false = bez předmětu,
--          'auto' = vyžaduje se, když běží ox_inventory nebo qs-inventory
-- Předměty pro ox_inventory (client export) jsou v README – stejné jako u advanced_phone:
--   phone / phone_pro -> advanced_phone.usePhone, phone_sim -> advanced_phone.useSim,
--   powerbank -> advanced_phone.usePowerbank
Config.Item = {
    Require = 'auto',
    Names = { 'phone', 'phone_pro' },   -- kterýkoliv z nich stačí
    Sim = 'phone_sim',                  -- SIM karta = nové telefonní číslo (spotřebuje se)
    Powerbank = 'powerbank',            -- nabije telefon na 100 % (spotřebuje se)
    PowerbankTime = 4000,               -- ms nabíjení
}

--[[ TELEFONNÍ ČÍSLA ]]-------------------------------------------------------
-- čísla se generují automaticky při prvním připojení hráče
Config.PhoneNumber = {
    Prefixes = { '601', '602', '603', '604', '605', '606', '607', '608', '702', '720', '721', '730', '731', '732', '734', '736', '739', '770', '773', '774', '775', '776', '777' },
    Length = 6,                 -- počet číslic za prefixem
    Format = '{3} {3} {3}',     -- jak se číslo zobrazuje (součet = délka prefixu + Length)
}

--[[ VZHLED ]]----------------------------------------------------------------
Config.FrameColor = 'titanium'  -- výchozí barva rámečku: titanium, black, white, blue, gold, purple, red, green
Config.AllowFrameColorChange = true
Config.DefaultWallpaper = 'aurora'
Config.DefaultDarkMode = true
Config.SetupScreen = true       -- při prvním spuštění se zobrazí průvodce nastavením ("Ahoj")

-- VELIKOST A POZICE TELEFONU NA OBRAZOVCE
Config.UI = {
    Size = 0.55,                -- výška telefonu jako podíl výšky obrazovky (0.55 = 55 %); menší číslo = menší telefon
    Right = 2.5,                -- odsazení od pravého okraje obrazovky (% šířky)
    Bottom = 2.5,               -- odsazení od spodního okraje obrazovky (% výšky)
    PlayerResize = true,        -- hráč si velikost doladí v Nastavení → Displej a jas → Velikost telefonu (70–130 %)
}

--[[ BATERIE ]]---------------------------------------------------------------
-- Enabled = false: telefon se nikdy nevybije, nic se neodečítá a stav baterie se nikde nezobrazuje
Config.Battery = {
    Enabled = false,
    DrainOpen = 40,             -- kolik sekund trvá ztráta 1 % při otevřeném telefonu
    DrainClosed = 150,          -- kolik sekund trvá ztráta 1 % při zavřeném telefonu
    LowPowerMultiplier = 2.0,   -- úsporný režim prodlužuje výdrž
    ChargeInVehicle = true,     -- telefon se nabíjí ve vozidle
    ChargeRate = 3,             -- kolik sekund trvá nabití 1 %
}

--[[ SIGNÁL ]]----------------------------------------------------------------
-- počet čárek signálu se počítá podle vzdálenosti od nejbližšího vysílače
Config.Signal = {
    Enabled = true,
    MinBars = 1,                -- minimum (0 = může vypadnout signál, nepůjde volat)
    Ranges = { [4] = 900.0, [3] = 1600.0, [2] = 2600.0, [1] = 4000.0 },
    Towers = {
        vector3(-1037.0, -2737.0, 20.0), vector3(215.0, -810.0, 30.0), vector3(-1377.0, -503.0, 33.0),
        vector3(1137.0, -982.0, 46.0),   vector3(-449.0, 6010.0, 31.0), vector3(1961.0, 3740.0, 32.0),
        vector3(-2205.0, 4283.0, 48.0),  vector3(2680.0, 1600.0, 24.0), vector3(-3092.0, 800.0, 20.0),
        vector3(756.0, 1272.0, 360.0),   vector3(1692.0, 4785.0, 42.0), vector3(-161.0, 6311.0, 31.0),
    },
}

--[[ HOVORY ]]----------------------------------------------------------------
Config.Voice = {
    System = 'auto',            -- 'auto', 'pma-voice', 'mumble-voip', 'saltychat', 'none'
}
Config.Calls = {
    RingTime = 30,              -- jak dlouho zvoní (s), pak je hovor zmeškaný
    HideNumberPrefix = '#31#',  -- vytočením #31# před číslem se skryje tvoje číslo
    NearbyRingDistance = 15.0,  -- do jaké vzdálenosti slyší vyzvánění okolní hráči (0 = vypnuto)
}

--[[ PENĚŽENKA / BANKA ]]------------------------------------------------------
-- Provider:
--   'auto'        – vel_banking, když běží; jinak banka frameworku (ESX / QBCore / Qbox);
--                   bez frameworku má telefon vlastní účet
--   'vel_banking' – vždy vel_banking (účty, výchozí účet, historie, přesuny mezi účty)
--   'framework'   – bankovní účet ESX / QBCore / Qbox
--   'phone'       – vlastní účet v telefonu
Config.Wallet = {
    Provider = 'auto',
    StartingBalance = 2500,     -- jen pro Provider 'phone' (vlastní účet v telefonu)
    MaxTransfer = 1000000,
    Currency = 'USD',           -- ISO kód pro formátování
    CardName = 'Xenon Bank',
}

--[[ E-MAIL ]]----------------------------------------------------------------
Config.Mail = {
    Domain = 'xenon.mail',
    AutoCreate = true,          -- adresa se vytvoří automaticky (jmeno.prijmeni@domena)
}

--[[ NAHRÁVÁNÍ FOTEK ]]-------------------------------------------------------
-- 'local'      = fotky se ukládají přímo na server (verze bez DB do data/media, verze s DB do tabulky). Funguje hned.
-- 'fivemanage' = upload na fivemanage.com (vyplň ApiKey)
-- 'custom'     = vlastní endpoint (multipart/form-data), URL se čte z JSON odpovědi podle ResponsePath
-- Fotky vždy nahrává server – ApiKey se nikdy neposílá hráčům do prohlížeče.
Config.Upload = {
    Method = 'local',
    ApiKey = '',
    CustomUrl = '',
    CustomField = 'file',
    ResponsePath = 'url',       -- např. 'data.url'
    Quality = 0.82,             -- kvalita JPEG/WEBP
    MaxWidth = 1080,            -- šířka uložené fotky
    MaxLocalKB = 900,           -- max. velikost jedné fotky (KB)
}
Config.AllowExternalImages = true -- hráči můžou vkládat obrázky přes URL (galerie, tapeta, profily)

--[[ FOTOAPARÁT ]]------------------------------------------------------------
Config.Camera = {
    -- Jak se do telefonu dostane obraz ze hry:
    --   'auto'       = zkusí přímý obraz hry v NUI; když nejde (modrá plocha), použije screenshot-basic
    --   'screenshot' = vždy přes screenshot-basic (spolehlivé, náhled má méně snímků za sekundu)
    --   'gameview'   = jen přímý obraz hry (nejplynulejší, ale ne každý klient FiveM ho umí)
    Preview = 'auto',
    PreviewFps = 10,            -- snímky za sekundu náhledu přes screenshot-basic (víc = plynulejší, ale náročnější)
    PreviewQuality = 0.3,       -- kvalita náhledu přes screenshot-basic (0.1–1)
    PhotoQuality = 0.92,        -- kvalita fotky ze screenshot-basic (0.1–1)
    DefaultFov = 55.0,
    MinFov = 12.0,
    MaxFov = 80.0,
    SelfieOffset = vector3(0.0, 0.7, 0.65),
    ShowControlsHint = true,
}

--[[ BAZAR / ŽLUTÉ STRÁNKY ]]-------------------------------------------------
Config.Ads = {
    PagesCost = 0,              -- cena za inzerát na Žlutých stránkách
    MarketCost = 0,             -- cena za inzerát v Bazaru
    MaxPerPlayer = 10,
    DeleteAfterHours = 24 * 7,  -- staré inzeráty se samy smažou (false = nikdy)
}

--[[ SOCIÁLNÍ SÍTĚ ]]---------------------------------------------------------
Config.Social = {
    ChirpMaxLength = 280,
    StoryHours = 24,
    NotifyFollowers = true,     -- sledující dostanou notifikaci o novém příspěvku
    -- ověřené účty: { app = { 'username', ... } } (lze i ingame příkazem /phoneverify)
    Verified = {
        chirp = { 'lspd', 'weazelnews' },
        pixly = { 'weazelnews' },
        vibe = {},
    },
}

--[[ FRAMEWORK ]]-------------------------------------------------------------
-- Telefon funguje úplně bez frameworku. Když na serveru běží ESX, QBCore nebo Qbox,
-- sám si z něj načte joby (zaměstnance firem, hodnosti, službu).
Config.Framework = 'auto'       -- 'auto', 'standalone', 'esx', 'qb', 'qbx'

--[[ SLUŽBY / FIRMY ]]--------------------------------------------------------
-- Kdo je zaměstnanec služby, se pozná automaticky. Stačí jedna z možností:
--   1) job z frameworku: pole `jobs` u služby (ESX / QBCore / Qbox),
--   2) ACE oprávnění:    add_ace group.police xphone.company.police allow
--   3) najmutí v telefonu: šéf v aplikaci Služby -> Práce -> Zaměstnanci -> Najmout
-- Šéf = hodnost z `bossRanks` (název nebo popisek), `boss` grade v ESX, `isboss` v QBCore,
-- nebo ACE:             add_ace group.police_boss xphone.boss.police allow
Config.ServiceSettings = {
    MessageOffline = true,          -- zprávu firmě jde poslat, i když nikdo nemá službu
    AllowAnonymous = true,          -- výchozí hodnota pro služby bez `allowAnonymous`
    SeeEmployees = 'everyone',      -- kdo vidí seznam zaměstnanců: 'everyone', 'employees' (jen kolegové), 'none' (jen šéf)
    ShowNumbers = true,             -- v seznamu zaměstnanců je vidět jejich telefonní číslo
    ShowOffline = true,             -- v seznamu jsou i zaměstnanci, kteří zrovna nejsou na serveru
    DutyOnJoin = true,              -- po připojení je zaměstnanec ve službě (ESX/QBCore: podle job.onDuty, když ho framework má)
    DefaultCallsDisabled = false,   -- zaměstnanci mají po připojení vypnutý příjem firemních hovorů
    DeleteConversations = true,     -- zaměstnanci smí mazat konverzace se zákazníky
    -- žádosti (tlačítko „Žádost“ – zpráva + poloha pro zaměstnance ve službě)
    Requests = true,
    RequireDuty = true,             -- žádosti dostávají jen zaměstnanci ve službě
    RequestTimeout = 900,           -- s, po jaké době žádost zmizí
    Cooldown = 30,                  -- s mezi žádostmi na stejnou službu
    Management = {
        Enabled = true,             -- šéf spravuje firmu přímo v telefonu
        Duty = true,                -- zaměstnanci si sami zapínají / vypínají službu
        Hire = true,                -- najmout (podle telefonního čísla)
        Fire = true,                -- propustit
        Promote = true,             -- povýšit / degradovat
        Deposit = true,             -- vložit peníze na firemní účet
        Withdraw = true,            -- vybrat peníze z firemního účtu
    },
}

-- sekce v aplikaci Služby (pořadí = pořadí v aplikaci)
Config.ServiceCategories = {
    { id = 'emergency', label = 'Státní složky' },
    { id = 'business',  label = 'Firmy a služby' },
}

-- klíč       = interní název (ACE xphone.company.<klíč>)
-- label      = název služby, number = číslo (smí obsahovat „/“, např. 911/1 – vytáčí se 9111)
-- jobs       = joby z frameworku, které ke službě patří (bez frameworku nevadí)
-- allowAnonymous = volání / žádost se skrytým číslem
-- presets    = rychlé volby ve formuláři žádosti
-- calls / sms / staff = false vypne volání, zprávy nebo seznam zaměstnanců
-- volitelně: description, address, location = vector3(...), grades (hodnosti bez frameworku),
--            bossRanks (hodnosti, které spravují firmu)
Config.Services = {
    police = {
        label = 'Policie', number = '911/1', color = '#0040dd', icon = 'shield',
        jobs = { 'police' }, allowAnonymous = true, category = 'emergency',
        description = 'Policejní oddělení Los Santos', address = 'Pillbox Hill',
        location = vector3(441.2, -981.9, 30.7),
        presets = { 'Krádež', 'Napadení', 'Dopravní nehoda', 'Podezřelá osoba', 'Střelba' },
        grades = { 'Kadet', 'Strážník', 'Seržant', 'Poručík', 'Kapitán', 'Náčelník' },
        bossRanks = { 'boss', 'Kapitán', 'Náčelník' },
    },
    ambulance = {
        label = 'Los Santos Emergency Services', number = '911/2', color = '#646261', icon = 'cross',
        jobs = { 'ambulance' }, allowAnonymous = false, category = 'emergency',
        description = 'Nemocnice a záchranná služba', address = 'Pillbox Hill',
        location = vector3(298.6, -584.5, 43.3),
        presets = { 'Bezvědomí', 'Zranění', 'Dopravní nehoda', 'Krvácení', 'Jiná zdravotní potíž' },
        bossRanks = { 'boss' },
    },
    fire = {
        label = 'Los Santos Fire Department', number = '911/3', color = '#ff453a', icon = 'fire',
        jobs = { 'fire' }, allowAnonymous = false, category = 'emergency',
        description = 'Hasičský záchranný sbor',
        presets = { 'Požáry', 'Zranění', 'Dopravní nehoda', 'První pomoc', 'Vyprosťování' },
        bossRanks = { 'boss' },
    },
    lsc = {
        label = 'Los Santos Customs', number = '1240', color = '#110072', icon = 'wrench',
        jobs = { 'lsc' }, allowAnonymous = false, category = 'business',
        description = 'Opravy, tuning a odtah vozidel', address = 'Burton',
        location = vector3(-347.3, -133.4, 39.0),
        presets = { 'Porucha vozidla', 'Odtah', 'Tuning' },
        bossRanks = { 'boss' },
    },
    bennys = {
        label = 'Benny´s Original Motorworks', number = '1241', color = '#ff9f0a', icon = 'wrench',
        jobs = { 'bennys' }, allowAnonymous = false, category = 'business',
        description = 'Úpravy a tuning vozidel', address = 'Strawberry',
        location = vector3(-205.7, -1312.7, 31.3),
        presets = { 'Porucha vozidla', 'Odtah', 'Tuning' },
        bossRanks = { 'boss' },
    },
    redline = {
        label = 'Redline Performance', number = '1242', color = '#c40404', icon = 'wrench',
        jobs = { 'redline' }, allowAnonymous = false, category = 'business',
        description = 'Výkonové úpravy a servis',
        presets = { 'Porucha vozidla', 'Odtah', 'Tuning' },
        bossRanks = { 'boss' },
    },
    redwood = {
        label = 'Redwood Cigarettes', number = '1250', color = '#b3261e', icon = 'cigarette',
        jobs = { 'redwood' }, allowAnonymous = false, category = 'business',
        description = 'Výroba a prodej tabákových výrobků',
        presets = { 'Objednávka zboží', 'Velkoodběr', 'Spolupráce', 'Nabídka práce' },
        bossRanks = { 'boss' },
    },
    taxi = {
        label = 'Taxi', number = '14014', color = '#ffd60a', icon = 'car',
        jobs = { 'taxi' }, allowAnonymous = false, category = 'business',
        description = 'Taxislužba po celém městě', address = 'Downtown Vinewood',
        location = vector3(903.9, -173.6, 74.1),
        presets = {},
        bossRanks = { 'boss' },
    },
}

--[[ KRYPTO ]]----------------------------------------------------------------
Config.Crypto = {
    Enabled = true,
    UpdateInterval = 5,         -- minuty mezi změnou ceny
    HistoryPoints = 48,
    Coins = {
        { id = 'btc', name = 'Bitcoin',  symbol = 'BTC', price = 64200.0, volatility = 2.2, color = '#f7931a' },
        { id = 'eth', name = 'Ethereum', symbol = 'ETH', price = 3150.0,  volatility = 2.8, color = '#627eea' },
        { id = 'sol', name = 'Solana',   symbol = 'SOL', price = 145.0,   volatility = 4.0, color = '#14f195' },
        { id = 'xnc', name = 'XenonCoin', symbol = 'XNC', price = 2.35,   volatility = 7.5, color = '#a259ff' },
        { id = 'doge', name = 'Dogecoin', symbol = 'DOGE', price = 0.16,  volatility = 6.0, color = '#c2a633' },
    },
}

--[[ HUDBA ]]-----------------------------------------------------------------
Config.Music = {
    Stations = {
        { name = 'Groove Salad', genre = 'Chillout', url = 'https://ice1.somafm.com/groovesalad-128-mp3', color = '#2fb37a' },
        { name = 'Lush', genre = 'Vocal / Electronica', url = 'https://ice1.somafm.com/lush-128-mp3', color = '#d6457a' },
        { name = 'Beat Blender', genre = 'Deep House', url = 'https://ice1.somafm.com/beatblender-128-mp3', color = '#6a5cff' },
        { name = 'Indie Pop Rocks', genre = 'Indie', url = 'https://ice1.somafm.com/indiepop-128-mp3', color = '#ff8a3d' },
        { name = 'Underground 80s', genre = 'Synthpop', url = 'https://ice1.somafm.com/u80s-128-mp3', color = '#00b4d8' },
        { name = 'Metal Detector', genre = 'Metal', url = 'https://ice1.somafm.com/metal-128-mp3', color = '#555b66' },
    },
}

--[[ MAPY ]]------------------------------------------------------------------
-- MapImage: pokud máš obrázek mapy (např. 8192x8192 atlas), vlož URL a hranice v herních souřadnicích
Config.Maps = {
    MapImage = false,           -- 'https://...' nebo false = stylizovaná mapa
    Bounds = { minX = -4140.0, maxX = 4560.0, minY = -4300.0, maxY = 8400.0 },
    Locations = {
        { name = 'Policejní stanice Mission Row', coords = vector3(441.2, -981.9, 30.7), icon = 'shield', color = '#2f6bff' },
        { name = 'Pillbox Hill nemocnice', coords = vector3(298.6, -584.5, 43.3), icon = 'cross', color = '#ff3b30' },
        { name = 'Legion Square', coords = vector3(195.2, -933.8, 30.7), icon = 'star', color = '#34c759' },
        { name = 'Letiště LSIA', coords = vector3(-1037.0, -2737.0, 20.2), icon = 'plane', color = '#5856d6' },
        { name = 'Vinewood Sign', coords = vector3(711.4, 1198.1, 348.5), icon = 'star', color = '#ff9500' },
        { name = 'Sandy Shores', coords = vector3(1961.6, 3740.4, 32.3), icon = 'pin', color = '#ff2d55' },
        { name = 'Paleto Bay', coords = vector3(-161.2, 6311.4, 31.4), icon = 'pin', color = '#ff2d55' },
        { name = 'Del Perro Pier', coords = vector3(-1850.0, -1231.0, 13.0), icon = 'star', color = '#00c7be' },
    },
}

--[[ APLIKACE ]]--------------------------------------------------------------
-- Default = předinstalované (nedají se odinstalovat). Store = ke stažení v App Store.
-- Pokud chceš aplikaci vypnout, smaž ji ze seznamu. Ace = jen hráči s tímto ACE ji uvidí.
Config.Apps = {
    Default = { 'phone', 'messages', 'camera', 'photos', 'settings', 'appstore', 'mail', 'wallet', 'clock', 'calculator', 'notes', 'weather', 'maps', 'services', 'music' },
    Store = { 'chirp', 'pixly', 'vibe', 'flame', 'pages', 'market', 'crypto', 'shadow' },
    Dock = { 'phone', 'messages', 'camera', 'music' },
    Ace = {
        -- shadow = 'xphone.app.shadow',
    },
    DownloadTime = 1800,        -- jak dlouho trvá "stahování" z App Store (ms)
}

--[[ NOTIFIKACE ]]------------------------------------------------------------
Config.Notifications = {
    Max = 60,                   -- max. uložených notifikací na hráče
    DeleteAfterHours = 72,
}

--[[ ADMIN ]]-----------------------------------------------------------------
Config.AdminAce = 'xphone.admin' -- add_ace group.admin xphone.admin allow
