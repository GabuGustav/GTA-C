#include "module.h"
#include "registry.h"
#include <string>
#include <vector>

namespace EntityCore {
namespace {
bool CheckArgumentCount(Galactic3D::Interfaces::INativeState* pState,int32_t actual,int32_t expected,const char* name) {
    if(actual==expected) return true;
    pState->SetError("%s expects %d argument(s); received %d.",name,expected,actual);
    return false;
}
SDK::DictionaryValue MakeEntityValue(const EntityRecord& record) {
    SDK::DictionaryValue result;
    SDK::NumberValue id(record.id);
    SDK::StringValue profile(record.profile.c_str());
    SDK::StringValue owner(record.ownerResource.c_str());
    SDK::StringValue source(RegistrationSourceName(record.source));
    result.Set("id",id); result.Set("profile",profile); result.Set("owner_resource",owner);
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
    return result;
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
    SDK::State state(pState); uint32_t id=0; state.CheckNumber(0,id);
    size_t n=0; const char* p=state.CheckString(1,&n); std::string profile(p,n);
    p=state.CheckString(2,&n); std::string owner(p,n);
    SDK::StringValue result(RegistrationResultName(Registry().RegisterExplicit(id,profile,owner)));
    state.Return(result); return true;
    SDK_ENDTRY;
}
bool DiscoverEntity(Galactic3D::Interfaces::INativeState* pState,int32_t argc,void*) {
    SDK_TRY;
    if(!CheckArgumentCount(pState,argc,2,"discover_entity")) return false;
    SDK::State state(pState); uint32_t id=0; state.CheckNumber(0,id);
    size_t n=0; const char* p=state.CheckString(1,&n); std::string profile(p,n);
    SDK::StringValue result(RegistrationResultName(Registry().Discover(id,profile)));
    state.Return(result); return true;
    SDK_ENDTRY;
}
bool UnregisterEntity(Galactic3D::Interfaces::INativeState* pState,int32_t argc,void*) {
    SDK_TRY;
    if(!CheckArgumentCount(pState,argc,1,"unregister_entity")) return false;
    SDK::State state(pState); uint32_t id=0; state.CheckNumber(0,id);
    SDK::BooleanValue result(Registry().Unregister(id)); state.Return(result); return true;
    SDK_ENDTRY;
}
bool HasEntity(Galactic3D::Interfaces::INativeState* pState,int32_t argc,void*) {
    SDK_TRY;
    if(!CheckArgumentCount(pState,argc,1,"has_entity")) return false;
    SDK::State state(pState); uint32_t id=0; state.CheckNumber(0,id);
    SDK::BooleanValue result(Registry().Contains(id)); state.Return(result); return true;
    SDK_ENDTRY;
}
bool GetEntity(Galactic3D::Interfaces::INativeState* pState,int32_t argc,void*) {
    SDK_TRY;
    if(!CheckArgumentCount(pState,argc,1,"get_entity")) return false;
    SDK::State state(pState); uint32_t id=0; state.CheckNumber(0,id);
    EntityRecord record;
    if(!Registry().Get(id,record)) { SDK::NullValue result; state.Return(result); return true; }
    SDK::DictionaryValue result=MakeEntityValue(record); state.Return(result); return true;
    SDK_ENDTRY;
}
bool ListEntities(Galactic3D::Interfaces::INativeState* pState,int32_t argc,void*) {
    SDK_TRY;
    if(!CheckArgumentCount(pState,argc,0,"list_entities")) return false;
    SDK::State state(pState); SDK::ArrayValue result;
    const std::vector<EntityRecord> entities=Registry().Snapshot();
    for(const EntityRecord& entity:entities) { SDK::DictionaryValue item=MakeEntityValue(entity); result.Insert(item); }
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
    SDK::State state(pState); uint32_t id=0; state.CheckNumber(0,id);
    size_t n=0; const char* p=state.CheckString(1,&n); std::string ns(p,n);
    p=state.CheckString(2,&n); std::string key(p,n);
    p=state.CheckString(3,&n); std::string value(p,n);
    SDK::BooleanValue result(Registry().SetMetadata(id,ns,key,value)); state.Return(result); return true;
    SDK_ENDTRY;
}
bool GetMetadata(Galactic3D::Interfaces::INativeState* pState,int32_t argc,void*) {
    SDK_TRY;
    if(!CheckArgumentCount(pState,argc,3,"get_metadata")) return false;
    SDK::State state(pState); uint32_t id=0; state.CheckNumber(0,id);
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
    SDK::State state(pState); uint32_t id=0; state.CheckNumber(0,id);
    size_t n=0; const char* p=state.CheckString(1,&n); std::string ns(p,n);
    p=state.CheckString(2,&n); std::string key(p,n);
    SDK::BooleanValue result(Registry().RemoveMetadata(id,ns,key)); state.Return(result); return true;
    SDK_ENDTRY;
}
}
void RegisterApi() {
    SDK::RegisterFunction("version",Version);
    SDK::RegisterFunction("api_version",ApiVersion);
    SDK::RegisterFunction("ready",Ready);
    SDK::RegisterFunction("register_entity",RegisterEntity);
    SDK::RegisterFunction("discover_entity",DiscoverEntity);
    SDK::RegisterFunction("unregister_entity",UnregisterEntity);
    SDK::RegisterFunction("has_entity",HasEntity);
    SDK::RegisterFunction("get_entity",GetEntity);
    SDK::RegisterFunction("list_entities",ListEntities);
    SDK::RegisterFunction("entity_count",EntityCount);
    SDK::RegisterFunction("set_metadata",SetMetadata);
    SDK::RegisterFunction("get_metadata",GetMetadata);
    SDK::RegisterFunction("remove_metadata",RemoveMetadata);
}
void UnregisterApi() { Registry().Clear(); }
}
