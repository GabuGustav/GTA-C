#include "registry.h"

#include <array>
#include <iomanip>
#include <limits>
#include <random>
#include <sstream>
#include <utility>

namespace EntityCore {
namespace {
constexpr size_t kMaxProfileLength=64, kMaxResourceNameLength=128, kMaxMetadataNameLength=128, kMaxMetadataValueLength=2048;
bool HasNoEmbeddedNull(const std::string& value) { return value.find('\\0')==std::string::npos; }
bool IsUuidKey(const std::string& value) {
    if(value.size()!=36) return false;
    for(size_t i=0;i<value.size();++i) {
        if(i==8||i==13||i==18||i==23) { if(value[i]!='-') return false; continue; }
        const char c=value[i];
        if(!((c>='0'&&c<='9')||(c>='a'&&c<='f')||(c>='A'&&c<='F'))) return false;
    }
    return true;
}
}
const char* RegistrationResultName(RegistrationResult r) {
    switch(r) {
    case RegistrationResult::Registered: return "registered";
    case RegistrationResult::AlreadyRegistered: return "already_registered";
    case RegistrationResult::Updated: return "updated";
    case RegistrationResult::Unchanged: return "unchanged";
    case RegistrationResult::ProtectedByExplicitRegistration: return "protected_by_explicit_registration";
    case RegistrationResult::GenerationExhausted: return "generation_exhausted";
    case RegistrationResult::InvalidInput: default: return "invalid_input";
    }
}
const char* RegistrationSourceName(RegistrationSource s) { return s==RegistrationSource::Resource ? "resource" : "discovery"; }
bool EntityRegistry::IsValidProfile(const std::string& v) { return !v.empty() && v.size()<=kMaxProfileLength && HasNoEmbeddedNull(v); }
bool EntityRegistry::IsValidResourceName(const std::string& v) { return !v.empty() && v.size()<=kMaxResourceNameLength && HasNoEmbeddedNull(v); }
bool EntityRegistry::IsValidMetadataName(const std::string& v) { return !v.empty() && v.size()<=kMaxMetadataNameLength && HasNoEmbeddedNull(v); }
bool EntityRegistry::IsValidMetadataValue(const std::string& v) { return v.size()<=kMaxMetadataValueLength; }

std::string EntityRegistry::GenerateEntityKey() {
    std::array<unsigned char,16> bytes{};
    std::random_device random;
    for(auto& byte:bytes) byte=static_cast<unsigned char>(random());
    bytes[6]=static_cast<unsigned char>((bytes[6]&0x0f)|0x40);
    bytes[8]=static_cast<unsigned char>((bytes[8]&0x3f)|0x80);
    std::ostringstream out;
    out<<std::hex<<std::setfill('0');
    for(size_t i=0;i<bytes.size();++i) {
        if(i==4||i==6||i==8||i==10) out<<'-';
        out<<std::setw(2)<<static_cast<unsigned int>(bytes[i]);
    }
    return out.str();
}

RegistrationResult EntityRegistry::InsertNew(int32_t id,const std::string& profile,const std::string& owner,RegistrationSource source) {
    auto generation=m_lastGeneration.find(id);
    if(generation!=m_lastGeneration.end()&&generation->second==std::numeric_limits<uint32_t>::max())
        return RegistrationResult::GenerationExhausted;
    const uint32_t nextGeneration=generation==m_lastGeneration.end()?1:generation->second+1;
    EntityRecord record;
    record.entityKey=GenerateEntityKey();
    while(m_entitiesByKey.find(record.entityKey)!=m_entitiesByKey.end())
        record.entityKey=GenerateEntityKey();
    record.id=id;
    record.generation=nextGeneration;
    record.profile=profile;
    record.ownerResource=owner;
    record.source=source;
    m_entities.emplace(id,record);
    m_entitiesByKey.emplace(record.entityKey,id);
    m_lastGeneration[id]=nextGeneration;
    return RegistrationResult::Registered;
}

RegistrationResult EntityRegistry::RegisterExplicit(int32_t id,const std::string& profile,const std::string& owner) {
    if(!IsValidProfile(profile)||!IsValidResourceName(owner)) return RegistrationResult::InvalidInput;
    std::lock_guard<std::mutex> lock(m_mutex);
    if(m_entities.find(id)!=m_entities.end()) return RegistrationResult::AlreadyRegistered;
    return InsertNew(id,profile,owner,RegistrationSource::Resource);
}
RegistrationResult EntityRegistry::Discover(int32_t id,const std::string& profile) {
    if(!IsValidProfile(profile)) return RegistrationResult::InvalidInput;
    std::lock_guard<std::mutex> lock(m_mutex);
    auto it=m_entities.find(id);
    if(it==m_entities.end()) return InsertNew(id,profile,"",RegistrationSource::Discovery);
    if(it->second.source==RegistrationSource::Resource) return RegistrationResult::ProtectedByExplicitRegistration;
    if(it->second.profile==profile) return RegistrationResult::Unchanged;
    it->second.profile=profile;
    return RegistrationResult::Updated;
}
bool EntityRegistry::RemoveLocked(int32_t id) {
    auto it=m_entities.find(id);
    if(it==m_entities.end()) return false;
    const std::string removedKey=it->second.entityKey;\n    m_entitiesByKey.erase(removedKey);
    m_entities.erase(it);
    return true;
}
bool EntityRegistry::Unregister(int32_t id) { std::lock_guard<std::mutex> lock(m_mutex); return RemoveLocked(id); }
bool EntityRegistry::UnregisterByKey(const std::string& key) {
    std::lock_guard<std::mutex> lock(m_mutex);
    auto it=m_entitiesByKey.find(key);
    return it!=m_entitiesByKey.end()&&RemoveLocked(it->second);
}
bool EntityRegistry::Contains(int32_t id) const { std::lock_guard<std::mutex> lock(m_mutex); return m_entities.find(id)!=m_entities.end(); }
bool EntityRegistry::Get(int32_t id,EntityRecord& out) const {
    std::lock_guard<std::mutex> lock(m_mutex);
    auto it=m_entities.find(id);
    if(it==m_entities.end()) return false;
    out=it->second;
    return true;
}
bool EntityRegistry::GetByKey(const std::string& key,EntityRecord& out) const {
    std::lock_guard<std::mutex> lock(m_mutex);
    auto keyIt=m_entitiesByKey.find(key);
    if(keyIt==m_entitiesByKey.end()) return false;
    auto entityIt=m_entities.find(keyIt->second);
    if(entityIt==m_entities.end()) return false;
    out=entityIt->second;
    return true;
}
bool EntityRegistry::SetOwner(const std::string& key,const std::string& ownerKey) {
    if(!IsUuidKey(key)||!IsUuidKey(ownerKey)||key==ownerKey) return false;
    std::lock_guard<std::mutex> lock(m_mutex);
    auto entityKeyIt=m_entitiesByKey.find(key);
    if(entityKeyIt==m_entitiesByKey.end()) return false;
    // ownerKey is a persistent principal key, not a transient player-ped record.
    // Its existence is validated by the owning/authentication resource or database.
    m_entities.at(entityKeyIt->second).ownerKey=ownerKey;
    return true;
}
bool EntityRegistry::ClearOwner(const std::string& key) {
    std::lock_guard<std::mutex> lock(m_mutex);
    auto it=m_entitiesByKey.find(key);
    if(it==m_entitiesByKey.end()) return false;
    m_entities.at(it->second).ownerKey.clear();
    return true;
}
std::vector<EntityRecord> EntityRegistry::Snapshot() const {
    std::lock_guard<std::mutex> lock(m_mutex);
    std::vector<EntityRecord> out;
    out.reserve(m_entities.size());
    for(const auto& item:m_entities) out.push_back(item.second);
    return out;
}
size_t EntityRegistry::Count() const { std::lock_guard<std::mutex> lock(m_mutex); return m_entities.size(); }
bool EntityRegistry::SetMetadata(int32_t id,const std::string& ns,const std::string& key,const std::string& value) {
    if(!IsValidResourceName(ns)||!IsValidMetadataName(key)||!IsValidMetadataValue(value)) return false;
    std::lock_guard<std::mutex> lock(m_mutex);
    auto it=m_entities.find(id);
    if(it==m_entities.end()) return false;
    it->second.metadata[ns][key]=value;
    return true;
}
bool EntityRegistry::GetMetadata(int32_t id,const std::string& ns,const std::string& key,std::string& value) const {
    std::lock_guard<std::mutex> lock(m_mutex);
    auto e=m_entities.find(id);
    if(e==m_entities.end()) return false;
    auto n=e->second.metadata.find(ns);
    if(n==e->second.metadata.end()) return false;
    auto k=n->second.find(key);
    if(k==n->second.end()) return false;
    value=k->second;
    return true;
}
bool EntityRegistry::RemoveMetadata(int32_t id,const std::string& ns,const std::string& key) {
    std::lock_guard<std::mutex> lock(m_mutex);
    auto e=m_entities.find(id);
    if(e==m_entities.end()) return false;
    auto n=e->second.metadata.find(ns);
    if(n==e->second.metadata.end()||n->second.erase(key)==0) return false;
    if(n->second.empty()) e->second.metadata.erase(n);
    return true;
}
void EntityRegistry::Clear() {
    std::lock_guard<std::mutex> lock(m_mutex);
    m_entities.clear();
    m_entitiesByKey.clear();
    m_lastGeneration.clear();
}
EntityRegistry& Registry() { static EntityRegistry instance; return instance; }
}
