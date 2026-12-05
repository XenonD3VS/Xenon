-- Texty, které posílá server / klient (notifikace, transakce, systémové zprávy).
-- Jazyk se bere z Config.Locale. Chybějící překlad spadne na angličtinu.

Locales = {}

Locales.cs = {
    -- telefon
    new_phone        = 'Nový telefon pro %s: %s',
    load_failed      = 'Telefon se nepodařilo načíst: %s',
    loaded           = 'v%s načten',
    storage_json     = 'Úložiště: JSON soubory (%d tabulek v %s/%s)',
    storage_sql      = 'Úložiště: MySQL (%d tabulek připraveno)',
    save_failed      = 'Nepodařilo se uložit %s%s.json – zkontroluj práva k zápisu.',
    file_corrupt     = 'Soubor %s%s.json je poškozený, vytvářím zálohu a začínám znovu.',
    voice_system     = 'Hlasový systém: %s',
    key_open         = 'Telefon – otevřít / zavřít',
    key_focus        = 'Telefon – přepnout kurzor',

    -- hovory
    hidden_number    = 'Skryté číslo',
    missed_call      = 'Zmeškaný hovor',

    -- peněženka
    welcome_bonus    = 'Uvítací bonus',
    payment_sent     = 'Odeslaná platba',
    payment_received = 'Přijatá platba',
    payment_notify   = '%s vám poslal(a) %s',
    deposit          = 'Vklad',
    withdrawal       = 'Výběr',
    payment          = 'Platba',
    crypto_buy       = 'Nákup %s',
    crypto_sell      = 'Prodej %s',
    crypto           = 'Krypto',
    ad_pages         = 'Inzerát – Žluté stránky',
    ad_market        = 'Inzerát – Bazar',

    -- zprávy
    att_photo        = '📷 Fotka',
    att_location     = '📍 Poloha',
    att_contact      = '👤 Kontakt',
    att_file         = '📎 Příloha',
    group_created    = '%s vytvořil(a) skupinu',
    group_renamed    = '%s změnil(a) název skupiny na „%s“',
    group_added      = '%s přidal(a) %s',
    group_removed    = '%s odebral(a) %s',
    group_left       = '%s opustil(a) skupinu',
    services         = 'Služby',
    employee         = 'Zaměstnanec',
    company_hired    = 'Vítej v týmu! Nyní pracuješ pro %s.',
    company_fired    = 'Už nepracuješ pro %s.',
    company_promoted = 'Gratulujeme k povýšení! Nová pozice: %s.',
    company_demoted  = 'Tvoje pozice se změnila: %s.',
    company_deposit  = 'Vklad na účet %s',
    company_withdraw = 'Výběr z účtu %s',
    company_request  = 'Nová žádost',
    company_request_accepted = 'Tvoji žádost převzal(a) %s. Je na cestě.',
    anonymous_caller = 'Anonymní oznamovatel',
    sim_inserted       = 'SIM karta vložena. Nové číslo: %s',
    sim_failed         = 'SIM kartu se nepodařilo vložit.',
    no_phone           = 'Nemáš u sebe telefon.',
    powerbank_label    = 'Nabíjení telefonu',
    powerbank_used     = 'Telefon je nabitý na 100 %.',
    powerbank_failed   = 'Nabíjení selhalo.',
    powerbank_not_needed = 'Telefon se nevybíjí – powerbanka není potřeba.',
    bank_transfer_to   = 'Převod pro %s',
    bank_transfer_from = 'Převod od %s',
    reason_phone       = 'Platba telefonem',
    reason_refund      = 'Vrácení převodu',
    reason_company_deposit  = 'Vklad na firemní účet',
    reason_company_withdraw = 'Výběr z firemního účtu',
    reason_crypto_buy  = 'Nákup kryptoměny',
    reason_crypto_sell = 'Prodej kryptoměny',
    reason_ad          = 'Placený inzerát',
    reason_admin       = 'Úprava účtu (admin)',

    -- sociální sítě
    deleted_account  = 'Smazaný účet',
    mentioned_you    = '@%s vás zmínil(a)',
    new_video        = 'Přidal(a) nové video',
    new_photo        = 'Přidal(a) novou fotku',
    liked_post       = '@%s se líbí váš příspěvek',
    followed_you     = '@%s vás začal(a) sledovat',

    -- flame
    super_like       = 'Někdo ti dal Super Like ⭐',
    new_match        = 'Nový match! 🔥',
    match_text       = 'Ty a %s jste se navzájem lajkli',

    -- příkazy
    cmd_phone        = 'Telefon',
    cmd_your_number  = 'Tvoje číslo: %s',
    cmd_usage_number = 'Použití: /phonesetnumber [id] [číslo]',
    cmd_number_taken = 'Číslo je obsazené.',
    cmd_number_set   = 'Číslo změněno na %s',
    cmd_usage_money  = 'Použití: /phonemoney [id] [částka]',
    cmd_done         = 'Hotovo.',
    cmd_usage_verify = 'Použití: /phoneverify [chirp|pixly|vibe] [username]',
    cmd_no_account   = 'Účet nenalezen',
}

