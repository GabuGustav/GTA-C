--[[
    TrafficFlow
    Standalone client-side resource.
    Periodically loads a rotating set of vehicle models into memory
    so the game can spawn a more diverse traffic population.
    Does not create any vehicles.
]]

-- ===== CONFIG =====
-- Enable/Disable printing to client console.
local DEBUG = true

-- All values are configured to use MS.
local IDLE_TIME          = 600000   -- Time models stay loaded before the next cycle. (Default 10 Minutes)
local LOAD_TIMEOUT       = 30000    -- Automatic timeout so stale vehciles do not hault loading. (Default 30 Seconds)

-- Maximum vehicles that can be loaded per client per cycle. (Default 2)
local MAX_PER_CYCLE      = 2 

-- Vehicle pool, edit as needed. Only names that exist in the game will be used.
local CarPool = {
    "admiral", "banshee", "blista", "bobcat", "boxville", "burrito",
    "bus", "cavalcade", "chavos", "cognoscenti", "comet", "coquette",
    "dilettante", "dukes", "e109", "emperor", "faction", "feltzer",
    "futo", "habanero", "hakumai", "infernus", "ingot", "landstalker",
    "lokus", "manana", "marbella", "minivan", "moonbeam", "mrtasty",
    "mule", "patriot", "phantom", "pinnacle", "pmp600", "pres",
    "rancher", "rebla", "ruiner", "sabre2", "sabregt", "sentinel",
    "solair", "stalion", "stratum", "stretch", "sultan", "sultanrs",
    "supergt", "trash", "turismo", "uranus", "vincent", "voodoo",
    "washington", "willard", "yankee", "nrg900", "pcj", "sanchez"
}

-- ===== STATE =====
local currentModels = {}
local state = "idle"
local nextActionAt = 0
local loadStartedAt = 0

local function now()
    return (gta and gta.tickCount) or (os.time() * 1000)
end

local function debugPrint(msg)
    if DEBUG then
        print("[TrafficFlow] " .. tostring(msg))
    end
end

local function getHash(name)
    local hash = natives.getHashKey(name)
    if hash and hash ~= 0 then
        return hash
    end
    return nil
end

local function selectModels()
    local pool = {}
    for i = 1, #CarPool do
        pool[i] = CarPool[i]
    end

    local selected = {}
    local toPick = math.min(MAX_PER_CYCLE, #pool)

    for _ = 1, toPick do
        if #pool == 0 then break end
        local idx = math.random(1, #pool)
        local name = table.remove(pool, idx)
        local hash = getHash(name)
        if hash then
            selected[#selected + 1] = { hash = hash, name = name }
        else
            debugPrint("Skipped invalid model: " .. tostring(name))
        end
    end

    return selected
end

local function unloadCurrent()
    for i = 1, #currentModels do
        local m = currentModels[i]
        if natives.hasModelLoaded(m.hash) then
            natives.markModelAsNoLongerNeeded(m.hash)
        end
    end
    currentModels = {}
    debugPrint("Cycle models unloaded")
end

local function startIdle()
    state = "idle"
    nextActionAt = now() + IDLE_TIME
    debugPrint(string.format("Models held for %.1f minutes", IDLE_TIME / 60000))
end

local function allModelsLoaded()
    for i = 1, #currentModels do
        if not natives.hasModelLoaded(currentModels[i].hash) then
            return false
        end
    end
    return true
end

local function requestModels()
    currentModels = selectModels()

    if #currentModels == 0 then
        debugPrint("No valid models in pool — restarting idle")
        startIdle()
        return
    end

    debugPrint("Requesting " .. #currentModels .. " models")
    for i = 1, #currentModels do
        natives.requestModel(currentModels[i].hash)
    end

    state = "loading"
    loadStartedAt = now()
end

-- ===== LIFECYCLE =====
addEventHandler("onResourceReady", function()
    math.randomseed(os.time())
    debugPrint("TrafficFlow started — running initial preload")
    requestModels()
end)

addEventHandler("onResourceStop", function()
    unloadCurrent()
    state = "idle"
    debugPrint("TrafficFlow stopped — models released")
end)

addEventHandler("onProcess", function()
    local t = now()

    if state == "loading" then
        if allModelsLoaded() or (t - loadStartedAt >= LOAD_TIMEOUT) then
            if t - loadStartedAt >= LOAD_TIMEOUT then
                debugPrint("Load timeout reached — proceeding with loaded models")
            end
            startIdle()
        end

    elseif state == "idle" then
        if t >= nextActionAt then
            unloadCurrent()
            requestModels()
        end
    end
end)
