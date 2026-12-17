# cctv_system – XENON CCTV (autor: XenonD3VS)

Samostatný (standalone) CCTV systém pro FiveM. **Nevyžaduje ESX, QBCore ani QBox.** Obsahuje dva na sobě nezávislé systémy kamer:

* **BUSINESS CCTV** – kamery patří konkrétnímu businessu (majitel + zaměstnanci s oprávněními, limit kamer).
* **POLICEJNÍ CCTV** – kamery patří oddělení (LSPD, LSSD, FIB… libovolně v configu), policie vidí všechny policejní kamery z tabletu.
* **Jeden univerzální tablet** (`xenon_cctv_tablet`) – sekce se zobrazí podle oprávnění ověřených **serverem**.

> Skript je kompletně česky (výchozí `Config.Locale = 'cs'`, k dispozici i `en`).

## Závislosti
`ox_lib`, `ox_inventory`, `ox_target`, `oxmysql`

## Instalace
1. Složku `cctv_system` vlož do `resources`.
2. Pořadí ve `server.cfg`:
```cfg
ensure oxmysql
ensure ox_lib
ensure ox_inventory
ensure ox_target
ensure cctv_system
# volitelně Discord log (webhook se NEUKLÁDÁ do configu):
set cctv_system_webhook "https://discord.com/api/webhooks/..."
```
3. Tabulky se vytvoří **automaticky** při startu (`sql/install.sql` je jen záloha pro ruční import).
4. Přidej itemy do `ox_inventory/data/items.lua`:
```lua
['xenon_cctv_business'] = {
    label = 'Business CCTV kamera', weight = 800, stack = true, close = true,
    description = 'Kamera pro business. Nainstaluj ji pomocí použití předmětu.',
    server = { export = 'cctv_system.useBusiness' },
},
['xenon_cctv_police'] = {
    label = 'Policejní CCTV kamera', weight = 1000, stack = true, close = true,
    description = 'Kamera pro policejní oddělení.',
    server = { export = 'cctv_system.usePolice' },
},
['xenon_cctv_tablet'] = {
    label = 'CCTV tablet', weight = 600, stack = false, close = true,
    description = 'Sledování CCTV kamer.',
    server = { export = 'cctv_system.useTablet' },
},
```
Oprava kamer je ve výchozím stavu bez itemu; chceš-li item (např. `electronickit`), nastav `Config.Repair.requireItem`.
5. Nezapomeň v `config.lua` nastavit `Config.Debug = false` (výchozí) a `Config.Framework.jobProvider` (viz níže).

## Jak to funguje
### Business
1. **Hráč s tabletem si business vytvoří sám v tabletu** (tlačítko „+ Vytvořit business“, limit `Config.Business.selfCreate.maxPerPlayer`, vypnutelné). Admin/jiný script může business stále zaregistrovat přes `/cctv_business_create` nebo export `RegisterBusiness`.
2. Majitel (nebo člen s právem `install`) použije item `xenon_cctv_business` → vybere business a model → umístí kameru.
3. Instalace: náhled objektu s průhledností, gizmo kruhy pro rotaci všech os, výška, přesný režim, potvrzení/zrušení. Server vše znovu ověří (item, oprávnění, limit, vzdálenost, zakázané zóny, odstup).
4. Zaměstnanci mají práva `view, install, rename, remove, repair, category, manage_perms` – spravuje je majitel (nebo člen s `manage_perms`) v tabletu, tlačítko **Zaměstnanci**.

### Policie
Oddělení se definují v `Config.Police.departments` – každé má `job`, minimální grade pro každou akci (`view, install, rename, remove, repair, category, viewBusiness`), `sees` (`'all'` nebo seznam oddělení), `manageOwnOnly`, `cameraLimit`.
Policejní kamery vidí všichni policisté s právem `view`. Přístup ke kamerám businessů je **ve výchozím stavu vypnutý** (`Config.Police.accessBusinessCameras = false`; po zapnutí navíc vyžaduje grade pro `viewBusiness`).

### Job provider (pro policii)
`Config.Framework.jobProvider`:
* `'esx'`, `'qbcore'`, `'qbox'` – adaptér na framework,
* `'statebag'` – job čte ze statebagu (`Config.Framework.stateBagKey`, hodnota `{ name=, grade=, onduty= }`),
* `'ace'` – oprávnění přes ACE,
* `'custom'` – vlastní funkce `Config.Framework.custom = function(source) return { name = 'police', grade = 2, onduty = true } end`.

### Sledování kamery
Skutečná skriptovaná GTA kamera: pan/tilt/zoom (podle typu `STATIC / ROTATABLE / 360`), plynulé vyhlazení, limity, CCTV efekt, HUD s názvem/lokací/stavem/ovládáním. Hráč je zmražený a skrytý HUD. Cleanup při smrti, odpojení i zastavení resource.
Ovládání: A/D, W/S otáčení · E/Q (kolečko) zoom · SHIFT/CTRL rychlost · G noční vidění · BACKSPACE/ESC odchod (vše v `Config.View.controls`).

