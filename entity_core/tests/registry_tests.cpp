#include "registry.h"
#include "vehicle_condition.h"
#include <iostream>
#include <string>
#include <vector>

#define CHECK(condition) do { if (!(condition)) { std::cerr << "Check failed at line " << __LINE__ << ": " #condition << std::endl; return 1; } } while (false)

using namespace EntityCore;
int main() {
    EntityRegistry r; EntityRecord record; std::string value;
    const std::string generatedKeyA=EntityRegistry::GenerateKey();
    const std::string generatedKeyB=EntityRegistry::GenerateKey();
    CHECK(generatedKeyA.size()==36 && generatedKeyA.find('-')!=std::string::npos);
    CHECK(generatedKeyA!=generatedKeyB);
    CHECK(r.RegisterExplicit(42,"ped","test_resource")==RegistrationResult::Registered);
    CHECK(r.Count()==1);
    const std::string firstKey = [&r]() { EntityRecord e; r.Get(42,e); return e.entityKey; }();
    EntityRecord firstRecord; CHECK(r.Get(42,firstRecord));
    CHECK(!firstKey.empty() && firstRecord.generation==1);
    CHECK(r.GetByKey(firstKey,record) && record.id==42);
    CHECK(r.RegisterExplicit(42,"vehicle","other_resource")==RegistrationResult::AlreadyRegistered);
    CHECK(r.Get(42,record)&&record.profile=="ped"&&record.ownerResource=="test_resource");
    CHECK(record.source==RegistrationSource::Resource);
    CHECK(r.Discover(42,"ped")==RegistrationResult::ProtectedByExplicitRegistration);
    CHECK(r.Discover(7,"ped")==RegistrationResult::Registered);
    CHECK(r.Discover(7,"ped")==RegistrationResult::Unchanged);
    CHECK(r.Discover(7,"vehicle")==RegistrationResult::Updated);
    EntityRecord vehicleRecord; CHECK(r.Get(7,vehicleRecord));
    CHECK(vehicleRecord.generation==1 && !vehicleRecord.entityKey.empty() && vehicleRecord.entityKey!=firstKey);
    const std::string playerKey = "7f1d2a90-4d18-4f7d-8b4c-11a7aaf0c001";
    CHECK(r.SetOwner(vehicleRecord.entityKey,playerKey));
    CHECK(r.Get(7,vehicleRecord) && vehicleRecord.ownerKey==playerKey);
    CHECK(!r.SetOwner(firstKey,firstKey));
    CHECK(!r.SetOwner(vehicleRecord.entityKey,"missing-owner-key"));
    CHECK(r.Get(7,record)&&record.profile=="vehicle"&&record.source==RegistrationSource::Discovery);
    CHECK(r.SetMetadata(7,"els_test","light_pattern","stage_2"));
    CHECK(r.SetMetadata(7,"liberty_network","job","police"));
    CHECK(r.GetMetadata(7,"els_test","light_pattern",value)&&value=="stage_2");
    CHECK(r.GetMetadata(7,"liberty_network","job",value)&&value=="police");
    CHECK(!r.GetMetadata(7,"els_test","job",value));
    CHECK(r.RegisterExplicit(9,"","test_resource")==RegistrationResult::InvalidInput);
    CHECK(!r.SetMetadata(999,"test_resource","key","value"));
    const auto snapshot=r.Snapshot();
    CHECK(snapshot.size()==2&&snapshot[0].id==7&&snapshot[1].id==42);
    CHECK(r.RemoveMetadata(7,"els_test","light_pattern"));
    CHECK(!r.GetMetadata(7,"els_test","light_pattern",value));
    CHECK(r.Unregister(42)&&!r.Unregister(42)&&!r.Contains(42)&&r.Count()==1);
    CHECK(r.Get(7,vehicleRecord) && vehicleRecord.ownerKey==playerKey);
    CHECK(r.RegisterExplicit(42,"ped","test_resource")==RegistrationResult::Registered);
    EntityRecord reusedRecord; CHECK(r.Get(42,reusedRecord));
    CHECK(reusedRecord.generation==2 && reusedRecord.entityKey!=firstKey);
    CHECK(r.UnregisterByKey(reusedRecord.entityKey) && !r.GetByKey(reusedRecord.entityKey,record));
    r.Clear(); CHECK(r.Count()==0);
    VehicleConditionRegistry conditions;
    const std::string vehicleKey="2b2f8a10-4d18-4f7d-8b4c-11a7aaf0c010";
    CHECK(conditions.Create(vehicleKey,playerKey,"lapd1"));
    CHECK(!conditions.Create(vehicleKey,playerKey,"lapd1"));
    VehicleConditionRecord condition;
    CHECK(conditions.Get(vehicleKey,condition)&&condition.status=="active"&&condition.model=="lapd1");
    CHECK(condition.values.at("engine_health")==1000.0);
    CHECK(conditions.SetValue(vehicleKey,"engine_health",247.5));
    CHECK(conditions.SetValue(vehicleKey,"engine_health",-4000.0));
    CHECK(!conditions.SetValue(vehicleKey,"engine_health",-4000.1));
    CHECK(conditions.SetValue(vehicleKey,"engine_health",-1.0));
    CHECK(conditions.SetValue(vehicleKey,"engine_health",247.5));
    CHECK(conditions.SetValue(vehicleKey,"tank_health",-4000.0));
    CHECK(conditions.SetValue(vehicleKey,"tank_health",900.0));
    CHECK(conditions.SetValue(vehicleKey,"damaged_doors",2.0));
    CHECK(!conditions.SetValue(vehicleKey,"engine_health",1001.0));
    CHECK(!conditions.SetValue(vehicleKey,"unknown_field",1.0));
    CHECK(conditions.Get(vehicleKey,condition)&&condition.values.at("engine_health")==247.5);
    VehicleConditionRecord restoreSnapshot;
    CHECK(conditions.BeginRestore(vehicleKey,restoreSnapshot));
    CHECK(restoreSnapshot.restorePending && restoreSnapshot.restoreRevision==1);
    CHECK(restoreSnapshot.values.at("body_health")==1000.0);
    CHECK(restoreSnapshot.values.at("engine_health")==247.5);
    CHECK(!conditions.SetValue(vehicleKey,"engine_health",500.0));
    CHECK(!conditions.BeginRestore(vehicleKey,condition));
    CHECK(!conditions.CompleteRestore(vehicleKey,2,true));
    CHECK(conditions.CompleteRestore(vehicleKey,1,true));
    CHECK(conditions.Get(vehicleKey,condition)&&!condition.restorePending&&condition.lastRestoreSucceeded);
    CHECK(conditions.SetValue(vehicleKey,"engine_health",247.0));
    CHECK(conditions.BeginRestore(vehicleKey,restoreSnapshot));
    CHECK(restoreSnapshot.restoreRevision==2 && restoreSnapshot.restorePending);
    CHECK(conditions.CompleteRestore(vehicleKey,2,false));
    CHECK(conditions.Get(vehicleKey,condition)&&!condition.restorePending&&!condition.lastRestoreSucceeded);
    CHECK(conditions.SetStatus(vehicleKey,"total_loss"));
    CHECK(!conditions.SetValue(vehicleKey,"engine_health",500.0));
    CHECK(!conditions.SetStatus(vehicleKey,"active"));
    CHECK(!conditions.BeginRestore(vehicleKey,restoreSnapshot));
    CHECK(conditions.Get(vehicleKey,condition)&&condition.status=="total_loss");
    conditions.Clear();CHECK(!conditions.Get(vehicleKey,condition));
    return 0;
}
