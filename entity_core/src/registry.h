#pragma once
#include <cstddef>
#include <cstdint>
#include <map>
#include <mutex>
#include <string>
#include <vector>

namespace EntityCore {
enum class RegistrationResult { Registered, AlreadyRegistered, Updated, Unchanged, ProtectedByExplicitRegistration, InvalidInput };
const char* RegistrationResultName(RegistrationResult result);
enum class RegistrationSource { Resource, Discovery };
const char* RegistrationSourceName(RegistrationSource source);
struct EntityRecord {
    int32_t id = 0;
    std::string profile;
    std::string ownerResource;
    RegistrationSource source = RegistrationSource::Discovery;
    std::map<std::string, std::map<std::string, std::string>> metadata;
};
class EntityRegistry {
public:
    RegistrationResult RegisterExplicit(int32_t id, const std::string& profile, const std::string& ownerResource);
    RegistrationResult Discover(int32_t id, const std::string& profile);
    bool Unregister(int32_t id);
    bool Contains(int32_t id) const;
    bool Get(int32_t id, EntityRecord& result) const;
    std::vector<EntityRecord> Snapshot() const;
    size_t Count() const;
    bool SetMetadata(int32_t id, const std::string& resourceNamespace, const std::string& key, const std::string& value);
    bool GetMetadata(int32_t id, const std::string& resourceNamespace, const std::string& key, std::string& value) const;
    bool RemoveMetadata(int32_t id, const std::string& resourceNamespace, const std::string& key);
    void Clear();
private:
    static bool IsValidProfile(const std::string& value);
    static bool IsValidResourceName(const std::string& value);
    static bool IsValidMetadataName(const std::string& value);
    static bool IsValidMetadataValue(const std::string& value);
    mutable std::mutex m_mutex;
    std::map<int32_t, EntityRecord> m_entities;
};
EntityRegistry& Registry();
}
