-- Street overlay: samples nearby road nodes around the crosshair and labels each street once.
-- No pre-baked street file needed, works with any map (incl. custom MLO / map add-ons).
HC.Streets = { active = false }
local Streets = HC.Streets
local cfg = Config.Streets

local labels = {}
local center = nil

function Streets.SetActive(state)
    Streets.active = state
    if not state then
        labels = {}
        center = nil
    end
end

function Streets.SetCenter(pos)
    center = pos
end

function Streets.Draw()
    for i = 1, #labels do
        local l = labels[i]
        HC.DrawText3D(l.pos, l.name, 0.32)
    end
end

local function sample(origin)
    local found = {}

    local function consider(pos)
        local street = GetStreetNameAtCoord(pos.x, pos.y, pos.z)
        if not street or street == 0 then return end
        local name = GetStreetNameFromHashKey(street)
        if not name or name == '' then return end
        local d = #(pos - origin)
        if d > cfg.Radius then return end
        local existing = found[name]
        if not existing or d < existing.d then
            found[name] = { name = name, pos = pos + vector3(0.0, 0.0, 1.0), d = d }
        end
    end

    for n = 1, 30 do
        local ok, p = GetNthClosestVehicleNode(origin.x, origin.y, origin.z, n, 0, 0, 0)
        if ok then consider(p) end
    end

    for i = 0, 7 do
        local a = i * (math.pi / 4)
        for _, r in ipairs({ cfg.Radius * 0.45, cfg.Radius * 0.9 }) do
            local q = origin + vector3(math.cos(a) * r, math.sin(a) * r, 0.0)
            local ok, p = GetClosestVehicleNode(q.x, q.y, q.z, 0, 3.0, 0)
            if ok then consider(p) end
        end
    end

    local list = {}
    for _, v in pairs(found) do list[#list + 1] = v end
    table.sort(list, function(a, b) return a.d < b.d end)
    for i = #list, cfg.MaxLabels + 1, -1 do list[i] = nil end
    return list
end

CreateThread(function()
    while true do
        if Streets.active and center then
            labels = sample(center)
            Wait(400)
        else
            Wait(500)
        end
    end
end)
