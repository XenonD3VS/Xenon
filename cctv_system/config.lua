--[[
    cctv_system – konfigurace
    Autor: XenonD3VS
    Pozn.: tento soubor je sdílený (čte ho i klient). Žádná tajemství (webhook apod.) sem nepatří.
]]

Config = {}

Config.Locale = 'cs'          -- 'cs' | 'en' (další jazyk přidáš do složky locales/)
Config.Debug  = false         -- výpisy do konzole

-- Jak se identifikují hráči v databázi ('license' | 'license2' | 'fivem' | 'discord' | 'steam')
Config.Identifier = 'license'

---------------------------------------------------------------------
-- ITEMY (ox_inventory)  – definice najdeš v README.md
---------------------------------------------------------------------
Config.Items = {
    business = 'xenon_cctv_business',   -- instalace business kamery
    police   = 'xenon_cctv_police',     -- instalace policejní kamery
    tablet   = 'xenon_cctv_tablet',     -- JEDEN univerzální tablet
}

Config.Tablet = {
    requireItemForTarget = false,       -- false = "Spravovat kameru" přes ox_target funguje i bez tabletu v inventáři
    prop = 'prop_cs_tablet',
    animDict = 'amb@code_human_in_bus_passenger_idles@female@tablet@base',
    animName = 'base',
    bone = 28422,
    offset = vec3(0.0, 0.0, 0.0),
    rotation = vec3(0.0, 0.0, 0.0),
}

---------------------------------------------------------------------
-- MODELY KAMER
--  type: 'STATIC' | 'ROTATABLE' | '360'   (nastavení typů níže v Config.CameraTypes)
--  view.offset: pozice "objektivu" vůči objektu (lokální souřadnice)
--  view.yaw / view.pitch: natočení pohledu vůči objektu (stupně) – laděním přizpůsobíš model
---------------------------------------------------------------------
Config.Models = {
    business = {
        { key = 'dome',   label = 'Dome kamera',     model = 'prop_cctv_cam_01a', type = 'ROTATABLE', view = { offset = vec3(0.0, 0.25, -0.1), yaw = 0.0, pitch = -10.0 } },
        { key = 'bullet', label = 'Bullet kamera',   model = 'prop_cctv_cam_01b', type = 'STATIC',    view = { offset = vec3(0.0, 0.25, -0.1), yaw = 0.0, pitch = -10.0 } },
        { key = 'corner', label = 'Rohová kamera',   model = 'prop_cctv_cam_02a', type = 'ROTATABLE', view = { offset = vec3(0.0, 0.25, -0.1), yaw = 0.0, pitch = -10.0 } },
    },
    police = {
        { key = 'pole',   label = 'Policejní kamera',   model = 'prop_cctv_cam_03a', type = 'ROTATABLE', view = { offset = vec3(0.0, 0.25, -0.1), yaw = 0.0, pitch = -10.0 } },
        { key = 'ptz',    label = 'PTZ 360° kamera',    model = 'prop_cctv_cam_04a', type = '360',       view = { offset = vec3(0.0, 0.0, -0.25), yaw = 0.0, pitch = -15.0 } },
        { key = 'static', label = 'Pevná kamera',       model = 'prop_cctv_cam_05a', type = 'STATIC',    view = { offset = vec3(0.0, 0.25, -0.1), yaw = 0.0, pitch = -10.0 } },
    },
}

Config.CameraTypes = {
    STATIC = {
        canPan = false, canTilt = false, canZoom = false,
        fovDefault = 50.0,
    },
    ROTATABLE = {
        canPan = true, canTilt = true, canZoom = true,
        panLimit = 70.0,            -- ± stupňů od základního směru
        tiltUp = 25.0, tiltDown = 45.0,
        fovMin = 15.0, fovMax = 60.0, fovDefault = 50.0,
        panSpeed = 35.0, tiltSpeed = 25.0, zoomSpeed = 30.0,   -- stupňů / s
    },
    ['360'] = {
        canPan = true, canTilt = true, canZoom = true,
        fullRotation = true,        -- neomezené otáčení
        tiltUp = 20.0, tiltDown = 60.0,
        fovMin = 10.0, fovMax = 65.0, fovDefault = 50.0,
        panSpeed = 55.0, tiltSpeed = 30.0, zoomSpeed = 35.0,
    },
}

