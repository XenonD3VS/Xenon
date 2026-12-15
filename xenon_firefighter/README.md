# xenon_firefighter
Hasičský skript s ESX (job check; `Config.UseESX=false` = bez frameworku) pro FiveM.

**Instalace:** složku dej do `resources/`, do `server.cfg` přidej `ensure xenon_firefighter`.
Volitelně `add_ace group.admin xenon.firefighter.admin allow` pro `/spawnfire` (testovací požár).

**Použití (podle videa):**
1. Přijď k hasičskému vozu (`firetruk`) → `E` ovládací panel: čerpadlo, tlak (± PSI, Preset, Volnoběh), ventily Výtok A/B, nádrž→čerpadlo, sání z hydrantu, plnění nádrže, pěna.
2. `G` u vozu → menu Hadice (velikost D25/C52/B75 a délka 20–250 m) → CONFIRM → pokládání hadice s progress barem.
3. Drž `LMB` pro stříkání (musí být zapnuté čerpadlo, otevřený Výtok A a voda v nádrži); dosah a spotřeba závisí na tlaku a průměru hadice. Hasí požáry i hořící auta.
4. `G` u vozu = sbalení hadice (progress bar).

Vše se nastavuje v `config.lua`. Mimo Lua syntax jsem skript v samotné hře netestoval.

**ESX:** v `config.lua` nastav `Config.Jobs` (názvy jobů) a `Config.MinGrade`. Přístup se kontroluje na serveru i při změně jobu.

**Odměna:** `Config.Reward` – částka za každý uhašený plamen, účet (`money`/`bank`) a limit za minutu. Vyplácí server (ESX `addAccountMoney`).

**Společnost:** `Config.Reward.society` – částka za plamen do pokladny společnosti (`esx_addonaccount`, účet např. `society_fire`). `playerShare=false` = peníze jdou jen společnosti. Účet `society_fire` musí existovat v `addon_account` (nastav název podle svého serveru).

**Discord log:** do `server.cfg` přidej `set xenon_ff_webhook "https://discord.com/api/webhooks/..."` (URL je tajná, proto ne v `config.lua`, který čte i klient). Loguje: zapnutí/vypnutí čerpadla, hydrant, pěnu, hadici a odměny. Typy zapneš/vypneš v `Config.Log.events`.
