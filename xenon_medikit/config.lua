Config = {}

Config.Inventory = 'esx'          -- 'esx' (standardní ESX inventář) | 'ox' (ox_inventory)

-- Názvy itemů v inventáři
Config.Items = { medikit = 'medikit', bandage = 'bandage', lifepack = 'lifepack' }

-- Kapacita medikitu (kolik čeho se vejde dovnitř)
Config.Capacity = { bandage = 20, lifepack = 4 }

-- Propy a pozice v ruce (uprav podle svého vkusu)
Config.Prop = 'xm_prop_x17_bag_med_01a'
Config.Hand = { bone = 57005, pos = vec3(0.38, 0.03, -0.04), rot = vec3(-10.0, 280.0, 90.0) }

Config.InteractDistance = 2.0     -- otevření / zvednutí položeného medikitu
Config.MaxPlaceDistance = 3.0

-- Bandage
Config.Bandage = { time = 6000, heal = 20, stopBleed = true }
-- Lifepack (velká lékárnička)
Config.Lifepack = { time = 14000, heal = 100, stopBleed = true, minHealthToUse = 0 }
Config.TreatOthersDistance = 2.0  -- dosah pro ošetření jiného hráče (použij item vedle něj)

-- Krvácení
Config.Bleed = {
    enabled = true,
    damageThreshold = 18,   -- jednorázový úbytek HP, od kterého začne krvácet
    tick = 5000,            -- ms
    damagePerTick = 2,
    minHealth = 110,        -- krvácení nezabije (zůstane na min HP)
}

Config.Anim = {
    self  = { 'amb@medic@standing@kneel@base', 'base' },
    other = { 'amb@medic@standing@tendtodead@idle_a', 'idle_a' },
}

-- Ovládání jde přebindovat v nastavení FiveM (Klávesové zkratky → FiveM → Medikit). Níže jen klávesy v režimu pokládání.
Config.Keys = { open = 38, place = 47, stow = 177, confirm = 38, cancel = 177, rotL = 44, rotR = 38 } -- E, G, BACKSPACE, Q

Config.Lang = {
    holdHelp   = '~INPUT_PICKUP~ Otevřít medikit\n~INPUT_DETONATE~ Položit\n~INPUT_FRONTEND_RRIGHT~ Schovat do inventáře',
    boxHelp    = '~INPUT_PICKUP~ Otevřít medikit\n~INPUT_DETONATE~ Zvednout',
    placeHelp  = '~INPUT_PICKUP~ Položit zde   ~INPUT_FRONTEND_RRIGHT~ Zrušit\n~INPUT_COVER~ Otočit',
    noRoom     = 'Nemáš místo v inventáři.',
    full       = 'Medikit je plný.',
    empty      = 'Tohle v medikitu není.',
    noItem     = 'Tohle nemáš.',
    holding    = 'Už držíš medikit.',
    useBandage = 'Ovazuješ ránu...',
    useLife    = 'Používáš lifepack...',
    treated    = 'Byl jsi ošetřen.',
    bleedStart = 'Krvácíš! Použij obvaz.',
    bleedStop  = 'Krvácení zastaveno.',
    cancelled  = 'Přerušeno.',
}
