fx_version 'cerulean'
game 'gta5'
lua54 'yes'

name 'xenon_helicam'
author 'XenonD3VS'
description 'Advanced aerial FLIR camera for police & EMS aircraft'
version '1.0.0'

ui_page 'html/index.html'

shared_scripts {
    'config.lua',
    'locales/*.lua',
    'shared/locale.lua',
}

client_scripts {
    'client/utils.lua',
    'client/hud.lua',
    'client/markers.lua',
    'client/spotlight.lua',
    'client/thermal.lua',
    'client/streets.lua',
    'client/camera.lua',
    'client/main.lua',
}

server_scripts {
    'server/bridge.lua',
    'server/main.lua',
}

files {
    'html/index.html',
    'html/style.css',
    'html/app.js',
}
