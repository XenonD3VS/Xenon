-- Zkopíruj tyto 3 položky do  ox_inventory/data/items.lua  (do tabulky return { ... })

	['medikit'] = {
		label = 'Medikit',
		weight = 2500,
		stack = false,
		close = true,
		consume = 0,
		description = 'Lékárnička. Použij pro vzetí do ruky, pak ji můžeš položit a otevřít.',
		server = { export = 'xenon_medikit.medikit' },
	},

	['bandage'] = {
		label = 'Obvaz',
		weight = 100,
		stack = true,
		close = true,
		consume = 0,
		description = 'Zastaví krvácení a trochu vyléčí.',
		server = { export = 'xenon_medikit.bandage' },
	},

	['lifepack'] = {
		label = 'Lifepack',
		weight = 600,
		stack = true,
		close = true,
		consume = 0,
		description = 'Velká lékárnička na rychlé ošetření těžších zranění.',
		server = { export = 'xenon_medikit.lifepack' },
	},
