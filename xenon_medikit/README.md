# xenon_medikit (ESX, onesync)
Medikit (lékárnička): vezmeš ho do ruky, položíš na zem, otevřeš, vkládáš/bereš **bandage** a **lifepack**. Použití obvazu/lifepacku, krvácení.

## Instalace
1. `ensure xenon_medikit` po `es_extended` (+ `ox_inventory`, pokud ho používáš). Vyžaduje **OneSync**.
2. Itemy (ESX: tabulka `items`):
```sql
INSERT INTO items (name,label,weight) VALUES ('medikit','Medikit',3),('bandage','Obvaz',1),('lifepack','Lifepack',2);
```
   ox_inventory: nastav `Config.Inventory='ox'` a v `data/items.lua` přidej itemy `medikit`/`bandage`/`lifepack` se
   `server = { export = 'xenon_medikit.medikit' }` (resp. `.bandage`, `.lifepack`), `consume = 0`.

## Ovládání
- Použij item **medikit** → drží se v ruce. `E` otevřít, `G` položit (náhled, `Q` otočit, `E` potvrdit), `Backspace` schovat.
- U položeného: `E` otevřít, `G` zvednout (obsah se vrací s ním). Položené medikity se ukládají a přežijí restart.
- Použij **bandage** / **lifepack**: u zraněného hráče ošetříš jeho, jinak sebe. `Backspace` přeruší (item se nespotřebuje).
- Krvácení po velkém zásahu (`Config.Bleed`) – obvaz nebo lifepack ho zastaví.
Vše v `config.lua`.
