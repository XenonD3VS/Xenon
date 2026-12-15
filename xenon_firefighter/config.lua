Config = {}

-- Vozidla, která jsou hasičská (model name)
Config.Trucks = { 'firetruk' }

-- ESX napojení
Config.UseESX = true                 -- false = bez frameworku, smí každý
Config.Jobs = { 'fire', 'firefighter' } -- názvy jobů, které smí hasit (uprav podle svého ESX)
Config.MinGrade = 0                  -- minimální grade

Config.Tank = 4000        -- litrů vody v nádrži
Config.Foam = 200         -- litrů pěny
Config.FoamRefill = 20    -- kolik litrů přidá "Doplnit kanystr"
Config.MaxPressure = 250  -- PSI
Config.DefaultPressure = 180
Config.IdleRpm, Config.WorkRpm = 900, 2060

-- Hadice
Config.HoseSizes = {
    { id = 'D25', label = 'D 25 mm', flow = 0.5, rangeMul = 0.7 },
    { id = 'C52', label = 'C 52 mm', flow = 1.0, rangeMul = 1.0 },
    { id = 'B75', label = 'B 75 mm', flow = 1.6, rangeMul = 1.25 },
}
Config.HoseLengths = { 20, 40, 60, 80, 100, 120, 160, 250 }

-- Interakce
Config.PanelDistance = 3.0   -- vzdálenost od vozu pro ovládací panel
Config.HydrantDistance = 25.0
Config.Hydrants = { 'prop_fire_hydrant_1', 'prop_fire_hydrant_2', 'prop_fire_hydrant_4', 'prop_fire_hydrant_2_l1' }
Config.UnpackTime = 4000     -- ms
Config.PackTime = 5000

-- Hašení
Config.WaterPerSecondBase = 12.0  -- l/s při C52 a 180 PSI
Config.FoamPerSecond = 2.0
Config.MaxSprayRange = 22.0       -- m při 180 PSI a C52
Config.ExtinguishRadius = 3.0

Config.Keys = { panel = 38, hose = 47, spray = 24, stop = 25 } -- E, G, LMB, RMB
Config.AdminAce = 'xenon.firefighter.admin'

Config.Lang = {
    openPanel = '~INPUT_PICKUP~ Ovládací panel',
    openHose  = '~INPUT_DETONATE~ Hadice',
    packHose  = '~INPUT_DETONATE~ Sbalit hadici',
    spray     = '~INPUT_ATTACK~ Stříkat  ~INPUT_AIM~ Zastavit',
    noWater   = 'Nádrž je prázdná nebo je zavřený výtok.',
    noAccess  = 'Nejsi hasič.',
    hoseOn    = 'Hadice položena.',
    hoseOff   = 'Hadice sbalena.',
    unpacking = 'Pokládám hadici...',
    packing   = 'Odpojuji a skládám hadici...',
    hydrantNo = 'Žádný hydrant poblíž.',
}

-- Odměna za uhašený požár
Config.Reward = {
    enabled = true,
    account = 'bank',        -- 'money' | 'bank'
    perFire = 150,           -- $ za každý uhašený oheň (jednotlivý plamen)
    maxFiresPerMinute = 12,  -- ochrana proti zneužití (server počítá na hráče)
    -- Odměna pro společnost (vyžaduje esx_addonaccount a society účet)
    society = {
        enabled = true,
        account = 'society_fire', -- název účtu společnosti v esx_addonaccount
        amountPerFire = 100,      -- $ za plamen navíc do pokladny společnosti
        playerShare = true,       -- true = hráč dostane i svou odměnu (perFire), false = jen společnost
    },
}
Config.Lang.rewarded = 'Požár uhašen. Odměna: $%s'
Config.Lang.rewardedSociety = 'Požár uhašen. Společnost získala $%s'

-- Discord logování (URL webhooku se NEDÁVÁ sem – config.lua čte i klient!)
-- Do server.cfg přidej:  set xenon_ff_webhook "https://discord.com/api/webhooks/..."
Config.Log = {
    botName = 'Hasiči',
    color = 15105570,
    events = { reward = true, pump = true, hydrant = true, foam = true, hose = true },
}
