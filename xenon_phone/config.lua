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

--[[ PŘEDMĚT ]]---------------------------------------------------------------
-- Standalone verze předmět nevyžaduje. Pokud používáš ox_inventory / qs / vlastní inventář,
-- zapni Require a uprav funkci Bridge.HasPhoneItem v server/bridge.lua
Config.Item = {
    Require = false,
    Name = 'phone',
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

--[[ BATERIE ]]---------------------------------------------------------------
Config.Battery = {
    Enabled = true,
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

--[[ PENĚŽENKA ]]-------------------------------------------------------------
-- Standalone: telefon má vlastní bankovní účet. Pro napojení na framework uprav server/bridge.lua
Config.Wallet = {
    StartingBalance = 2500,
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

--[[ FIRMY / SLUŽBY ]]--------------------------------------------------------
-- Zaměstnanec = hráč s ACE oprávněním 'xphone.company.<id>' (např. add_ace group.police xphone.company.police allow)
-- nebo si funkci Bridge.IsEmployee upravíš pro svůj framework.
Config.Companies = {
    {
        id = 'police', name = 'LSPD', description = 'Policie Los Santos', number = '158',
        color = '#2f6bff', icon = 'shield', canCall = true, canMessage = true,
        location = vector3(441.2, -981.9, 30.7),
    },
    {
        id = 'ambulance', name = 'EMS', description = 'Záchranná služba', number = '155',
        color = '#ff3b30', icon = 'cross', canCall = true, canMessage = true,
        location = vector3(298.6, -584.5, 43.3),
    },
    {
        id = 'mechanic', name = 'LS Customs', description = 'Odtahovka a servis', number = '1230',
        color = '#ff9500', icon = 'wrench', canCall = true, canMessage = true,
        location = vector3(-337.4, -136.9, 39.0),
    },
    {
        id = 'taxi', name = 'Downtown Cab', description = 'Taxi po celém městě', number = '1240',
        color = '#ffcc00', icon = 'car', canCall = true, canMessage = true,
        location = vector3(903.9, -173.6, 74.1),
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
