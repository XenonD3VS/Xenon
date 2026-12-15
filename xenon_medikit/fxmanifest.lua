fx_version 'cerulean'
game 'gta5'
lua54 'yes'

name 'xenon_medikit'
author 'XenonD3VS'
description 'Medikit (ox_inventory stash + ox_target): bandage, lifepack, krvácení'
version '2.2.0'

dependencies { 'ox_inventory', 'ox_target', 'ox_lib' }

shared_scripts { 'config.lua', 'defaults.lua' }
client_script 'client/main.lua'
server_script 'server/main.lua'
