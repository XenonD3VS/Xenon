-- Doplní chybějící volby, pokud máš starší config.lua (aby nové funkce fungovaly i bez ručního přepisu configu)
local function merge(dst, src)
    for k, v in pairs(src) do
        if dst[k] == nil then
            if type(v) == 'table' then dst[k] = merge({}, v) else dst[k] = v end
        elseif type(v) == 'table' and type(dst[k]) == 'table' then
            merge(dst[k], v)
        end
    end
    return dst
end

merge(Config, {
    Lifepack = { time = 14000, heal = 100, stopBleed = true, reviveOnly = true, revive = true, reviveHealth = 150 },
    Revive = { method = 'auto' },
    DownedStates = { 'xemsDown', 'isDead', 'dead', 'isdead', 'is_dead' },
    DefaultContents = { bandage = 10, lifepack = 1 },
    Bleed = { active = false, tick = 5000, damageThreshold = 18, damagePerTick = 2, minHealth = 110 },
    ShowHelp = false,
    Debug = true,
    Lang = {
        needDowned = 'Lifepack slouží k oživení – mrtvý hráč musí být poblíž.',
        onlyMedical = 'Do medikitu patří jen bandage a lifepack.',
    },
})
Config.VERSION = '2.2.0'
