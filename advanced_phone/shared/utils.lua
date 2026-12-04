XPhone = XPhone or {}
XPhone.Tag = GetCurrentResourceName()

function XPhone.Trim(s)
    if type(s) ~= 'string' then return '' end
    return (s:gsub('^%s+', ''):gsub('%s+$', ''))
end

-- digits only ("601 234 567" -> "601234567"); keeps a leading # or * for codes
function XPhone.CleanNumber(n)
    if n == nil then return nil end
    n = tostring(n)
    return (n:gsub('[^%d]', ''))
end

function XPhone.FormatNumber(n)
    n = XPhone.CleanNumber(n)
    if not n or n == '' then return '' end
    local fmt = Config.PhoneNumber.Format
    local out, pos = fmt, 1
    out = out:gsub('{(%d+)}', function(len)
        len = tonumber(len)
        local part = n:sub(pos, pos + len - 1)
        pos = pos + len
        return part
    end)
    if pos <= #n then out = out .. n:sub(pos) end
    return XPhone.Trim(out)
end

function XPhone.Clamp(v, min, max)
    if v < min then return min end
    if v > max then return max end
    return v
end

-- limit user strings (names, messages...) to a sane size
function XPhone.Limit(s, max)
    if type(s) ~= 'string' then return nil end
    s = XPhone.Trim(s)
    if #s > max then s = s:sub(1, max) end
    return s
end

function XPhone.Debug(...)
    if Config.Debug then print('^5[' .. XPhone.Tag .. ']^7', ...) end
end
