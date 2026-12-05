fx_version 'cerulean'
game 'gta5'
lua54 'yes'

name 'advanced_phone'
author 'XenonD3VS'
description 'Xenon Phone – iOS styled standalone smartphone (MySQL / oxmysql)'
version '1.1.4'

ui_page 'html/index.html'

shared_scripts {
    'config.lua',
    'shared/utils.lua',
    'shared/locale.lua',
}

client_scripts {
    'client/main.lua',
    'client/nui.lua',
    'client/camera.lua',
    'client/calls.lua',
    'client/world.lua',
    'client/bank.lua',
    'client/items.lua',
}

server_scripts {
    '@oxmysql/lib/MySQL.lua',
    'server/schema.lua',
    'server/db.lua',
    'server/storage.lua',
    'server/bridge.lua',
    'server/main.lua',
    'server/apps/*.lua',
    'server/exports.lua',
}

files {
    'html/index.html',
    'html/css/*.css',
    'html/js/*.js',
    'html/js/i18n/*.js',
    'html/js/core/*.js',
    'html/js/apps/*.js',
    'html/fonts/*',
}

dependency 'oxmysql'
