Locales = Locales or {}

local function lang()
    return Locales[Config.Locale] or Locales.en or {}
end

function _L(key, ...)
    local str = lang()[key] or (Locales.en and Locales.en[key]) or key
    if select('#', ...) > 0 then
        local ok, res = pcall(string.format, str, ...)
        if ok then return res end
    end
    return str
end

-- Full table (English fallback + selected language), used by the NUI
function GetLocaleTable()
    local out = {}
    for k, v in pairs(Locales.en or {}) do out[k] = v end
    for k, v in pairs(lang()) do out[k] = v end
    return out
end
