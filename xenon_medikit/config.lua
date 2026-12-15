Config = {}

-- Názvy itemů (musí odpovídat items.lua v ox_inventory – viz složka install/)
Config.Items = { medikit = 'medikit', bandage = 'bandage', lifepack = 'lifepack' }

-- Stash uvnitř medikitu (jde do něj dát jen bandage a lifepack)
Config.Slots = 10
Config.MaxWeight = 5000           -- gramy

-- Obsah nového medikitu (naplní se při prvním vzetí do ruky)
Config.DefaultContents = { bandage = 10, lifepack = 1 }

Config.ShowHelp = false           -- nápověda vlevo nahoře (false = skrytá)

-- Prop a pozice v ruce
Config.Prop = 'xm_prop_x17_bag_med_01a'
Config.Hand = { bone = 57005, pos = vec3(0.38, 0.03, -0.04), rot = vec3(-10.0, 280.0, 90.0) }

Config.InteractDistance = 2.0
Config.MaxPlaceDistance = 3.0

-- Bandage / Lifepack
Config.Bandage  = { time = 6000,  heal = 20,  stopBleed = true }
Config.Lifepack = {
    time = 14000, heal = 100, stopBleed = true,
    reviveOnly = true,    -- lifepack jen OŽIVUJE (neléčí); lze použít jen na zraněného hráče (vyžaduje xenon_ems)
    revive = true,
    reviveHealth = 150,   -- zdraví po oživení
}
-- Jak se oživuje: 'auto' = podle běžícího scriptu, nebo 'xenon_ems' | 'esx_ambulancejob' | 'wasabi' | 'ars' | 'qbx' | 'native' | 'custom'
Config.Revive = {
    method = 'auto',
    customEvent = nil,    -- pro method='custom': název CLIENT eventu, který se zavolá na oživovaném hráči (dostane health)
}
-- Hráč je "mrtvý", když je jeho ped mrtvý, nebo má některý z těchto statebagů (death systémy) – zdraví (HP) se nehodnotí
Config.DownedStates = { 'xemsDown', 'isDead', 'dead', 'isdead', 'is_dead' }
Config.Debug = true       -- výpisy do serverové konzole a F8 (po odladění dej false)
Config.TreatOthersDistance = 2.0

-- Krvácení
Config.Bleed = {
    active = false,    -- krvácení (false = vypnuto)
    damageThreshold = 18,
    tick = 5000,
    damagePerTick = 2,
    minHealth = 110,
}

Config.Anim = {
    self  = { 'amb@medic@standing@kneel@base', 'base' },
    other = { 'amb@medic@standing@tendtodead@idle_a', 'idle_a' },
}

-- klávesy v režimu pokládání (hlavní ovládání jde přebindovat v nastavení FiveM)
Config.Keys = { confirm = 38, cancel = 177, rotate = 44 } -- E, BACKSPACE, Q

Config.Lang = {
    holdHelp   = '~INPUT_PICKUP~ Otevřít medikit\n~INPUT_DETONATE~ Položit\n~INPUT_FRONTEND_RRIGHT~ Schovat',
    placeHelp  = '[E] Položit zde    [Q] Otočit    [Backspace] Zrušit',
    targetOpen = 'Otevřít medikit',
    targetPick = 'Zvednout medikit',
    noRoom     = 'Nemáš místo v inventáři.',
    noItem     = 'Tohle nemáš.',
    notHeld    = 'Medikit nedržíš (nebo nejsi poblíž).',
    useBandage = 'Ovazuješ ránu...',
    useLife    = 'Používáš lifepack...',
    treated    = 'Byl jsi ošetřen.',
    bleedStart = 'Krvácíš! Použij obvaz.',
    bleedStop  = 'Krvácení zastaveno.',
    cancelled  = 'Přerušeno.',
    needDowned = 'Lifepack slouží k oživení – zraněný hráč musí být poblíž.',
    onlyMedical = 'Do medikitu patří jen bandage a lifepack.',
}
