# Xenon Phone

Standalone telefon pro FiveM ve stylu iPhonu: zamčená obrazovka s Face ID, Dynamic Island,
ovládací centrum, oznámení, plocha s widgety, App Store a přes 20 aplikací.
Nepotřebuje ESX ani QBCore.

Jsou dvě verze, liší se jen tím, kam se ukládají data:

| | `xenon_phone.zip` | `xenon_phone_sql.zip` |
|---|---|---|
| Úložiště | JSON soubory ve složce `data/` | MySQL / MariaDB přes oxmysql |
| Závislosti | žádné | [oxmysql](https://github.com/overextended/oxmysql) |
| Fotky (`local`) | `data/media/*.txt` | tabulka `phone_media` |
| Vhodné pro | menší servery, testování | ostré servery, víc hráčů |

V obou ZIPech se resource jmenuje `xenon_phone`, takže exporty i ostatní skripty fungují stejně.

---

## Instalace

### Verze bez databáze

1. Rozbal `xenon_phone.zip` do složky `resources`.
2. Do `server.cfg` přidej:
   ```
   ensure xenon_phone
   ```
3. Hotovo. Při prvním startu si skript sám vytvoří všechny soubory v `data/`.

Server musí mít právo zapisovat do `resources/xenon_phone/data`. Když zápis selže,
uvidíš v konzoli červenou hlášku s cestou.

### Verze s databází

1. Ujisti se, že běží `oxmysql` a máš nastavený `mysql_connection_string`.
2. Rozbal `xenon_phone_sql.zip` do složky `resources`.
3. Do `server.cfg`:
   ```
   ensure oxmysql
   ensure xenon_phone
   ```
4. Hotovo. **Nic neimportuješ.** Tabulky (`phone_*`) se vytvoří samy při startu.

### Skript se zapisuje sám

- **Tabulky a soubory** vznikají automaticky při prvním startu.
- **Aktualizace:** když nová verze přidá sloupec nebo index, doplní se sám
  (`ALTER TABLE … ADD COLUMN`). V JSON verzi se nové sloupce doplní při načtení.
- **Ukládání:** JSON verze ukládá změněné tabulky každých `Config.Storage.SaveInterval`
  sekund a při vypnutí resource. SQL verze zapisuje okamžitě.
- **Poškozený soubor:** pokud je JSON soubor poškozený (například po pádu serveru), skript
  ho přejmenuje na zálohu (`*.broken-<čas>.json`) a pokračuje s čistou tabulkou, takže
  server nespadne.
- **Telefonní číslo, e-mail a účet v bance** dostane hráč automaticky při prvním připojení.
  Hráč se pozná podle licence (`license:`), takže po přejmenování o nic nepřijde.

---

## Ovládání

| Akce | Výchozí |
|---|---|
| Otevřít / zavřít telefon | `F1` (hráč si může změnit v *Nastavení → Klávesy → FiveM*) |
| Přepnout kurzor (chůze s otevřeným telefonem) | levý `ALT` |
| Příkaz | `/phone` |
| Skrytí čísla při volání | před číslo napiš `#31#` |

---

## Aplikace

**Předinstalované:** Telefon (oblíbené, nedávné, kontakty, klávesnice, blokování čísel),
Zprávy (skupiny, fotky, poloha, platby, potvrzení o přečtení), Fotoaparát (foto, selfie,
zoom, mřížka), Fotky (alba, oblíbené, prohlížeč), Nastavení, App Store, Mail, Peněženka,
Hodiny (budíky, stopky, minutka, světový čas), Kalkulačka, Poznámky, Počasí (podle herního
počasí), Mapy (místa, sdílení polohy, navigace), Služby (policie, EMS, odtahovka, taxi…),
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
- baterie s nabíjením ve vozidle;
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
| `Config.PhoneNumber` | předvolby, délka a formát čísel |
| `Config.Item.Require` | telefon jen s předmětem v inventáři (viz `server/bridge.lua`) |
| `Config.Voice.System` | `'auto'`, `'pma-voice'`, `'mumble-voip'`, `'saltychat'`, `'none'` |
| `Config.Upload.Method` | kam se ukládají fotky: `'local'`, `'fivemanage'`, `'custom'` |
| `Config.Apps` | které aplikace jsou předinstalované, v App Store, v docku nebo jen pro ACE |
| `Config.Companies` | firmy v aplikaci Služby (číslo, barva, ikona, poloha) |
| `Config.Wallet` | počáteční zůstatek, limit převodu, měna |
| `Config.Social.Verified` | účty, které dostanou modrou fajfku |
| `Config.Crypto.Coins` | měny, jejich cena a volatilita |
| `Config.Music.Stations` | internetová rádia |

### Fotky

- `local` funguje hned bez registrace. Fotky jsou na serveru (soubor nebo databáze).
- `fivemanage`: vyplň `Config.Upload.ApiKey`.
- `custom`: vlastní endpoint (multipart/form-data). URL se přečte z JSON odpovědi podle
  `ResponsePath`.

Fotku vždy nahrává **server**, takže API klíč se nikdy nedostane do prohlížeče hráče.
Smazáním fotky z galerie se uložený obrázek odstraní jen tehdy, když ho nepoužívá žádný
příspěvek, inzerát, profil ani zpráva.

### Firmy a zaměstnanci

Zaměstnanec firmy je hráč s ACE oprávněním `xphone.company.<id>`, například:

```
add_ace group.police xphone.company.police allow
add_ace group.ems    xphone.company.ambulance allow
```

Zaměstnanec si v aplikaci Služby zapne službu a pak mu chodí hovory a zprávy na číslo firmy.
Používáš-li framework s joby, stačí upravit `Bridge.IsEmployee` v `server/bridge.lua`.

### Inventář (volitelné)

Standalone verze předmět nevyžaduje. Pro `ox_inventory` stačí zapnout
`Config.Item.Require = true`. Pro jiný inventář uprav `Bridge.HasPhoneItem` v
`server/bridge.lua`; jiný soubor měnit nemusíš.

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
local number = exports.xenon_phone:GetPhoneNumber(source)
local src    = exports.xenon_phone:GetSourceFromNumber('736123456')   -- jen online hráči
local pretty = exports.xenon_phone:FormatNumber('736123456')          -- "736 123 456"

-- oznámení (source nebo číslo)
exports.xenon_phone:SendNotification(source, { app = 'messages', title = 'Banka', content = 'Výplata dorazila' })

-- e-mail (na e-mail nebo číslo telefonu)
exports.xenon_phone:SendMail({ to = number, sender = 'banka@xenon.mail', senderName = 'Fleeca', subject = 'Výpis', body = 'Dobrý den…' })
local email = exports.xenon_phone:GetEmail(source)

-- SMS od libovolného odesílatele
exports.xenon_phone:SendMessage('Fleeca', number, 'Platba přijata ✅')

-- kontakt
exports.xenon_phone:AddContact(source, { name = 'Mechanik', number = '1230' })

-- peněženka (standalone účet v telefonu)
local balance = exports.xenon_phone:GetBalance(source)
exports.xenon_phone:AddMoney(source, 500, 'Výplata')
local ok = exports.xenon_phone:RemoveMoney(source, 200, 'Pokuta')

-- hovory
local busy = exports.xenon_phone:IsInCall(source)
exports.xenon_phone:EndCall(source)

-- firmy
local onDuty = exports.xenon_phone:GetCompanyEmployeesOnDuty('police')

-- okamžité uložení JSON souborů (v SQL verzi nic nedělá)
exports.xenon_phone:Save()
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

- **Telefon se neotevře:** podívej se do F8 konzole na `[xenon_phone]`. Pokud je zapnuté
  `Config.Item.Require`, hráč potřebuje předmět.
- **Neukládá se (JSON verze):** zkontroluj práva k zápisu do `resources/xenon_phone/data`.
- **SQL verze hlásí chybu při startu:** běží `oxmysql` dřív než `xenon_phone`, a má
  databázový uživatel právo `CREATE` a `ALTER`?
- **Neslyšíme se při hovoru:** nastav `Config.Voice.System` na svůj hlasový systém (nebo
  nech `'auto'`).
