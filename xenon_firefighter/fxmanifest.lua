fx_version 'cerulean'
game 'gta5'
lua54 'yes'

name 'xenon_firefighter'
author 'XenonD3VS'
description 'Hasičský systém: čerpadlo, hadice, tlak, ventily, hydranty, pěna, hašení požárů'
version '1.1.0'

dependency 'es_extended'

shared_script 'config.lua'
client_script 'client/main.lua'
server_script 'server/main.lua'

ui_page 'html/index.html'
files { 'html/index.html', 'html/style.css', 'html/script.js' }
