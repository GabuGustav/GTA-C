#include "registry.h"
#include <iostream>
#include <string>
#include <vector>

#define CHECK(condition) do { if (!(condition)) { std::cerr << "Check failed at line " << __LINE__ << ": " #condition << std::endl; return 1; } } while (false)

using namespace EntityCore;
int main() {
    EntityRegistry r; EntityRecord record; std::string value;
    CHECK(r.RegisterExplicit(42,"ped","test_resource")==RegistrationResult::Registered);
    CHECK(r.Count()==1);\n    const std::string firstKey = [&r]() { EntityRecord e; r.Get(42,e); return e.entityKey; }();\n    EntityRecord firstRecord; CHECK(r.Get(42,firstRecord));\n    CHECK(!firstKey.empty() && firstRecord.generation==1);\n    CHECK(r.GetByKey(firstKey,record) && record.id==42);
    CHECK(r.RegisterExplicit(42,"vehicle","other_resource")==RegistrationResult::AlreadyRegistered);
    CHECK(r.Get(42,record)&&record.profile=="ped"&&record.ownerResource=="test_resource");
    CHECK(record.source==RegistrationSource::Resource);
    CHECK(r.Discover(42,"ped")==RegistrationResult::ProtectedByExplicitRegistration);
    CHECK(r.Discover(7,"ped")==RegistrationResult::Registered);
    CHECK(r.Discover(7,"ped")==RegistrationResult::Unchanged);
    CHECK(r.Discover(7,"vehicle")==RegistrationResult::Updated);\n    EntityRecord vehicleRecord; CHECK(r.Get(7,vehicleRecord));\n    CHECK(vehicleRecord.generation==1 && !vehicleRecord.entityKey.empty() && vehicleRecord.entityKey!=firstKey);\n    CHECK(r.SetOwner(vehicleRecord.entityKey,firstKey));\n    CHECK(r.Get(7,vehicleRecord) && vehicleRecord.ownerEntityKey==firstKey);\n    CHECK(!r.SetOwner(firstKey,firstKey));\n    CHECK(!r.SetOwner(vehicleRecord.entityKey,"missing-owner-key"));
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
    CHECK(r.Unregister(42)&&!r.Unregister(42)&&!r.Contains(42)&&r.Count()==1);\n    CHECK(r.Get(7,vehicleRecord) && vehicleRecord.ownerEntityKey.empty());\n    CHECK(r.RegisterExplicit(42,"ped","test_resource")==RegistrationResult::Registered);\n    EntityRecord reusedRecord; CHECK(r.Get(42,reusedRecord));\n    CHECK(reusedRecord.generation==2 && reusedRecord.entityKey!=firstKey);\n    CHECK(r.UnregisterByKey(reusedRecord.entityKey) && !r.GetByKey(reusedRecord.entityKey,record));
    r.Clear(); CHECK(r.Count()==0);
    return 0;
}
