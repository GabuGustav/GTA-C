#include "module.h"
#include "registry.h"
#include "vehicle_condition.h"
#include <string>
#include <vector>

namespace EntityCore {
namespace {
bool CheckArgumentCount(Galactic3D::Interfaces::INativeState* pState,int32_t actual,int32_t expected,const char* name) {
    if(actual==expected) return true;
    pState->SetError("%s expects %d argument(s); received %d.",name,expected,actual);
    return false;
}
void FillEntityValue(const EntityRecord& record,SDK::DictionaryValue& result) {
    SDK::StringValue entityKey(record.entityKey.c_str());
    SDK::NumberValue id(record.id);
    SDK::NumberValue generation(record.generation);
    SDK::StringValue ownerKey(record.ownerKey.c_str());
    SDK::StringValue profile(record.profile.c_str());
    SDK::StringValue owner(record.ownerResource.c_str());
    SDK::StringValue source(RegistrationSourceName(record.source));
    result.Set("entity_key",entityKey); result.Set("id",id); result.Set("generation",generation);
    result.Set("owner_key",ownerKey); result.Set("profile",profile); result.Set("owner_resource",owner);
    result.Set("registration_source",source);
    SDK::DictionaryValue metadata;
    for(const auto& resourceEntry:record.metadata) {
        SDK::DictionaryValue resourceMetadata;
        for(const auto& item:resourceEntry.second) {
            SDK::StringValue value(item.second.data(),item.second.size());
            resourceMetadata.Set(item.first.c_str(),value);
        }
        metadata.Set(resourceEntry.first.c_str(),resourceMetadata);
    }
    result.Set("metadata",metadata);
}
bool GenerateKey(Galactic3D::Interfaces::INativeState* pState,int32_t argc,void*) {
    SDK_TRY;
    if(!CheckArgumentCount(pState,argc,0,"generate_key")) return false;
    SDK::State state(pState); const std::string key=EntityRegistry::GenerateKey();
    SDK::StringValue result(key.c_str()); state.Return(result); return true;
    SDK_ENDTRY;
}
bool Version(Galactic3D::Interfaces::INativeState* pState,int32_t,void*) {
    SDK_TRY; SDK::State state(pState); SDK::StringValue result(kModuleVersion); state.Return(result); return true; SDK_ENDTRY;
}
bool ApiVersion(Galactic3D::Interfaces::INativeState* pState,int32_t,void*) {
    SDK_TRY; SDK::State state(pState); SDK::NumberValue result(kApiVersion); state.Return(result); return true; SDK_ENDTRY;
}
bool Ready(Galactic3D::Interfaces::INativeState* pState,int32_t,void*) {
    SDK_TRY; SDK::State state(pState); SDK::BooleanValue result(true); state.Return(result); return true; SDK_ENDTRY;
}
bool RegisterEntity(Galactic3D::Interfaces::INativeState* pState,int32_t argc,void*) {
    SDK_TRY;
    if(!CheckArgumentCount(pState,argc,3,"register_entity")) return false;
    SDK::State state(pState); int32_t id=0; state.CheckNumber(0,id);
    size_t n=0; const char* p=state.CheckString(1,&n); std::string profile(p,n);
    p=state.CheckString(2,&n); std::string owner(p,n);
    SDK::StringValue result(RegistrationResultName(Registry().RegisterExplicit(id,profile,owner)));
    state.Return(result); return true;
    SDK_ENDTRY;
}
bool DiscoverEntity(Galactic3D::Interfaces::INativeState* pState,int32_t argc,void*) {
    SDK_TRY;
    if(!CheckArgumentCount(pState,argc,2,"discover_entity")) return false;
    SDK::State state(pState); int32_t id=0; state.CheckNumber(0,id);
    size_t n=0; const char* p=state.CheckString(1,&n); std::string profile(p,n);
    SDK::StringValue result(RegistrationResultName(Registry().Discover(id,profile)));
    state.Return(result); return true;
    SDK_ENDTRY;
}
bool UnregisterEntity(Galactic3D::Interfaces::INativeState* pState,int32_t argc,void*) {
    SDK_TRY;
    if(!CheckArgumentCount(pState,argc,1,"unregister_entity")) return false;
    SDK::State state(pState); int32_t id=0; state.CheckNumber(0,id);
    SDK::BooleanValue result(Registry().Unregister(id)); state.Return(result); return true;
    SDK_ENDTRY;
}
bool HasEntity(Galactic3D::Interfaces::INativeState* pState,int32_t argc,void*) {
    SDK_TRY;
    if(!CheckArgumentCount(pState,argc,1,"has_entity")) return false;
    SDK::State state(pState); int32_t id=0; state.CheckNumber(0,id);
    SDK::BooleanValue result(Registry().Contains(id)); state.Return(result); return true;
    SDK_ENDTRY;
}
bool GetEntity(Galactic3D::Interfaces::INativeState* pState,int32_t argc,void*) {
    SDK_TRY;
    if(!CheckArgumentCount(pState,argc,1,"get_entity")) return false;
    SDK::State state(pState); int32_t id=0; state.CheckNumber(0,id);
    EntityRecord record;
    if(!Registry().Get(id,record)) { SDK::NullValue result; state.Return(result); return true; }
    SDK::DictionaryValue result; FillEntityValue(record,result); state.Return(result); return true;
    SDK_ENDTRY;
}

bool GetEntityByKey(Galactic3D::Interfaces::INativeState* pState,int32_t argc,void*) {
    SDK_TRY;
    if(!CheckArgumentCount(pState,argc,1,"get_entity_by_key")) return false;
    SDK::State state(pState); size_t n=0; const char* p=state.CheckString(0,&n); std::string key(p,n);
    EntityRecord record;
    if(!Registry().GetByKey(key,record)) { SDK::NullValue result; state.Return(result); return true; }
    SDK::DictionaryValue result; FillEntityValue(record,result); state.Return(result); return true;
    SDK_ENDTRY;
}
bool UnregisterEntityByKey(Galactic3D::Interfaces::INativeState* pState,int32_t argc,void*) {
    SDK_TRY;
    if(!CheckArgumentCount(pState,argc,1,"unregister_entity_by_key")) return false;
    SDK::State state(pState); size_t n=0; const char* p=state.CheckString(0,&n); std::string key(p,n);
    SDK::BooleanValue result(Registry().UnregisterByKey(key)); state.Return(result); return true;
    SDK_ENDTRY;
}
bool SetEntityOwner(Galactic3D::Interfaces::INativeState* pState,int32_t argc,void*) {
    SDK_TRY;
    if(!CheckArgumentCount(pState,argc,2,"set_entity_owner")) return false;
    SDK::State state(pState); size_t n=0; const char* p=state.CheckString(0,&n); std::string key(p,n);
    p=state.CheckString(1,&n); std::string ownerKey(p,n);
    SDK::BooleanValue result(Registry().SetOwner(key,ownerKey)); state.Return(result); return true;
    SDK_ENDTRY;
}
bool ClearEntityOwner(Galactic3D::Interfaces::INativeState* pState,int32_t argc,void*) {
    SDK_TRY;
    if(!CheckArgumentCount(pState,argc,1,"clear_entity_owner")) return false;
    SDK::State state(pState); size_t n=0; const char* p=state.CheckString(0,&n); std::string key(p,n);
    SDK::BooleanValue result(Registry().ClearOwner(key)); state.Return(result); return true;
    SDK_ENDTRY;
}
bool ListEntities(Galactic3D::Interfaces::INativeState* pState,int32_t argc,void*) {
    SDK_TRY;
    if(!CheckArgumentCount(pState,argc,0,"list_entities")) return false;
    SDK::State state(pState); SDK::ArrayValue result;
    const std::vector<EntityRecord> entities=Registry().Snapshot();
    for(const EntityRecord& entity:entities) {
        SDK::DictionaryValue item; FillEntityValue(entity,item); result.Insert(item);
    }
    state.Return(result); return true;
    SDK_ENDTRY;
}
bool EntityCount(Galactic3D::Interfaces::INativeState* pState,int32_t argc,void*) {
    SDK_TRY;
    if(!CheckArgumentCount(pState,argc,0,"entity_count")) return false;
    SDK::State state(pState); SDK::NumberValue result(static_cast<uint32_t>(Registry().Count()));
    state.Return(result); return true;
    SDK_ENDTRY;
}
bool SetMetadata(Galactic3D::Interfaces::INativeState* pState,int32_t argc,void*) {
    SDK_TRY;
    if(!CheckArgumentCount(pState,argc,4,"set_metadata")) return false;
    SDK::State state(pState); int32_t id=0; state.CheckNumber(0,id);
    size_t n=0; const char* p=state.CheckString(1,&n); std::string ns(p,n);
    p=state.CheckString(2,&n); std::string key(p,n);
    p=state.CheckString(3,&n); std::string value(p,n);
    SDK::BooleanValue result(Registry().SetMetadata(id,ns,key,value)); state.Return(result); return true;
    SDK_ENDTRY;
}
bool GetMetadata(Galactic3D::Interfaces::INativeState* pState,int32_t argc,void*) {
    SDK_TRY;
    if(!CheckArgumentCount(pState,argc,3,"get_metadata")) return false;
    SDK::State state(pState); int32_t id=0; state.CheckNumber(0,id);
    size_t n=0; const char* p=state.CheckString(1,&n); std::string ns(p,n);
    p=state.CheckString(2,&n); std::string key(p,n);
    std::string value;
    if(!Registry().GetMetadata(id,ns,key,value)) { SDK::NullValue result; state.Return(result); return true; }
    SDK::StringValue result(value.data(),value.size()); state.Return(result); return true;
    SDK_ENDTRY;
}
bool RemoveMetadata(Galactic3D::Interfaces::INativeState* pState,int32_t argc,void*) {
    SDK_TRY;
    if(!CheckArgumentCount(pState,argc,3,"remove_metadata")) return false;
    SDK::State state(pState); int32_t id=0; state.CheckNumber(0,id);
    size_t n=0; const char* p=state.CheckString(1,&n); std::string ns(p,n);
    p=state.CheckString(2,&n); std::string key(p,n);
    SDK::BooleanValue result(Registry().RemoveMetadata(id,ns,key)); state.Return(result); return true;
    SDK_ENDTRY;
}
bool CreateVehicleCondition(Galactic3D::Interfaces::INativeState* pState,int32_t argc,void*) {
 SDK_TRY; if(!CheckArgumentCount(pState,argc,3,"create_vehicle_condition"))return false;
 SDK::State s(pState);size_t n=0;const char*p=s.CheckString(0,&n);std::string k(p,n);p=s.CheckString(1,&n);std::string o(p,n);p=s.CheckString(2,&n);std::string m(p,n);
 SDK::BooleanValue r(VehicleConditions().Create(k,o,m));s.Return(r);return true; SDK_ENDTRY;
}
bool SetVehicleConditionValue(Galactic3D::Interfaces::INativeState* pState,int32_t argc,void*) {
 SDK_TRY;if(!CheckArgumentCount(pState,argc,3,"set_vehicle_condition_value"))return false;
 SDK::State s(pState);size_t n=0;const char*p=s.CheckString(0,&n);std::string k(p,n);p=s.CheckString(1,&n);std::string f(p,n);double v=0;s.CheckNumber(2,v);
 SDK::BooleanValue r(VehicleConditions().SetValue(k,f,v));s.Return(r);return true;SDK_ENDTRY;
}
bool SetVehicleConditionStatus(Galactic3D::Interfaces::INativeState* pState,int32_t argc,void*) {
 SDK_TRY;if(!CheckArgumentCount(pState,argc,2,"set_vehicle_condition_status"))return false;
 SDK::State s(pState);size_t n=0;const char*p=s.CheckString(0,&n);std::string k(p,n);p=s.CheckString(1,&n);std::string v(p,n);
 SDK::BooleanValue r(VehicleConditions().SetStatus(k,v));s.Return(r);return true;SDK_ENDTRY;
}
void FillVehicleConditionValue(const VehicleConditionRecord& record, SDK::DictionaryValue& result) {
 SDK::StringValue vehicleKey(record.vehicleKey.c_str()), ownerKey(record.ownerKey.c_str());
 SDK::StringValue model(record.model.c_str()), status(record.status.c_str());
 SDK::NumberValue revision(record.restoreRevision);
 SDK::BooleanValue pending(record.restorePending), lastSucceeded(record.lastRestoreSucceeded);
 result.Set("vehicle_key",vehicleKey); result.Set("owner_key",ownerKey);
 result.Set("model",model); result.Set("status",status);
 result.Set("restore_revision",revision); result.Set("restore_pending",pending);
 result.Set("last_restore_succeeded",lastSucceeded);
 for(const auto& item:record.values){SDK::NumberValue value(item.second);result.Set(item.first.c_str(),value);}
}
bool GetVehicleCondition(Galactic3D::Interfaces::INativeState* pState,int32_t argc,void*) {
 SDK_TRY;
 if(!CheckArgumentCount(pState,argc,1,"get_vehicle_condition"))return false;
 SDK::State state(pState);size_t n=0;const char* p=state.CheckString(0,&n);std::string key(p,n);
 VehicleConditionRecord record;
 if(!VehicleConditions().Get(key,record)){SDK::NullValue value;state.Return(value);return true;}
 SDK::DictionaryValue result;FillVehicleConditionValue(record,result);state.Return(result);return true;
 SDK_ENDTRY;
}
bool BeginVehicleConditionRestore(Galactic3D::Interfaces::INativeState* pState,int32_t argc,void*) {
 SDK_TRY;
 if(!CheckArgumentCount(pState,argc,1,"begin_vehicle_condition_restore"))return false;
 SDK::State state(pState);size_t n=0;const char* p=state.CheckString(0,&n);std::string key(p,n);
 VehicleConditionRecord record;
 if(!VehicleConditions().BeginRestore(key,record)){SDK::NullValue value;state.Return(value);return true;}
 SDK::DictionaryValue result;FillVehicleConditionValue(record,result);state.Return(result);return true;
 SDK_ENDTRY;
}
bool CompleteVehicleConditionRestore(Galactic3D::Interfaces::INativeState* pState,int32_t argc,void*) {
 SDK_TRY;
 if(!CheckArgumentCount(pState,argc,3,"complete_vehicle_condition_restore"))return false;
 SDK::State state(pState);size_t n=0;const char* p=state.CheckString(0,&n);std::string key(p,n);
 uint32_t revision=0;state.CheckNumber(1,revision);bool succeeded=false;state.CheckBoolean(2,succeeded);
 SDK::BooleanValue result(VehicleConditions().CompleteRestore(key,revision,succeeded));state.Return(result);return true;
 SDK_ENDTRY;
}

}
void RegisterApi() {
    SDK::RegisterFunction("version",Version);
    SDK::RegisterFunction("api_version",ApiVersion);
    SDK::RegisterFunction("ready",Ready);
    SDK::RegisterFunction("generate_key",GenerateKey);
    SDK::RegisterFunction("register_entity",RegisterEntity);
    SDK::RegisterFunction("discover_entity",DiscoverEntity);
    SDK::RegisterFunction("unregister_entity",UnregisterEntity);
    SDK::RegisterFunction("has_entity",HasEntity);
    SDK::RegisterFunction("get_entity",GetEntity);
    SDK::RegisterFunction("get_entity_by_key",GetEntityByKey);
    SDK::RegisterFunction("unregister_entity_by_key",UnregisterEntityByKey);
    SDK::RegisterFunction("set_entity_owner",SetEntityOwner);
    SDK::RegisterFunction("clear_entity_owner",ClearEntityOwner);
    SDK::RegisterFunction("list_entities",ListEntities);
    SDK::RegisterFunction("entity_count",EntityCount);
    SDK::RegisterFunction("set_metadata",SetMetadata);
    SDK::RegisterFunction("get_metadata",GetMetadata);
    SDK::RegisterFunction("remove_metadata",RemoveMetadata);
    SDK::RegisterFunction("create_vehicle_condition",CreateVehicleCondition);
    SDK::RegisterFunction("set_vehicle_condition_value",SetVehicleConditionValue);
    SDK::RegisterFunction("set_vehicle_condition_status",SetVehicleConditionStatus);
    SDK::RegisterFunction("get_vehicle_condition",GetVehicleCondition);
    SDK::RegisterFunction("begin_vehicle_condition_restore",BeginVehicleConditionRestore);
    SDK::RegisterFunction("complete_vehicle_condition_restore",CompleteVehicleConditionRestore);
}
void UnregisterApi() { Registry().Clear(); VehicleConditions().Clear(); }
}
