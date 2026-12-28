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
var playerKey = "7f1d2a90-4d18-4f7d-8b4c-11a7aaf0c001";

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
    explicitRecord.entity_key.length === 36 &&\n    explicitRecord.generation === 1 &&\n    explicitRecord.owner_key === "" &&\n    explicitRecord.id === explicitId &&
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

verify(entityCore.has_entity(explicitId) === true, "runtime identity existence query");\nverify(entityCore.get_entity_by_key(explicitRecord.entity_key).id === explicitId,\n    "primary-key entity lookup");\nverify(entityCore.set_entity_owner(discoveredRecord.entity_key, playerKey) === true,\n    "owner foreign-key assignment");\nverify(entityCore.get_entity(discoveredId).owner_key === playerKey,\n    "owner foreign-key readback");
verify(entityCore.entity_count() === baselineCount + 2, "registry count");
verify(entityCore.list_entities().length === baselineCount + 2, "registry snapshot");

verify(entityCore.remove_metadata(explicitId, resourceName, "test_key") === true,
    "metadata removal");
verify(entityCore.get_metadata(explicitId, resourceName, "test_key") === null,
    "removed metadata is absent");

verify(entityCore.unregister_entity(explicitId) === true, "explicit entity removal");
verify(entityCore.unregister_entity_by_key(discoveredRecord.entity_key) === true,\n    "primary-key entity removal");
verify(entityCore.has_entity(explicitId) === false &&
    entityCore.has_entity(discoveredId) === false,
    "removed runtime and primary identities are absent");
verify(entityCore.entity_count() === baselineCount, "registry returns to baseline");

console.log("[EntityCore Registry Test] All registry API checks passed.");
