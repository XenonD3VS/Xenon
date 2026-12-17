-- Discord logování (webhook v server.cfg: set cctv_system_webhook "...")
Log = {}

local WEBHOOK = GetConvar('cctv_system_webhook', '')
local queue, running = {}, false

local function timestamp() return os.date('%Y-%m-%d %H:%M:%S') end

local function pump()
    if running then return end
    running = true
    CreateThread(function()
        while #queue > 0 do
            local body = table.remove(queue, 1)
            PerformHttpRequest(WEBHOOK, function() end, 'POST', json.encode(body), { ['Content-Type'] = 'application/json' })
            Wait(1200) -- ochrana proti rate-limitu Discordu
        end
        running = false
    end)
end

-- event: klíč z Config.Logging.events; src: hráč (nebo nil); cam: záznam kamery (nebo nil); extra: text / tabulka
function Log.Event(event, src, cam, extra)
    if not Config.Logging.enabled or WEBHOOK == '' or not Config.Logging.events[event] then return end

    local who, ident = 'systém', 'n/a'
    src = tonumber(src)
    if src and src > 0 then
        who = GetPlayerName(src) or ('ID ' .. src)
        ident = (Perms and Perms.Identifier(src)) or 'n/a'
    end

    local fields = {
        { name = U.L('log_player'), value = ('%s (ID %s)'):format(who, tostring(src or '-')), inline = true },
        { name = U.L('log_identifier'), value = ident, inline = true },
        { name = U.L('log_action'), value = U.L('log_' .. event), inline = true },
    }
    if cam then
        fields[#fields + 1] = { name = U.L('log_camera'), value = ('#%s – %s'):format(tostring(cam.id), tostring(cam.name)), inline = true }
        fields[#fields + 1] = { name = U.L('log_type'), value = tostring(cam.system), inline = true }
        local owner = cam.system == 'business' and ('Business: ' .. tostring(cam.business_id)) or ('Oddělení: ' .. tostring(cam.department))
        fields[#fields + 1] = { name = U.L('log_owner'), value = owner, inline = true }
    end
    local desc
    if type(extra) == 'table' then
        local parts = {}
        for k, v in pairs(extra) do parts[#parts + 1] = ('%s: %s'):format(k, tostring(v)) end
        table.sort(parts)
        desc = table.concat(parts, '\n')
    elseif extra then
        desc = tostring(extra)
    end

    queue[#queue + 1] = {
        username = Config.Logging.username,
        avatar_url = Config.Logging.avatar,
        embeds = {{
            title = 'CCTV – ' .. U.L('log_' .. event),
            description = desc,
            color = Config.Logging.colors[event] or 3447003,
            fields = fields,
            footer = { text = timestamp() },
        }},
    }
    pump()
end