### Poškození
Střelné zbraně (`Config.Damage.weapons`), chladné zbraně a výbuchy. Stavy `ok → damaged → destroyed`. Zničená kamera ukáže šum / černou obrazovku a „klesne“. Oprava přes ox_target nebo tablet (progress bar, item, server ověřuje).

## Správa a integrace
### Příkazy (ACE `cctv_system.admin` nebo konzole)
```
/cctv_business_create <id> <serverId|identifier> <limit|-> <název>
/cctv_business_delete <id>
/cctv_business_member <add|remove> <businessId> <serverId|identifier>
/cctv_camera_remove <id>
/cctv_camera_info <id>
```
```cfg
add_ace group.admin cctv_system.admin allow
```
### Exporty (server)
```lua
exports.cctv_system:RegisterBusiness(id, name, owner, cameraLimit, zone)   -- owner = serverId nebo identifier (license:...)
exports.cctv_system:RemoveBusiness(id, removeCameras)
exports.cctv_system:AddBusinessMember(id, player, perms, name)
exports.cctv_system:RemoveBusinessMember(id, player)
exports.cctv_system:SetBusinessMemberPermissions(id, player, perms)
exports.cctv_system:GetBusiness(id)
exports.cctv_system:GetBusinessCameraCount(id)
exports.cctv_system:GetIdentifier(src)
exports.cctv_system:GetCamera(id)
exports.cctv_system:RemoveCamera(id)
```
Zóna businessu: `{ x=, y=, z=, radius= }` (s `Config.Business.enforceZone = true` lze kamery instalovat jen v ní).
Klient: `exports.cctv_system:isViewingCamera()`.

### Eventy (jen serverové – klient je nemůže spustit)
```lua
TriggerEvent('cctv_system:registerBusiness', id, name, owner, cameraLimit, zone)
TriggerEvent('cctv_system:addBusinessMember', id, player, perms, name)
TriggerEvent('cctv_system:removeBusinessMember', id, player)
```
### Příklad: napojení na vlastní business script
```lua
-- při koupi podniku
exports.cctv_system:RegisterBusiness('burgershot', 'Burger Shot', source, 10)
-- při přijetí zaměstnance
exports.cctv_system:AddBusinessMember('burgershot', targetId, { view = true, repair = true })
```
Nebo bez ukládání do CCTV DB – `Config.Business.externalProvider = function(source, identifier) return { { id='burgershot', name='Burger Shot', owner=true, permissions={ view=true }, cameraLimit=10 } } end`.

## Bezpečnost
Klient nikdy nerozhoduje: server ověřuje item, vlastnictví, business, job/grade, ID kamery, souřadnice, rate limit a vše zapisuje do DB přes parametrizované dotazy. Business nikdy neuvidí kamery jiného businessu, policie a business jsou striktně oddělené. Neoprávněné pokusy se logují (Discord). Poškození počítá server (klient jen hlásí zásah; server ověří vzdálenost, zbraň a limit hlášení; výbuchy řeší server sám).

## Omezení FiveM (poctivě)
* **Pohled do vzdálené oblasti:** OneSync streamuje entity podle pozice hráče. Výchozí `Config.View.method = 'teleport'` proto na dobu sledování přesune neviditelného, nezranitelného hráče ke kameře (návratová pozice se uloží i na serveru a obnoví se i po pádu/odpojení). Režim `'focus'` hráče nepřesouvá, ale vzdálená oblast nemá auta ani lidi.
* **Orientace čočky:** každý prop má jiný model. Pokud kamera kouká „špatným směrem“, uprav `view = { offset, yaw, pitch }` u příslušného modelu v `Config.Models`.
* **Modely:** výchozí props (`prop_cctv_cam_*`) jsou base-game; můžeš použít vlastní streamované modely.
* **Detekce zásahů** probíhá na klientovi (jiná možnost ve FiveM není), server hlášení filtruje – extrémně vyspělý cheater může poškodit kameru v rámci limitů; ochrana je rate limit + ověření zbraně a vzdálenosti.
* Skript byl ověřen syntaxí a testem serverové logiky (izolace businessů, policejní oprávnění, neoprávněné akce, limity, poškození, úklid). **Samotný herní klient (UI, kamera, placement) nebylo možné v tomto prostředí spustit** – po prvním nasazení doporučuji projít placement a pohled kamery a případně doladit `view` modelů.

## Řešení problémů
| Problém | Řešení |
|---|---|
| Item nic nedělá | Zkontroluj `server = { export = 'cctv_system.useBusiness' }` v itemu a restart `ox_inventory`. |
| „Nemáš oprávnění“ u policie | Nastav `jobProvider`, název jobu a grade v `Config.Police.departments`. |
| Business nevidí kamery | Business musí být registrován a hráč majitel/člen s právem `view`. |
| Kamera kouká do zdi | Uprav `view.offset/yaw/pitch` modelu. |
| Chyba DB při startu | Ověř `oxmysql` a spuštění před `cctv_system`. |
| Webhook nechodí | `set cctv_system_webhook "..."` v `server.cfg` a restart. |
