fx_version 'cerulean'
game 'gta5'
lua54 'yes'

name 'cctv_system'
author 'XenonD3VS'
description 'Pokročilý kamerový systém: Business CCTV + Police CCTV, jeden tablet, scripted kamery, poškození, persistence'
version '1.0.0'

dependencies { 'ox_lib', 'ox_inventory', 'ox_target', 'oxmysql' }

shared_scripts {
    '@ox_lib/init.lua',
    'config.lua',
    'locales/en.lua',
    'locales/cs.lua',
    'shared/utils.lua',
    'shared/permissions.lua',
}

client_scripts {
    'client/main.lua',
    'client/placement.lua',
    'client/camera.lua',
    'client/tablet.lua',
    'client/target.lua',
    'client/damage.lua',
}

server_scripts {
    '@oxmysql/lib/MySQL.lua',
    'server/database.lua',
    'server/logging.lua',
    'server/permissions.lua',
    'server/cameras.lua',
    'server/main.lua',
}

ui_page 'html/index.html'
files { 'html/index.html', 'html/style.css', 'html/script.js' }
