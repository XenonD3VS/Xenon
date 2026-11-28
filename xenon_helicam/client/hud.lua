HC.Hud = {}
local Hud = HC.Hud

local helpOrder = {
    'toggle', 'vision', 'lock', 'reset', 'zoomIn', 'zoomOut',
    'marker', 'removeMarker', 'speed', 'streets', 'spotlight', 'rappel',
}

local function send(action, data)
    SendNUIMessage({ action = action, data = data or {} })
end

local function buildHelp()
    local rows = {}
    for _, action in ipairs(helpOrder) do
        local c = Config.Controls[action]
        if c and HC.IsFeatureEnabled(action) then
            rows[#rows + 1] = { label = _L('ctl_' .. action), key = c.keyLabel, pad = c.padLabel }
        end
    end
    return rows
end

RegisterNUICallback('ready', function(_, cb)
    send('init', {
        locale = GetLocaleTable(),
        help = buildHelp(),
        helpDuration = Config.HelpDuration,
    })
    cb('ok')
end)

function Hud.Show(state, isHeli) send('show', { state = state, heli = isHeli }) end
function Hud.SetVisible(state) send('visible', { state = state }) end
function Hud.Update(data) send('update', data) end
function Hud.Toast(text, kind) send('toast', { text = text, kind = kind or 'info' }) end
function Hud.Help() send('help') end
