Config = {}

Config.Locale  = 'en'          -- 'en' | 'cs'
Config.Units   = 'imperial'    -- 'imperial' (mph / ft) | 'metric' (km/h / m)
Config.Command = 'helicam'     -- /helicam help | clear | exit
Config.HelpDuration = 7500     -- ms the controls overlay stays visible after entering the camera

---------------------------------------------------------------------------
-- Access
---------------------------------------------------------------------------
Config.Access = {
    Enabled = false,            -- false = anyone sitting in a supported aircraft can use the camera
    Framework = 'auto',         -- 'auto' | 'esx' | 'qbcore' | 'qbox' | 'standalone'
    Jobs = {                    -- job name = minimum grade
        police = 0,
        sheriff = 0,
        ambulance = 0,
    },
    RequireOnDuty = true,       -- QBCore / Qbox only
    AcePermission = 'xenon.helicam', -- players with this ace always have access (set to false to disable)
}

---------------------------------------------------------------------------
-- Aircraft
---------------------------------------------------------------------------
Config.Aircraft = {
    AllHelicopters = true,                          -- every helicopter gets a camera
    Models = { 'mammatus', 'dodo', 'cuban800' },    -- extra models (planes, addon aircraft, ...)
    Blacklist = {},                                 -- helicopters that should NOT get a camera
    MinHeight = 2.5,                                -- metres above ground required to use the camera
    Seats = { pilot = true, copilot = true, rear = true },
}

---------------------------------------------------------------------------
-- Camera
---------------------------------------------------------------------------
Config.Camera = {
    FovMax = 80.0,              -- widest view
    FovMin = 3.0,               -- tightest view
    ZoomStep = 1.2,             -- zoom multiplier per scroll step
    ZoomSmoothing = 0.12,       -- 0.01 = very smooth, 1.0 = instant
    SpeedX = 5.0,               -- left / right look speed
    SpeedY = 5.0,               -- up / down look speed
    MinPitch = -89.5,
    MaxPitch = 20.0,
    Offset = vector3(0.0, 0.0, -1.5), -- camera position relative to the aircraft
    MaxDistance = 450.0,        -- maximum distance a lock can be acquired / held
}

Config.Lock = {
    Enabled = true,
    AllowPeds = true,
    LosTimeout = 5,             -- seconds without line of sight before the lock drops
    ShowTrueSpeed = true,       -- show the real speed of a locked vehicle (false = only the estimator)
}

Config.Vision = {
    NightVision = true,
    Thermal = true,
    ThermalMode = 'realistic',  -- 'realistic' (custom FLIR, heat sources only) | 'native' (GTA thermal)
    ThermalRange = 600.0,       -- realistic mode: draw heat signatures up to this distance
}

Config.Markers = {
    Enabled = true,
    Limit = 10,                 -- per aircraft
    BlipSprite = 123,
    BlipColor = 27,
    Color = { 175, 59, 231 },   -- 3D ring colour
    DrawDistance = 1500.0,
}

Config.Speed = {
    Enabled = true,             -- speed estimator (start point -> current crosshair)
}

Config.Streets = {
    Enabled = true,             -- street name overlay around the crosshair
    MaxLabels = 8,
    Radius = 250.0,
}

Config.Spotlight = {
    Enabled = true,
    Color = { 255, 175, 110 },
    Distance = 1000.0,
    Brightness = 10.0,
    Hardness = 0.0,
    Radius = 5.0,
    Falloff = 1.0,
    SyncDistance = 1000.0,      -- players within this distance see the spotlight
}

Config.Rappel = {
    Enabled = true,             -- rear seat passengers can rappel (press twice)
}

---------------------------------------------------------------------------
-- Controls
-- key = keyboard / mouse control, pad = controller control
-- Control list: https://docs.fivem.net/docs/game-references/controls/
---------------------------------------------------------------------------
Config.Controls = {
    toggle       = { key = 51,  keyLabel = 'E',        pad = 51,  padLabel = 'D-PAD →' },
    vision       = { key = 25,  keyLabel = 'RMB',      pad = 194, padLabel = 'B' },
    lock         = { key = 22,  keyLabel = 'SPACE',    pad = 191, padLabel = 'A' },
    reset        = { key = 44,  keyLabel = 'Q',        pad = 205, padLabel = 'LB' },
    zoomIn       = { key = 241, keyLabel = 'SCROLL ↑', pad = 172, padLabel = 'D-PAD ↑' },
    zoomOut      = { key = 242, keyLabel = 'SCROLL ↓', pad = 173, padLabel = 'D-PAD ↓' },
    marker       = { key = 47,  keyLabel = 'G',        pad = 209, padLabel = 'L3' },
    removeMarker = { key = 74,  keyLabel = 'H',        pad = 210, padLabel = 'R3' },
    speed        = { key = 37,  keyLabel = 'TAB',      pad = 203, padLabel = 'X' },
    streets      = { key = 0,   keyLabel = 'V',        pad = 0,   padLabel = 'BACK' },
    spotlight    = { key = 75,  keyLabel = 'F',        pad = 204, padLabel = 'Y' },
    rappel       = { key = 154, keyLabel = 'X',        pad = 154, padLabel = 'A' },
}

---------------------------------------------------------------------------
-- Hooks (client side)
---------------------------------------------------------------------------
-- Called when the camera is opened / closed. Use it to hide your HUD, phone, etc.
-- Other resources can also listen to the 'xenon_helicam:cameraToggled' client event.
Config.OnCameraToggle = function(active)
    -- TriggerEvent('hud:toggle', not active)
end
