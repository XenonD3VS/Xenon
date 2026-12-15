fx_version 'cerulean'
game 'gta5'
lua54 'yes'

name 'xenon_medikit'
author 'XenonD3VS'
description 'Medikit (lékárnička): držení v ruce, pokládání, otevření, bandage a lifepack, krvácení'
version '1.0.0'

dependency 'es_extended'

shared_script 'config.lua'
client_script 'client/main.lua'
server_script 'server/main.lua'

ui_page 'html/index.html'
files { 'html/index.html' }