Locales.en = {
    new_phone        = 'New phone for %s: %s',
    load_failed      = 'Failed to load the phone: %s',
    loaded           = 'v%s loaded',
    storage_json     = 'Storage: JSON files (%d tables in %s/%s)',
    storage_sql      = 'Storage: MySQL (%d tables ready)',
    save_failed      = 'Could not save %s%s.json – check write permissions.',
    file_corrupt     = 'File %s%s.json is corrupted, making a backup and starting over.',
    voice_system     = 'Voice system: %s',
    key_open         = 'Phone – open / close',
    key_focus        = 'Phone – toggle cursor',

    hidden_number    = 'No Caller ID',
    missed_call      = 'Missed call',

    welcome_bonus    = 'Welcome bonus',
    payment_sent     = 'Payment sent',
    payment_received = 'Payment received',
    payment_notify   = '%s sent you %s',
    deposit          = 'Deposit',
    withdrawal       = 'Withdrawal',
    payment          = 'Payment',
    crypto_buy       = 'Bought %s',
    crypto_sell      = 'Sold %s',
    crypto           = 'Crypto',
    ad_pages         = 'Listing – Yellow Pages',
    ad_market        = 'Listing – Market',

    att_photo        = '📷 Photo',
    att_location     = '📍 Location',
    att_contact      = '👤 Contact',
    att_file         = '📎 Attachment',
    group_created    = '%s created the group',
    group_renamed    = '%s named the group “%s”',
    group_added      = '%s added %s',
    group_removed    = '%s removed %s',
    group_left       = '%s left the group',
    services         = 'Services',
    employee         = 'Employee',
    company_hired    = 'Welcome aboard! You now work for %s.',
    company_fired    = 'You no longer work for %s.',
    company_promoted = 'Congratulations on your promotion! New position: %s.',
    company_demoted  = 'Your position has changed: %s.',
    company_deposit  = 'Deposit to %s',
    company_withdraw = 'Withdrawal from %s',
    company_request  = 'New request',
    company_request_accepted = '%s took your request and is on the way.',
    anonymous_caller = 'Anonymous caller',
    sim_inserted       = 'SIM card inserted. New number: %s',
    sim_failed         = 'The SIM card could not be inserted.',
    no_phone           = 'You do not have a phone with you.',
    powerbank_label    = 'Charging the phone',
    powerbank_used     = 'Your phone is charged to 100 %.',
    powerbank_failed   = 'Charging failed.',
    powerbank_not_needed = 'The phone never runs out of battery – no power bank needed.',
    bank_transfer_to   = 'Transfer to %s',
    bank_transfer_from = 'Transfer from %s',
    reason_phone       = 'Phone payment',
    reason_refund      = 'Transfer refund',
    reason_company_deposit  = 'Company account deposit',
    reason_company_withdraw = 'Company account withdrawal',
    reason_crypto_buy  = 'Crypto purchase',
    reason_crypto_sell = 'Crypto sale',
    reason_ad          = 'Paid ad',
    reason_admin       = 'Account adjustment (admin)',

    deleted_account  = 'Deleted account',
    mentioned_you    = '@%s mentioned you',
    new_video        = 'Posted a new video',
    new_photo        = 'Posted a new photo',
    liked_post       = '@%s liked your post',
    followed_you     = '@%s started following you',

    super_like       = 'Someone Super Liked you ⭐',
    new_match        = 'It’s a match! 🔥',
    match_text       = 'You and %s liked each other',

    cmd_phone        = 'Phone',
    cmd_your_number  = 'Your number: %s',
    cmd_usage_number = 'Usage: /phonesetnumber [id] [number]',
    cmd_number_taken = 'This number is already taken.',
    cmd_number_set   = 'Number changed to %s',
    cmd_usage_money  = 'Usage: /phonemoney [id] [amount]',
    cmd_done         = 'Done.',
    cmd_usage_verify = 'Usage: /phoneverify [chirp|pixly|vibe] [username]',
    cmd_no_account   = 'Account not found',
}

--- Vrátí přeložený text, případně naformátovaný přes string.format
function L(key, ...)
    local lang = Locales[Config.Locale] or Locales.en
    local text = lang[key] or Locales.en[key] or key
    if select('#', ...) > 0 then
        local ok, res = pcall(string.format, text, ...)
        return ok and res or text
    end
    return text
end
