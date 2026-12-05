# Xenon Phone (resource `advanced_phone`)

Telefon pro FiveM ve stylu iPhonu: zamčená obrazovka s Face ID, Dynamic Island,
ovládací centrum, oznámení, plocha s widgety, App Store a přes 20 aplikací.
Funguje samostatně, a když na serveru běží **ESX Legacy / QBCore / Qbox**, **vel_banking**
nebo **ox_inventory**, sám se na ně napojí.

Resource se jmenuje `advanced_phone`, takže **nahradí starý advanced_phone 1:1** –
předměty v ox_inventory (`advanced_phone.usePhone`, `useSim`, `usePowerbank`) fungují dál
bez úprav.

Jsou dvě verze, liší se jen tím, kam se ukládají data:

| | `advanced_phone.zip` | `advanced_phone_sql.zip` |
|---|---|---|
| Úložiště | JSON soubory ve složce `data/` | MySQL / MariaDB přes oxmysql |
| Závislosti | žádné | [oxmysql](https://github.com/overextended/oxmysql) |
| Fotky (`local`) | `data/media/*.txt` | tabulka `xphone_media` |
| Vhodné pro | menší servery, testování | ostré servery, víc hráčů |

V obou ZIPech je složka `advanced_phone`.

---

## Instalace

### Náhrada za starý advanced_phone

1. Zastav server a **smaž (nebo přesuň mimo `resources`) starou složku `advanced_phone`**.
2. Rozbal `advanced_phone_sql.zip` (nebo `advanced_phone.zip`) do `resources`.
3. `server.cfg` nech, jak je:
   ```
   ensure oxmysql
   ensure ox_lib
   ensure es_extended
   ensure ox_inventory
   ensure vel_banking
   ensure screenshot-basic
   ensure advanced_phone
   ```
   (`screenshot-basic` je pro fotoaparát – když klient neumí obraz hry poslat přímo, fotí se přes něj.)
4. Hotovo. Předměty `phone`, `phone_pro`, `phone_sim`, `powerbank` v `ox_inventory/data/items.lua`
   zůstávají – telefon je přebírá automaticky.

Nový telefon má **vlastní tabulky s prefixem `xphone_`**, takže se nepere se starými
tabulkami `phone_*` z advanced_phone. Staré tabulky nic nerozbijí; až nebudeš chtít stará data,
můžeš je smazat ručně.

### Verze bez databáze

1. Rozbal `advanced_phone.zip` do složky `resources`.
2. Do `server.cfg` přidej:
   ```
   ensure advanced_phone
   ```
3. Hotovo. Při prvním startu si skript sám vytvoří všechny soubory v `data/`.

Server musí mít právo zapisovat do `resources/advanced_phone/data`. Když zápis selže,
uvidíš v konzoli červenou hlášku s cestou.

### Verze s databází

1. Ujisti se, že běží `oxmysql` a máš nastavený `mysql_connection_string`.
2. Rozbal `advanced_phone_sql.zip` do složky `resources`.
3. Do `server.cfg`:
   ```
   ensure oxmysql
   ensure advanced_phone
   ```
4. Hotovo. **Nic neimportuješ.** Tabulky (`xphone_*`) se vytvoří samy při startu.
   Prefix jde změnit v `Config.Storage.TablePrefix`.

### Skript se zapisuje sám

- **Tabulky a soubory** vznikají automaticky při prvním startu.
- **Aktualizace:** když nová verze přidá sloupec nebo index, doplní se sám
  (`ALTER TABLE … ADD COLUMN`). V JSON verzi se nové sloupce doplní při načtení.
- **Ukládání:** JSON verze ukládá změněné tabulky každých `Config.Storage.SaveInterval`
  sekund a při vypnutí resource. SQL verze zapisuje okamžitě.
- **Poškozený soubor:** pokud je JSON soubor poškozený (například po pádu serveru), skript
  ho přejmenuje na zálohu (`*.broken-<čas>.json`) a pokračuje s čistou tabulkou, takže
  server nespadne.
- **Telefonní číslo a e-mail** dostane hráč automaticky při prvním připojení.
  S ESX / QBCore patří telefon **postavě** (ESX `identifier`, QBCore `citizenid`), takže
  multichar funguje – po výběru postavy se načte její telefon. Bez frameworku se hráč pozná
  podle licence (`license:`).

---

## Ovládání

| Akce | Výchozí |
|---|---|
| Otevřít / zavřít telefon | `F1` (hráč si může změnit v *Nastavení → Klávesy → FiveM*) |
| Přepnout kurzor (chůze s otevřeným telefonem) | levý `ALT` |
| Příkaz | `/phone` |
| Skrytí čísla při volání | před číslo napiš `#31#` |
| Další plocha | kolečko myši, tažení myší do strany, klik na tečky nad „Hledat“ nebo šipky ← → |

---

## Aplikace

**Předinstalované:** Telefon (oblíbené, nedávné, kontakty, klávesnice, blokování čísel),
Zprávy (skupiny, fotky, poloha, platby, potvrzení o přečtení), Fotoaparát (foto, selfie,
zoom, mřížka), Fotky (alba, oblíbené, prohlížeč), Nastavení, App Store, Mail, Peněženka,
Hodiny (budíky, stopky, minutka, světový čas), Kalkulačka, Poznámky, Počasí (podle herního
počasí), Mapy (místa, sdílení polohy, navigace), Služby (policie, LSES, LSFD, autoservisy, taxi… se žádostmi),
Rádio.

**V App Store:**

- **Chirp**: krátké příspěvky, retweety, odpovědi, hashtagy, trendy, ověřené účty.
- **Pixly**: fotky, příběhy na 24 h, komentáře, profily.
- **Vibe**: krátká videa / fotky přes celou obrazovku.
- **Flame**: seznamka se swipováním, matchi a chatem.
- **Žluté stránky** a **Bazar**: inzeráty s fotkami a kategoriemi.
- **Krypto**: kurzy s grafy, nákup a prodej.
- **Shadow**: anonymní kanály s heslem.

Systémové funkce:

- zamčená obrazovka s Face ID a volitelným kódem;
- Dynamic Island (hovory, minutka, rádio, nabíjení, AirShare);
- ovládací centrum a centrum oznámení;
- **AirShare**, tedy sdílení fotky, kontaktu nebo polohy hráči poblíž;
- baterie s nabíjením ve vozidle (výchozí vypnutá: `Config.Battery.Enabled = false` – telefon se nevybije a stav baterie se nezobrazuje);
- signál podle vzdálenosti od vysílačů;
- režim letadlo a režim Nerušit;
- tmavý režim, tapety a barvy rámečku;
- přeskládání ikon na ploše dlouhým podržením.

---

## Konfigurace

Všechno je v `config.lua` a každá volba má komentář. Nejčastější úpravy:

| Volba | Co dělá |
|---|---|
| `Config.Locale` | jazyk telefonu i serverových hlášek: `'cs'` nebo `'en'` |
| `Config.UI` | **velikost a pozice telefonu**: `Size` (podíl výšky obrazovky, výchozí `0.55`), `Right`, `Bottom`, `PlayerResize` |
| `Config.PhoneNumber` | předvolby, délka a formát čísel |
| `Config.Item` | předměty `phone`, `phone_pro`, `phone_sim`, `powerbank` (ox_inventory) |
| `Config.Voice.System` | `'auto'`, `'pma-voice'`, `'mumble-voip'`, `'saltychat'`, `'none'` |
| `Config.Upload.Method` | kam se ukládají fotky: `'local'`, `'fivemanage'`, `'custom'` |
| `Config.Apps` | které aplikace jsou předinstalované, v App Store, v docku nebo jen pro ACE |
| `Config.Services` | služby v aplikaci Služby (číslo, joby, barva, ikona, předvolby žádostí) |
| `Config.ServiceSettings` | žádosti, anonymní hovory, kdo vidí zaměstnance, správa firmy |
| `Config.Wallet` | banka (`Provider`: vel_banking / framework / telefon), limit převodu, měna |
| `Config.Social.Verified` | účty, které dostanou modrou fajfku |
| `Config.Crypto.Coins` | měny, jejich cena a volatilita |
| `Config.Music.Stations` | internetová rádia (`url`, případně záložní `urls = { ... }`) |
| `Config.Camera.Preview` | obraz fotoaparátu: `'auto'` (přímo, jinak screenshot-basic), `'screenshot'`, `'gameview'` |
| `Config.Battery.Enabled` | `false` = telefon se nikdy nevybije, baterie se nikde nezobrazuje |

### Fotky

- `local` funguje hned bez registrace. Fotky jsou na serveru (soubor nebo databáze).
- `fivemanage`: vyplň `Config.Upload.ApiKey`.
- `custom`: vlastní endpoint (multipart/form-data). URL se přečte z JSON odpovědi podle
  `ResponsePath`.

Fotku vždy nahrává **server**, takže API klíč se nikdy nedostane do prohlížeče hráče.
Smazáním fotky z galerie se uložený obrázek odstraní jen tehdy, když ho nepoužívá žádný
příspěvek, inzerát, profil ani zpráva.

### Služby (aplikace Služby)

Služby jsou v `Config.Services` ve stejném formátu jako ve starém advanced_phone
(policie 911/1, LSES 911/2, LSFD 911/3, LS Customs 1240, Benny's 1241, Redline 1242,
Redwood 1250, Taxi 14014). Rozdělené jsou do sekcí z `Config.ServiceCategories`.

- **Přehled:** kdo má zrovna službu (živě), seznam zaměstnanců s hodnostmi a stavem
  (ve službě / online / offline), adresa a navigace.
- **Volání:** číslo služby (třeba `911/1` = vytoč `9111`) prozvoní všechny zaměstnance ve
  službě. U služeb s `allowAnonymous = true` jde volat i psát anonymně.
- **Žádost:** formulář s rychlými volbami (`presets`), textem a polohou. Zaměstnanci ve službě
  ji dostanou jako oznámení, můžou ji **přijmout** (nastaví se trasa), odmítnout nebo uzavřít.
  Odesílatel vidí stav v „Moje žádosti“. Nastavení: `Config.ServiceSettings.Requests`,
  `RequireDuty`, `RequestTimeout`, `Cooldown`.
- **Zprávy:** zákazník píše firmě, odpovídají zaměstnanci (vidí jen svoji firmu).
- **Práce:** zaměstnanec si zapíná službu a příjem hovorů. Šéf najímá, propouští, povyšuje
  a spravuje firemní účet.

Zaměstnanec služby je hráč s jobem z `jobs` (ESX / QBCore / Qbox). Bez frameworku stačí ACE:

```
add_ace group.police xphone.company.police allow
add_ace group.police_boss xphone.boss.police allow
```

### Banka – vel_banking

`Config.Wallet.Provider = 'auto'` (výchozí): když běží **vel_banking**, všechny peníze
v telefonu (převody, krypto, inzeráty, firemní účty) jdou přes jeho exporty `getBank`,
`addBank`, `removeBank` a `addBankByIdentifier` – stejně jako ve starém advanced_phone.

V Peněžence pak hráč vidí:
- všechny své účty z vel_banking (běžný, spořicí, firemní) s IBAN a zůstatkem,
- celkový zůstatek a hotovost,
- historii každého účtu (poznámky typu `@transfer_to|…` se přeloží),
- **Poslat** (z výchozího účtu, na telefonní číslo – i offline hráči),
  **Přesunout** mezi vlastními účty a nastavení **výchozího účtu**.

Když vel_banking neběží, použije se bankovní účet ESX / QBCore / Qbox (`'framework'`),
bez frameworku vlastní účet v telefonu (`'phone'`).

### Předměty (ox_inventory)

`Config.Item.Require = 'auto'` – když běží ox_inventory (nebo qs-inventory), telefon jde otevřít
jen s předmětem `phone` nebo `phone_pro`. Do `ox_inventory/data/items.lua` (pokud tam ještě nejsou):

```lua
['phone'] = { label = 'Telefon', weight = 190, stack = false, close = true, client = { export = 'advanced_phone.usePhone' } },
['phone_pro'] = { label = 'Telefon Pro', weight = 210, stack = false, close = true, client = { export = 'advanced_phone.usePhone' } },
['phone_sim'] = { label = 'SIM karta', weight = 5, stack = true, close = true, client = { export = 'advanced_phone.useSim' } },
['powerbank'] = { label = 'Powerbanka', weight = 150, stack = true, close = true, client = { export = 'advanced_phone.usePowerbank' } },
```

- `phone` / `phone_pro` – otevře / zavře telefon,
- `phone_sim` – nové telefonní číslo (kontakty, zprávy i účty se přesunou na nové číslo),
- `powerbank` – nabije telefon na 100 % (ox_lib progress kruh).

---

## Příkazy a oprávnění

Admin příkazy vyžadují ACE `xphone.admin` (lze změnit v `Config.AdminAce`):

```
add_ace group.admin xphone.admin allow
```

| Příkaz | Kdo | Popis |
|---|---|---|
| `/phonenumber` | každý | vypíše tvoje číslo do chatu |
| `/phonesetnumber [id] [číslo]` | admin | změní hráči číslo |
| `/phonemoney [id] [částka]` | admin | přidá / odebere peníze (záporná částka = odebrat) |
| `/phonebattery [id] [0-100]` | admin | nastaví baterii |
| `/phoneverify [chirp\|pixly\|vibe] [username]` | admin | přepne ověření (modrá fajfka) |

Aplikaci můžeš zpřístupnit jen některým hráčům přes `Config.Apps.Ace`, například
`shadow = 'xphone.app.shadow'`.

---

## Exporty (server)

```lua
local number = exports.advanced_phone:GetPhoneNumber(source)
local src    = exports.advanced_phone:GetSourceFromNumber('736123456')   -- jen online hráči
local pretty = exports.advanced_phone:FormatNumber('736123456')          -- "736 123 456"

-- oznámení (source nebo číslo)
exports.advanced_phone:SendNotification(source, { app = 'messages', title = 'Banka', content = 'Výplata dorazila' })

-- e-mail (na e-mail nebo číslo telefonu)
exports.advanced_phone:SendMail({ to = number, sender = 'banka@xenon.mail', senderName = 'Fleeca', subject = 'Výpis', body = 'Dobrý den…' })
local email = exports.advanced_phone:GetEmail(source)

-- SMS od libovolného odesílatele
exports.advanced_phone:SendMessage('Fleeca', number, 'Platba přijata ✅')

-- kontakt
exports.advanced_phone:AddContact(source, { name = 'Mechanik', number = '1230' })

-- peněženka (standalone účet v telefonu)
local balance = exports.advanced_phone:GetBalance(source)
exports.advanced_phone:AddMoney(source, 500, 'Výplata')
local ok = exports.advanced_phone:RemoveMoney(source, 200, 'Pokuta')

-- hovory
local busy = exports.advanced_phone:IsInCall(source)
exports.advanced_phone:EndCall(source)

-- firmy
local onDuty = exports.advanced_phone:GetCompanyEmployeesOnDuty('police')

-- okamžité uložení JSON souborů (v SQL verzi nic nedělá)
exports.advanced_phone:Save()
```

---

## Náhled v prohlížeči

Soubor `html/index.html` jde otevřít přímo v Chromu. Mimo hru se načte ukázkový backend
(`html/js/dev.js`) s testovacími daty, takže můžeš upravovat vzhled bez restartu serveru.

Užitečné parametry v adrese:

| Parametr | Účinek |
|---|---|
| `?unlock=1` | rovnou odemkne telefon |
| `?app=wallet` | rovnou otevře aplikaci |
| `?dark=1` | tmavý režim |
| `?setup=1` | průvodce prvním spuštěním |
| `?lang=en` | anglické rozhraní |

---

## Struktura

```
config.lua            nastavení
shared/               společné funkce, překlady serverových textů
client/               otevírání, animace, kamera, hovory, baterie, signál
server/storage.lua    úložiště (JSON nebo MySQL, jediný rozdíl mezi verzemi)
server/schema.lua     popis tabulek (z něj se tabulky samy vytvoří)
server/apps/          logika jednotlivých aplikací
server/bridge.lua     napojení na framework / inventář (volitelné)
html/                 rozhraní telefonu (HTML, CSS, JS, bez buildování)
```

## Řešení problémů

- **Telefon se neotevře:** podívej se do F8 konzole na `[advanced_phone]`. S ox_inventory
  potřebuje hráč předmět `phone` nebo `phone_pro` (`Config.Item.Require`).
- **Telefon se nenačte po výběru postavy:** telefon čeká na `esx:playerLoaded` /
  `QBCore:Server:PlayerLoaded` – zkontroluj, že framework startuje před telefonem.
- **Peněženka ukazuje jen jeden účet:** běží `vel_banking` a startuje před `advanced_phone`?
- **Neukládá se (JSON verze):** zkontroluj práva k zápisu do `resources/advanced_phone/data`.
- **SQL verze hlásí chybu při startu:** běží `oxmysql` dřív než `advanced_phone`, a má
  databázový uživatel právo `CREATE` a `ALTER`?
- **Telefon je moc velký / malý:** v `config.lua` změň `Config.UI.Size` (např. `0.5` = polovina
  výšky obrazovky). Hráč si velikost doladí sám v *Nastavení → Displej a jas → Velikost telefonu*.
- **Náhled fotoaparátu:** telefon bere obraz hry přímo do NUI stejnou cestou jako screenshot-basic
  (plynulých 60 snímků/s). Kdyby to klient neuměl, sám přepne na snímky ze **screenshot-basic**
  (musí běžet na serveru) – ty jsou méně plynulé; nastavíš je `PreviewFps` a `PreviewQuality`.
  Vynutit jde `Config.Camera.Preview = 'screenshot'` nebo `'gameview'`.
- **Rádio nehraje:** v F8 hledej `[xphone] music: cannot play …` – je tam adresa a důvod. Telefon sám
  zkouší záložní servery SomaFM; vlastní stanice přidáš do `Config.Music.Stations` (přímý MP3 stream přes https).
- **V F8 je `call:start unavailable`:** volaný není dostupný – hráč je offline, nemá u sebe
  telefon, nebo u služby nikdo není ve službě (sebe si nezavoláš). Od verze 1.1.1 se tahle
  běžná odpověď do konzole nevypisuje a telefon místo toho nabídne žádost nebo zprávu.
- **Neslyšíme se při hovoru:** nastav `Config.Voice.System` na svůj hlasový systém (nebo
  nech `'auto'`).