---------------------------------------------------------------------
-- INSTALACE (placement)
---------------------------------------------------------------------
Config.Placement = {
    maxAimDistance = 12.0,          -- jak daleko od hráče lze mířit
    serverMaxPlayerDistance = 18.0, -- server odmítne pozici dál než X m od hráče
    sessionTimeout = 600,           -- s – po této době se instalační session ruší
    minCameraSpacing = 0.35,        -- min. vzdálenost mezi kamerami
    surfaceOffset = 0.03,           -- odsazení od povrchu
    previewAlpha = 160,
    gizmoRadius = 0.35,
    -- rychlosti
    moveSpeed = { normal = 0.5, fast = 2.0, fine = 0.08 },     -- m / s
    rotateStep = { normal = 2.0, fast = 10.0, fine = 0.5 },    -- stupňů na krok kolečka
    -- zakázané oblasti { coords = vec3, radius = m, label = '' }
    blockedZones = {
        -- { coords = vec3(0.0, 0.0, 0.0), radius = 25.0, label = 'Příklad' },
    },
    -- ovládání (kódy kláves FiveM)
    controls = {
        confirm = 191,      -- ENTER
        cancel = 177,       -- BACKSPACE
        lockToggle = 73,    -- X
        axisYaw = 157,      -- 1
        axisPitch = 158,    -- 2
        axisRoll = 160,     -- 3
        resetRotation = 45, -- R
        rotateUp = 15,      -- kolečko nahoru
        rotateDown = 14,    -- kolečko dolů
        forward = 172, back = 173, left = 174, right = 175,    -- šipky
        up = 10, down = 11,                                    -- PageUp / PageDown
        fast = 21,          -- SHIFT
        fine = 36,          -- CTRL
    },
}

---------------------------------------------------------------------
-- POHLED KAMERY
---------------------------------------------------------------------
Config.View = {
    method = 'teleport',        -- 'teleport' (doporučeno: hráč je neviditelný u kamery, vidí auta/lidi) | 'focus'
    -- Pozn.: OneSync streamuje entity podle pozice hráče. Režim 'focus' proto ukáže dálku bez aut/lidí.
    invincible = true,          -- nesmrtelnost při pohledu (nutné u teleport režimu)
    exitOnDamage = true,        -- ukončit pohled, pokud hráč dostane zranění (focus režim)
    hideRadar = true,
    returnToTablet = true,      -- po opuštění kamery znovu otevřít tablet
    timecycle = 'scanline_cam_cheap', timecycleStrength = 0.9,
    allowNightVision = true,
    mouseLook = true,
    sensitivity = 1.0,
    mouseSensitivity = 40.0,
    smoothing = 9.0,
    fastMultiplier = 2.5, slowMultiplier = 0.35,
    loadSceneRadius = 60.0,
    controls = {
        panLeft = { 34, 174 }, panRight = { 35, 175 },         -- A/D, šipky
        tiltUp = { 32, 172 }, tiltDown = { 33, 173 },          -- W/S, šipky
        zoomIn = { 38, 241 }, zoomOut = { 44, 242 },           -- E/Q, kolečko
        exit = { 177, 200 },                                   -- BACKSPACE, ESC
        nightVision = 47,                                      -- G
        fast = 21, slow = 36,                                  -- SHIFT, CTRL
    },
}

---------------------------------------------------------------------
-- BUSINESS CCTV
---------------------------------------------------------------------
Config.Business = {
    defaultCameraLimit = 8,
    -- Hráč si může business vytvořit sám v tabletu (nemusíš nic registrovat ručně)
    selfCreate = { enabled = true, maxPerPlayer = 1 },
    enforceZone = false,        -- pokud má business definovanou zónu, kamery lze instalovat jen v ní
    remoteView = true,          -- false = pohled jen do viewRadius od kamery
    viewRadius = 250.0,
    allowCustomCategories = true,
    -- Výchozí oprávnění zaměstnance (lze přepsat per člen)
    defaultEmployeePermissions = {
        view = true, install = false, rename = false, remove = false,
        repair = true, category = false, manage_perms = false,
    },
    -- Majitel má vždy vše, pokud sem nic nepřidáš
    ownerPermissions = {
        view = true, install = true, rename = true, remove = true,
        repair = true, category = true, manage_perms = true,
    },
    -- Volitelná integrace externího business scriptu (viz README). Vrací seznam businessů hráče.
    -- function(source, identifier) return { { id = 'burgershot', name = 'Burger Shot', owner = true, permissions = { view = true }, cameraLimit = 10 } } end
    externalProvider = nil,
    categories = { 'interior', 'exterior', 'storage', 'parking', 'entrance', 'office' },
}

---------------------------------------------------------------------
-- POLICE CCTV
---------------------------------------------------------------------
Config.Police = {
    enabled = true,
    accessBusinessCameras = false,      -- policie vidí i business kamery (výchozí vypnuto)
    requireOnDuty = false,
    allowCustomCategories = true,
    categories = { 'city', 'highway', 'public', 'facility', 'other' },
    -- Oddělení: klíč = ID oddělení. job = název jobu ve tvém frameworku.
    -- grades = minimální grade pro danou akci (chybí akce = nedovoleno)
    -- sees = 'all' (všechny policejní kamery) | { 'lspd', 'lssd' } (jen vybraná oddělení)
    -- manageOwnOnly = true: úpravy/odstranění jen kamer vlastního oddělení
    -- cameraLimit = max. počet kamer oddělení (0 = bez limitu)
    departments = {
        lspd = { label = 'LSPD', job = 'police',   sees = 'all', manageOwnOnly = false, cameraLimit = 0,
                 grades = { view = 0, install = 2, rename = 2, remove = 3, repair = 1, category = 2, viewBusiness = 2 } },
        lssd = { label = 'LSSD', job = 'sheriff',  sees = 'all', manageOwnOnly = false, cameraLimit = 0,
                 grades = { view = 0, install = 2, rename = 2, remove = 3, repair = 1, category = 2, viewBusiness = 2 } },
        fib  = { label = 'FIB',  job = 'fib',      sees = 'all', manageOwnOnly = false, cameraLimit = 0,
                 grades = { view = 0, install = 1, rename = 1, remove = 2, repair = 1, category = 1, viewBusiness = 1 } },
    },
}

