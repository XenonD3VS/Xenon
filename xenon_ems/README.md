# xenon_ems (ESX)
**Instalace:** složka do `resources/`, `ensure xenon_ems` (po `es_extended`). Job a odměny v `config.lua`.
Discord log: `set xenon_ems_webhook "https://discord.com/api/webhooks/..."` v `server.cfg`.
Admin `/revive [id]`: `add_ace group.admin xenon.ems.admin allow`.

**Zraněný:** po smrti zůstaneš ležet (invincible), `G` zavolá záchranku (blip + waypoint pro EMS), po `Config.RespawnWait` s podržením `E` respawn v nemocnici za poplatek.
**EMS:** u zraněného `E` = oživit (CPR animace + progress), u raněného `G` = ošetřit. Odměna hráči i společnosti (`society_ambulance`).
Kompatibilní event `esx_ambulancejob:revive`.
