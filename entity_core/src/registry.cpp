#include "registry.h"
#include <utility>

namespace EntityCore {
namespace {
constexpr size_t kMaxProfileLength=64, kMaxResourceNameLength=128, kMaxMetadataNameLength=128, kMaxMetadataValueLength=2048;
bool HasNoEmbeddedNull(const std::string& value) { return value.find('\0')==std::string::npos; }
}
const char* RegistrationResultName(RegistrationResult r) {
    switch(r) {
    case RegistrationResult::Registered: return "registered";
    case RegistrationResult::AlreadyRegistered: return "already_registered";
    case RegistrationResult::Updated: return "updated";
    case RegistrationResult::Unchanged: return "unchanged";
    case RegistrationResult::ProtectedByExplicitRegistration: return "protected_by_explicit_registration";
    case RegistrationResult::InvalidInput: default: return "invalid_input";
    }
}
const char* RegistrationSourceName(RegistrationSource s) { return s==RegistrationSource::Resource ? "resource" : "discovery"; }
bool EntityRegistry::IsValidProfile(const std::string& v) { return !v.empty() && v.size()<=kMaxProfileLength && HasNoEmbeddedNull(v); }
bool EntityRegistry::IsValidResourceName(const std::string& v) { return !v.empty() && v.size()<=kMaxResourceNameLength && HasNoEmbeddedNull(v); }
bool EntityRegistry::IsValidMetadataName(const std::string& v) { return !v.empty() && v.size()<=kMaxMetadataNameLength && HasNoEmbeddedNull(v); }
bool EntityRegistry::IsValidMetadataValue(const std::string& v) { return v.size()<=kMaxMetadataValueLength; }

RegistrationResult EntityRegistry::RegisterExplicit(uint32_t id,const std::string& profile,const std::string& owner) {
    if(!IsValidProfile(profile)||!IsValidResourceName(owner)) return RegistrationResult::InvalidInput;
    std::lock_guard<std::mutex> lock(m_mutex);
    if(m_entities.find(id)!=m_entities.end()) return RegistrationResult::AlreadyRegistered;
    EntityRecord r; r.id=id; r.profile=profile; r.ownerResource=owner; r.source=RegistrationSource::Resource;
    m_entities.emplace(id,std::move(r)); return RegistrationResult::Registered;
}
RegistrationResult EntityRegistry::Discover(uint32_t id,const std::string& profile) {
    if(!IsValidProfile(profile)) return RegistrationResult::InvalidInput;
    std::lock_guard<std::mutex> lock(m_mutex);
    auto it=m_entities.find(id);
    if(it==m_entities.end()) {
        EntityRecord r; r.id=id; r.profile=profile; r.source=RegistrationSource::Discovery;
        m_entities.emplace(id,std::move(r)); return RegistrationResult::Registered;
    }
    if(it->second.source==RegistrationSource::Resource) return RegistrationResult::ProtectedByExplicitRegistration;
    if(it->second.profile==profile) return RegistrationResult::Unchanged;
    it->second.profile=profile; return RegistrationResult::Updated;
}
bool EntityRegistry::Unregister(uint32_t id) { std::lock_guard<std::mutex> lock(m_mutex); return m_entities.erase(id)!=0; }
bool EntityRegistry::Contains(uint32_t id) const { std::lock_guard<std::mutex> lock(m_mutex); return m_entities.find(id)!=m_entities.end(); }
bool EntityRegistry::Get(uint32_t id,EntityRecord& out) const {
    std::lock_guard<std::mutex> lock(m_mutex);
    auto it=m_entities.find(id);
    if(it==m_entities.end()) return false;
    out=it->second;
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
bool EntityRegistry::SetMetadata(uint32_t id,const std::string& ns,const std::string& key,const std::string& value) {
    if(!IsValidResourceName(ns)||!IsValidMetadataName(key)||!IsValidMetadataValue(value)) return false;
    std::lock_guard<std::mutex> lock(m_mutex);
    auto it=m_entities.find(id);
    if(it==m_entities.end()) return false;
    it->second.metadata[ns][key]=value;
    return true;
}
bool EntityRegistry::GetMetadata(uint32_t id,const std::string& ns,const std::string& key,std::string& value) const {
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
bool EntityRegistry::RemoveMetadata(uint32_t id,const std::string& ns,const std::string& key) {
    std::lock_guard<std::mutex> lock(m_mutex);
    auto e=m_entities.find(id);
    if(e==m_entities.end()) return false;
    auto n=e->second.metadata.find(ns);
    if(n==e->second.metadata.end()||n->second.erase(key)==0) return false;
    if(n->second.empty()) e->second.metadata.erase(n);
    return true;
}
void EntityRegistry::Clear() { std::lock_guard<std::mutex> lock(m_mutex); m_entities.clear(); }
EntityRegistry& Registry() { static EntityRegistry instance; return instance; }
}
