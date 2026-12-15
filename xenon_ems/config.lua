Config = {}

Config.Job = 'ambulance'          -- ESX job záchranářů
Config.MinGrade = 0

-- Zraněný hráč
Config.RespawnWait = 300          -- s, než může zraněný zvolit respawn v nemocnici
Config.CallCooldown = 30          -- s mezi voláním EMS
Config.RespawnHold = 3000         -- ms držení E pro respawn
Config.RespawnFee = 500           -- $ poplatek za nemocnici (strhne se z banky, max co má)
Config.RespawnAccount = 'bank'
Config.Hospital = { coords = vec3(298.6, -584.4, 43.3), heading = 70.0 }  -- Pillbox
Config.ReviveHealth = 150         -- zdraví po oživení (101-200)

-- Záchranáři
Config.ReviveTime = 8000          -- ms CPR
Config.HealTime = 5000            -- ms ošetření
Config.InteractDistance = 2.5
Config.HealCooldown = 10          -- s na jednoho záchranáře mezi ošetřeními
Config.Reward = { revive = 400, heal = 150, account = 'bank' }
Config.SocietyReward = { enabled = true, account = 'society_ambulance', revive = 200, heal = 75 }

Config.Keys = { primary = 38, secondary = 47, call = 47 } -- E, G

Config.Log = { botName = 'EMS', color = 3066993 }
-- Webhook: server.cfg →  set xenon_ems_webhook "https://discord.com/api/webhooks/..."

Config.Lang = {
    downed     = 'JSI ZRANĚNÝ',
    callEms    = '~INPUT_DETONATE~ Zavolat záchranku',
    called     = 'Záchranka byla přivolána.',
    noEms      = 'Nikdo ze záchranářů není ve službě.',
    cooldown   = 'Záchranku jsi volal před chvílí.',
    respawnIn  = 'Respawn v nemocnici za %s',
    respawn    = 'Podrž ~INPUT_PICKUP~ pro respawn v nemocnici (poplatek $%s)',
    revive     = '~INPUT_PICKUP~ Oživit',
    heal       = '~INPUT_DETONATE~ Ošetřit (%s %%)',
    reviving   = 'Provádíš resuscitaci...',
    healing    = 'Ošetřuješ pacienta...',
    revived    = 'Byl jsi oživen.',
    healed     = 'Byl jsi ošetřen.',
    alert      = 'Zranění: hráč potřebuje pomoc!',
    paid       = 'Odměna: $%s',
    noAccess   = 'Nejsi záchranář.',
}