-- Poskytovatel jobu (standalone → vybereš adaptér):
-- 'esx' | 'qbcore' | 'qbox' | 'statebag' | 'ace' | 'custom'
Config.Framework = {
    jobProvider = 'esx',
    stateBagKey = 'job',                -- pro 'statebag': Player(src).state.job = { name = '', grade = 0, onduty = true }
    -- pro 'custom': function(source) return { name = 'police', grade = 2, onduty = true } end
    custom = nil,
    -- pro 'ace': přidej do server.cfg  add_ace group.police cctv_system.dept.lspd allow
    --                                  add_ace group.police cctv_system.dept.lspd.grade3 allow
}

---------------------------------------------------------------------
-- POŠKOZENÍ KAMER
---------------------------------------------------------------------
Config.Damage = {
    enabled = true,
    health = 100,
    damagedBelow = 50,              -- ≤ tohle HP = stav "damaged"
    maxReportDistance = 90.0,       -- server ignoruje hlášení z větší vzdálenosti
    impactTolerance = 2.5,          -- max. vzdálenost hlášeného zásahu od kamery
    reportsPerMinute = 40,
    -- poškození za zásah (název zbraně → HP)
    weapons = {
        WEAPON_PISTOL = 25, WEAPON_COMBATPISTOL = 25, WEAPON_PISTOL50 = 40, WEAPON_APPISTOL = 20,
        WEAPON_SMG = 20, WEAPON_ASSAULTSMG = 22, WEAPON_MICROSMG = 18,
        WEAPON_CARBINERIFLE = 35, WEAPON_ASSAULTRIFLE = 35, WEAPON_PUMPSHOTGUN = 50,
        WEAPON_SNIPERRIFLE = 100, WEAPON_HEAVYSNIPER = 100,
        -- chladné zbraně (útok na blízko)
        WEAPON_BAT = 20, WEAPON_CROWBAR = 25, WEAPON_HAMMER = 20, WEAPON_GOLFCLUB = 20,
    },
    meleeWeapons = { 'WEAPON_BAT', 'WEAPON_CROWBAR', 'WEAPON_HAMMER', 'WEAPON_GOLFCLUB' },
    meleeRange = 2.2,
    -- výbuchy (typ výbuchu GTA → poškození); server je ověřuje sám
    explosionRadius = 8.0,
    explosions = { [0] = 100, [1] = 100, [2] = 100, [3] = 100, [4] = 100, [5] = 100, [7] = 100 },
    destroyedPitch = 55.0,          -- zničená kamera "klesne" o tolik stupňů
    effects = true,                 -- jiskry u poškozených / zničených kamer
}

---------------------------------------------------------------------
-- OPRAVY, ODSTRANĚNÍ
---------------------------------------------------------------------
Config.Repair = {
    requireNearby = true, distance = 6.0,
    duration = 8000,
    requireItem = nil,              -- např. 'electronickit'; nil = bez itemu
    consumeItem = true,
    animDict = 'mini@repair', animName = 'fixing_a_ped',
}

Config.Remove = {
    requireNearby = true, distance = 6.0,
    returnItem = true,              -- po odstranění vrátí hráči item kamery
    returnItemIfDestroyed = false,
}

---------------------------------------------------------------------
-- OX_TARGET
---------------------------------------------------------------------
Config.Target = {
    distance = 5.0,
    viewRequiresTablet = false,
}

---------------------------------------------------------------------
-- LOGOVÁNÍ (Discord)
--  Webhook se nastavuje v server.cfg:  set cctv_system_webhook "https://discord.com/api/webhooks/..."
---------------------------------------------------------------------
Config.Logging = {
    enabled = true,
    username = 'CCTV System',
    avatar = nil,
    events = {
        install = true, remove = true, repair = true, destroyed = true, damaged = true,
        rename = true, category = true, permissions = true, unauthorized = true, business = true,
    },
    colors = {
        install = 3066993, remove = 15158332, repair = 3447003, destroyed = 10038562, damaged = 15105570,
        rename = 9807270, category = 9807270, permissions = 10181046, unauthorized = 16711680, business = 1752220,
    },
}

---------------------------------------------------------------------
-- OSTATNÍ
---------------------------------------------------------------------
Config.AccessRefreshInterval = 60       -- s – obnova mapy oprávnění pro ox_target (změny jobu apod.)
Config.NameLength = { min = 2, max = 40 }
Config.RateLimits = {                   -- ms
    install = 1500, remove = 1500, repair = 1000, rename = 800, category = 800,
    view = 600, tablet = 800, members = 800, use = 1500,
}
Config.MapBounds = 9000.0

-- Notifikace (klient). Můžeš nahradit vlastní: function(message, type) end
Config.Notify = nil
