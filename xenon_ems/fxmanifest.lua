fx_version 'cerulean'
game 'gta5'
lua54 'yes'

name 'xenon_ems'
author 'XenonD3VS'
description 'EMS systém pro ESX: zranění, volání záchranky, oživení, ošetření, respawn v nemocnici'
version '1.0.0'

dependency 'es_extended'

shared_script 'config.lua'
client_script 'client/main.lua'
server_script 'server/main.lua'
