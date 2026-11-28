-- Framework bridge: only used when Config.Access.Enabled = true
Bridge = {}

local framework, ESX, QBCore

local function detect()
    if framework then return framework end
    local fw = Config.Access.Framework
    if fw and fw ~= 'auto' then
        framework = fw
    elseif GetResourceState('qbx_core') == 'started' then
        framework = 'qbox'
    elseif GetResourceState('qb-core') == 'started' then
        framework = 'qbcore'
    elseif GetResourceState('es_extended') == 'started' then
        framework = 'esx'
    else
        framework = 'standalone'
    end
    return framework
end

-- returns job name, grade, onDuty (or nil)
function Bridge.GetJob(src)
    local fw = detect()

    if fw == 'esx' then
        ESX = ESX or exports['es_extended']:getSharedObject()
        local xPlayer = ESX and ESX.GetPlayerFromId(src)
        if xPlayer and xPlayer.job then
            return xPlayer.job.name, tonumber(xPlayer.job.grade) or 0, true
        end
    elseif fw == 'qbcore' then
        QBCore = QBCore or exports['qb-core']:GetCoreObject()
        local player = QBCore and QBCore.Functions.GetPlayer(src)
        local job = player and player.PlayerData.job
        if job then
            return job.name, tonumber(job.grade and job.grade.level) or 0, job.onduty ~= false
        end
    elseif fw == 'qbox' then
        local player = exports.qbx_core:GetPlayer(src)
        local job = player and player.PlayerData.job
        if job then
            return job.name, tonumber(job.grade and job.grade.level) or 0, job.onduty ~= false
        end
    end

    return nil
end

function Bridge.HasAccess(src)
    local cfg = Config.Access
    if not cfg.Enabled then return true end
    if cfg.AcePermission and IsPlayerAceAllowed(src, cfg.AcePermission) then return true end

    local job, grade, onDuty = Bridge.GetJob(src)
    if not job then return false end

    local minGrade = cfg.Jobs[job]
    if minGrade == nil then return false end
    if cfg.RequireOnDuty and not onDuty then return false end
    return grade >= minGrade
end
