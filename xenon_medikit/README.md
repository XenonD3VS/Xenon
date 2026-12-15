# xenon_medikit v2 (ox_inventory + ox_target)
Každý medikit má vlastní ID (metadata itemu) a vlastní **ox_inventory stash**, kam jde dát jen `bandage` a `lifepack`.

1. Instalace: otevři `install/index.html` (nebo `install/items.lua`) – items pro `ox_inventory/data/items.lua`.
2. Použij **medikit** → drží se v ruce. `E` otevře stash, `G` položí (náhled, `Q` otočit, `E` potvrdit), `Backspace` schová.
3. Položený medikit: **ox_target** → *Otevřít medikit* (stash) / *Zvednout medikit* (vrátí se do inventáře i s obsahem).
4. **bandage** / **lifepack**: použij z inventáře – ošetříš sebe, nebo zraněného hráče vedle sebe. Krvácení (`Config.Bleed`) zastaví obvaz i lifepack.
Položené medikity přežijí restart; obsah ukládá ox_inventory.
