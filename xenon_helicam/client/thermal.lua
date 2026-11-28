-- "Realistic" FLIR: the world is darkened and only heat sources are drawn
-- (people, running engines / exhausts, wheels of moving vehicles).
HC.Thermal = { active = false }
local Thermal = HC.Thermal

local vehicleBones = {
    { name = 'exhaust',  min = vector3(-0.3, -0.3, -0.05), max = vector3(0.3, 0.3, 0.2), engine = true },
    { name = 'exhaust_2', min = vector3(-0.3, -0.3, -0.05), max = vector3(0.3, 0.3, 0.2), engine = true },
    { name = 'wheel_lf', min = vector3(-0.3, -0.3, -0.3), max = vector3(0.3, 0.3, 0.3) },
    { name = 'wheel_rf', min = vector3(-0.3, -0.3, -0.3), max = vector3(0.3, 0.3, 0.3) },
    { name = 'wheel_lr', min = vector3(-0.3, -0.3, -0.3), max = vector3(0.3, 0.3, 0.3) },
    { name = 'wheel_rr', min = vector3(-0.3, -0.3, -0.3), max = vector3(0.3, 0.3, 0.3) },
}

-- vehicle classes where the occupants are exposed: motorcycles, cycles, boats
local openClasses = { [8] = true, [13] = true, [14] = true }

local boneCache = {}

local function bonesFor(veh)
    local model = GetEntityModel(veh)
    local cached = boneCache[model]
    if cached then return cached end
    cached = {}
    for _, b in ipairs(vehicleBones) do
        local idx = GetEntityBoneIndexByName(veh, b.name)
        if idx ~= -1 then cached[#cached + 1] = { idx = idx, bone = b } end
    end
    boneCache[model] = cached
    return cached
end

local function heatBox(p, min, max, alpha)
    DrawBox(p.x + min.x, p.y + min.y, p.z + min.z, p.x + max.x, p.y + max.y, p.z + max.z, 255, 255, 255, alpha)
end

function Thermal.SetActive(state)
    Thermal.active = state
end

CreateThread(function()
    local pedMin, pedMax = vector3(-0.3, -0.3, -0.85), vector3(0.3, 0.3, 0.8)
    while true do
        if Thermal.active then
            local myPed = PlayerPedId()
            local myVeh = GetVehiclePedIsIn(myPed, false)
            local origin = GetFinalRenderedCamCoord()
            local range = Config.Vision.ThermalRange

            for _, veh in ipairs(GetGamePool('CVehicle')) do
                if veh ~= myVeh and GetIsVehicleEngineRunning(veh) and #(GetEntityCoords(veh) - origin) < range then
                    local moving = GetEntitySpeed(veh) > 0.5
                    for _, entry in ipairs(bonesFor(veh)) do
                        if entry.bone.engine or moving then
                            local p = GetWorldPositionOfEntityBone(veh, entry.idx)
                            heatBox(p, entry.bone.min, entry.bone.max, entry.bone.engine and 110 or 70)
                        end
                    end
                end
            end

            for _, ped in ipairs(GetGamePool('CPed')) do
                if ped ~= myPed and IsPedHuman(ped) then
                    local pos = GetEntityCoords(ped)
                    if #(pos - origin) < range then
                        local veh = GetVehiclePedIsIn(ped, false)
                        if veh == 0 or openClasses[GetVehicleClass(veh)] then
                            heatBox(pos, pedMin, pedMax, IsEntityDead(ped) and 40 or 100)
                        end
                    end
                end
            end

            Wait(0)
        else
            Wait(250)
        end
    end
end)
