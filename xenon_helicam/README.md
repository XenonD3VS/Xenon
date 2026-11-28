# 🚁 xenon_helicam – Advanced Aerial FLIR Camera

A modern, fully synced aircraft camera for **police & EMS air units** on FiveM.
Pure Lua, no dependencies, works **standalone** or with **ESX / QBCore / Qbox** job restrictions.

![HUD preview](docs/preview.jpg)

---

## ✨ Features

- **Gimbal camera** with smooth exponential zoom and zoom-scaled look speed
- **3 vision modes**: TV, night vision, FLIR (*realistic* heat-signature mode or native GTA thermal)
- **Target lock** on vehicles & people, with a line-of-sight timeout and a max range
- **Target info**: model, plate, travel direction, true speed (optional)
- **Crosshair position**: street, crossing, district, coordinates and range
- **Speed estimator**: set a start point and read the average speed of whatever you follow
- **Street overlay**: live street names around the crosshair. Built from road nodes, so it works on custom maps too (no street data file)
- **Crew-synced markers**: stored on the server per aircraft. Crew members who get in later still see them
- **Synced spotlight**: smooth for everyone nearby. Only one crew member can use it at a time
- **Rappel** from the rear seats (press twice)
- **Modern NUI HUD**: compass tape, pitch scale, gimbal indicator, lock box, toasts, controls overlay
- **Keyboard & controller** support, every control configurable
- **Locales**: English & Czech (easy to add more)
- **Server-side validation** on every event (seat, aircraft, access, rate limits)

---

## 📦 Installation

1. Drop the `xenon_helicam` folder into your `resources` directory.
2. Add `ensure xenon_helicam` to your `server.cfg`.
3. Adjust `config.lua` to your liking.

### Restricting access to jobs

```lua
Config.Access = {
    Enabled = true,
    Framework = 'auto',               -- detects qbx_core, qb-core or es_extended
    Jobs = { police = 0, sheriff = 0, ambulance = 2 },
    RequireOnDuty = true,
    AcePermission = 'xenon.helicam',  -- e.g. add_ace group.admin xenon.helicam allow
}
```

---

## 🎮 Default controls

| Action | Keyboard | Controller |
| --- | --- | --- |
| Toggle camera | `E` | D-Pad → |
| Cycle vision mode | `RMB` | B |
| Lock / unlock target | `SPACE` | A |
| Reset camera | `Q` | LB |
| Zoom in / out | `Scroll` | D-Pad ↑ / ↓ |
| Place marker | `G` | L3 |
| Remove last marker | `H` | R3 |
| Start / stop speed measurement | `TAB` | X |
| Street overlay | `V` | Back |
| Spotlight | `F` | Y |
| Rappel (rear seats, press twice) | `X` | A |

### Commands

- `/helicam help` shows the controls overlay
- `/helicam clear` clears all markers of your aircraft and the speed measurement
- `/helicam exit` leaves the camera

---

## 🔌 Integration

```lua
-- client: is the local player looking through the camera?
local active = exports.xenon_helicam:IsCameraActive()

-- client: react to the camera opening / closing (hide your HUD, phone, ...)
AddEventHandler('xenon_helicam:cameraToggled', function(active)
    TriggerEvent('my_hud:setVisible', not active)
end)
```

You can also use the `Config.OnCameraToggle` hook in `config.lua`.

---

## 📁 Structure

```
xenon_helicam/
├── client/        camera, HUD bridge, markers, spotlight, thermal, streets
├── server/        validation, marker storage, spotlight sync, framework bridge
├── html/          NUI (HTML / CSS / JS, no external libraries)
├── locales/       en, cs
├── shared/        locale helper
└── config.lua
```

---

## 🙏 Credits

Inspired by [HeliCam by ryans1230](https://github.com/ryans1230/HeliCam) (MIT), which in turn
builds on the original heli script by mraes. **xenon_helicam** is a from-scratch Lua rewrite by XenonD3VS.
