-- Sdílené pomocné funkce (klient i server)
U = U or {}

local rad, sin, cos = math.rad, math.sin, math.cos

function U.Debug(...)
    if Config.Debug then print('^3[cctv_system]^7', ...) end
end

-- Lokalizace: U.L('klíč', ...)
function U.L(key, ...)
    local loc = Locales and Locales[Config.Locale]
    local s = (loc and loc[key]) or (Locales and Locales.en and Locales.en[key]) or key
    if select('#', ...) > 0 then
        local ok, out = pcall(string.format, s, ...)
        if ok then return out end
    end
    return s
end

function U.IsNum(n)
    return type(n) == 'number' and n == n and n ~= math.huge and n ~= -math.huge
end

function U.Clamp(v, lo, hi)
    if v < lo then return lo elseif v > hi then return hi end
    return v
end

function U.Round(n, d)
    local m = 10 ^ (d or 0)
    return math.floor(n * m + 0.5) / m
end

function U.Dist3(ax, ay, az, bx, by, bz)
    local dx, dy, dz = ax - bx, ay - by, az - bz
    return math.sqrt(dx * dx + dy * dy + dz * dz)
end

-- 32bit hash bez znaménka (kvůli porovnávání hashů zbraní)
function U.H32(n)
    return math.floor(tonumber(n) or 0) & 0xFFFFFFFF
end

-- Očištění názvu (délka v znacích UTF-8, bez řídicích znaků a HTML)
function U.SanitizeName(s, minLen, maxLen)
    if type(s) ~= 'string' then return nil end
    if not utf8.len(s) then return nil end
    s = s:gsub('%c', ''):gsub('[<>"`\\]', ''):gsub('%s+', ' ')
    s = s:match('^%s*(.-)%s*$') or ''
    local len = utf8.len(s) or 0
    minLen = minLen or Config.NameLength.min
    maxLen = maxLen or Config.NameLength.max
    if len < minLen or len > maxLen then return nil end
    return s
end

-- Rotační matice GTA (pitch = x, roll = y, yaw = z; pořadí ZXY, R = Rz * Rx * Ry)
function U.RotMatrix(rx, ry, rz)
    local a, b, c = rad(rx), rad(ry), rad(rz)
    local ca, sa, cb, sb, cc, sc = cos(a), sin(a), cos(b), sin(b), cos(c), sin(c)
    return
        cc * cb - sc * sa * sb, -sc * ca, cc * sb + sc * sa * cb,
        sc * cb + cc * sa * sb,  cc * ca, sc * sb - cc * sa * cb,
        -ca * sb,                sa,      ca * cb
end

-- Vektor (vx,vy,vz) otočený rotací rot = {x=,y=,z=}
function U.Rotate(rx, ry, rz, vx, vy, vz)
    local r11, r12, r13, r21, r22, r23, r31, r32, r33 = U.RotMatrix(rx, ry, rz)
    return r11 * vx + r12 * vy + r13 * vz,
           r21 * vx + r22 * vy + r23 * vz,
           r31 * vx + r32 * vy + r33 * vz
end

-- Světová pozice lokálního offsetu
function U.LocalToWorld(x, y, z, rx, ry, rz, ox, oy, oz)
    local dx, dy, dz = U.Rotate(rx, ry, rz, ox, oy, oz)
    return x + dx, y + dy, z + dz
end

-- Směr pohledu z rotace (pitch, yaw)
function U.RotToDir(rx, rz)
    local z, x = rad(rz), rad(rx)
    local c = math.abs(cos(x))
    return -sin(z) * c, cos(z) * c, sin(x)
end

function U.NormalizeAngle(a)
    a = a % 360.0
    if a > 180.0 then a = a - 360.0 end
    return a
end

-- Vyhledání konfigurace modelu podle systému a klíče
function U.FindModel(system, key)
    local list = Config.Models[system]
    if not list then return nil end
    for _, m in ipairs(list) do
        if m.key == key then return m end
    end
    return nil
end

function U.FindModelByName(model)
    for _, list in pairs(Config.Models) do
        for _, m in ipairs(list) do
            if m.model == model then return m end
        end
    end
    return nil
end

function U.CategoryList(system)
    if system == 'business' then return Config.Business.categories end
    return Config.Police.categories
end

function U.CategoryLabel(key)
    local l = U.L('cat_' .. tostring(key))
    if l == 'cat_' .. tostring(key) then return tostring(key) end
    return l
end
