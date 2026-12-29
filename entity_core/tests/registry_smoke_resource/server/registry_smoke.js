var entityCore = module.entitycore;

function verify(condition, description) {
    if (!condition) {
        throw new Error("EntityCore registry smoke test failed: " + description);
    }
    console.log("[EntityCore Registry Test] PASS: " + description);
}

var baselineCount = entityCore.entity_count();
var explicitId = 2000000000;
var discoveredId = 2000000001;
var resourceName = "registry_smoke_resource";
var playerKey = entityCore.generate_key();
var anotherPlayerKey = entityCore.generate_key();
verify(typeof playerKey === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(playerKey) &&
    anotherPlayerKey !== playerKey,
    "server-side UUIDv4 principal key generation");

verify(entityCore.register_entity(explicitId, "ped", resourceName) === "registered",
    "explicit registration");
verify(entityCore.register_entity(explicitId, "vehicle", "another_resource") === "already_registered",
    "duplicate explicit registration is rejected");
verify(entityCore.discover_entity(explicitId, "vehicle") === "protected_by_explicit_registration",
    "discovery cannot overwrite an explicit record");

verify(entityCore.discover_entity(discoveredId, "ped") === "registered",
    "discovery registration");
verify(entityCore.discover_entity(discoveredId, "ped") === "unchanged",
    "repeated discovery is idempotent");
verify(entityCore.discover_entity(discoveredId, "vehicle") === "updated",
    "discovery profile update");

verify(entityCore.set_metadata(explicitId, resourceName, "test_key", "test_value") === true,
    "namespaced metadata write");
verify(entityCore.get_metadata(explicitId, resourceName, "test_key") === "test_value",
    "metadata read");

var explicitRecord = entityCore.get_entity(explicitId);
verify(explicitRecord !== null &&
    explicitRecord.entity_key.length === 36 &&
    explicitRecord.generation === 1 &&
    explicitRecord.owner_key === "" &&
    explicitRecord.id === explicitId &&
    explicitRecord.profile === "ped" &&
    explicitRecord.owner_resource === resourceName &&
    explicitRecord.registration_source === "resource",
    "entity lookup and record fields");
verify(explicitRecord.metadata[resourceName].test_key === "test_value",
    "nested metadata returned in entity record");

var discoveredRecord = entityCore.get_entity(discoveredId);
verify(discoveredRecord !== null &&
    discoveredRecord.profile === "vehicle" &&
    discoveredRecord.registration_source === "discovery",
    "discovered entity lookup");

verify(entityCore.has_entity(explicitId) === true, "runtime identity existence query");
verify(entityCore.get_entity_by_key(explicitRecord.entity_key).id === explicitId,
    "primary-key entity lookup");
verify(entityCore.set_entity_owner(discoveredRecord.entity_key, playerKey) === true,
    "owner foreign-key assignment");
verify(entityCore.get_entity(discoveredId).owner_key === playerKey,
    "owner foreign-key readback");
verify(entityCore.entity_count() === baselineCount + 2, "registry count");
verify(entityCore.list_entities().length === baselineCount + 2, "registry snapshot");

verify(entityCore.remove_metadata(explicitId, resourceName, "test_key") === true,
    "metadata removal");
verify(entityCore.get_metadata(explicitId, resourceName, "test_key") === null,
    "removed metadata is absent");

verify(entityCore.unregister_entity(explicitId) === true, "explicit entity removal");
verify(entityCore.unregister_entity_by_key(discoveredRecord.entity_key) === true,
    "primary-key entity removal");
verify(entityCore.has_entity(explicitId) === false &&
    entityCore.has_entity(discoveredId) === false,
    "removed runtime and primary identities are absent");
verify(entityCore.entity_count() === baselineCount, "registry returns to baseline");


var conditionKey = "2b2f8a10-4d18-4f7d-8b4c-11a7aaf0c010";
var conditionOwner = playerKey;
verify(entityCore.create_vehicle_condition(conditionKey, conditionOwner, "lapd1") === true,
    "vehicle condition record creation");
verify(entityCore.create_vehicle_condition(conditionKey, conditionOwner, "lapd1") === false,
    "duplicate vehicle condition key rejected");
verify(entityCore.set_vehicle_condition_value(conditionKey, "engine_health", 247.5) === true,
    "vehicle engine-health snapshot accepted");
verify(entityCore.set_vehicle_condition_value(conditionKey, "engine_health", -4000) === true,
    "negative GTA IV engine health accepted");
verify(entityCore.set_vehicle_condition_value(conditionKey, "engine_health", -4000.1) === false,
    "engine health below GTA IV native range rejected");
verify(entityCore.set_vehicle_condition_value(conditionKey, "engine_health", 247.5) === true,
    "engine health can reflect an authoritative repair outside total loss");
verify(entityCore.set_vehicle_condition_value(conditionKey, "tank_health", -4000) === true,
    "negative GTA IV tank health accepted");
verify(entityCore.set_vehicle_condition_value(conditionKey, "damaged_doors", 2) === true,
    "vehicle component-damage count accepted");
verify(entityCore.set_vehicle_condition_value(conditionKey, "engine_health", 1001) === false,
    "out-of-range health rejected");
var condition = entityCore.get_vehicle_condition(conditionKey);
verify(condition !== null && condition.engine_health === 247.5 &&
    condition.damaged_doors === 2 && condition.status === "active" &&
    condition.owner_key === conditionOwner && condition.model === "lapd1",
    "vehicle condition snapshot readback");
verify(entityCore.set_vehicle_condition_status(conditionKey, "total_loss") === true,
    "vehicle total-loss transition");
verify(entityCore.set_vehicle_condition_value(conditionKey, "engine_health", 500) === false,
    "total-loss record cannot be repaired through condition API");
verify(entityCore.set_vehicle_condition_status(conditionKey, "active") === false,
    "total-loss status is terminal");

console.log("[EntityCore Registry Test] All registry API checks passed.");
