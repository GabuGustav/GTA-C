#include "vehicle_condition.h"

#include <cmath>
#include <limits>

namespace EntityCore {
namespace {
bool ValidModel(const std::string& value) {
    return !value.empty() && value.size() <= 64 && value.find('\0') == std::string::npos;
}

bool ValidField(const std::string& field, double value) {
    if (!std::isfinite(value)) return false;
    if (field == "engine_health" || field == "tank_health") return value >= -4000 && value <= 1000;
    if (field == "body_health" || field == "dent_score") return value >= 0 && value <= 1000;
    if (field == "damaged_doors" || field == "damaged_panels" ||
        field == "damaged_windows" || field == "damaged_tyres") {
        return value >= 0 && value <= 32 && std::floor(value) == value;
    }
    return false;
}
}

bool VehicleConditionRegistry::IsValidKey(const std::string& key) {
    if (key.size() != 36) return false;
    for (size_t i = 0; i < key.size(); ++i) {
        if (i == 8 || i == 13 || i == 18 || i == 23) {
            if (key[i] != '-') return false;
        } else {
            const char c = key[i];
            if (!((c >= '0' && c <= '9') || (c >= 'a' && c <= 'f') || (c >= 'A' && c <= 'F'))) return false;
        }
    }
    return true;
}

bool VehicleConditionRegistry::Create(const std::string& key, const std::string& owner, const std::string& model) {
    if (!IsValidKey(key) || !IsValidKey(owner) || key == owner || !ValidModel(model)) return false;
    std::lock_guard<std::mutex> lock(m_mutex);
    if (m_records.count(key)) return false;
    VehicleConditionRecord record;
    record.vehicleKey = key;
    record.ownerKey = owner;
    record.model = model;
    record.values = {
        {"engine_health", 1000}, {"body_health", 1000}, {"tank_health", 1000},
        {"dent_score", 0}, {"damaged_doors", 0}, {"damaged_panels", 0},
        {"damaged_windows", 0}, {"damaged_tyres", 0}
    };
    m_records.emplace(key, std::move(record));
    return true;
}

bool VehicleConditionRegistry::SetValue(const std::string& key, const std::string& field, double value) {
    if (!IsValidKey(key) || !ValidField(field, value)) return false;
    std::lock_guard<std::mutex> lock(m_mutex);
    auto it = m_records.find(key);
    if (it == m_records.end() || it->second.status != "active" || it->second.restorePending) return false;
    it->second.values[field] = value;
    return true;
}

bool VehicleConditionRegistry::SetStatus(const std::string& key, const std::string& status) {
    if (!IsValidKey(key) || (status != "active" && status != "total_loss")) return false;
    std::lock_guard<std::mutex> lock(m_mutex);
    auto it = m_records.find(key);
    if (it == m_records.end() || (it->second.status == "total_loss" && status != "total_loss")) return false;
    it->second.status = status;
    return true;
}

bool VehicleConditionRegistry::Get(const std::string& key, VehicleConditionRecord& record) const {
    std::lock_guard<std::mutex> lock(m_mutex);
    auto it = m_records.find(key);
    if (it == m_records.end()) return false;
    record = it->second;
    return true;
}

bool VehicleConditionRegistry::BeginRestore(const std::string& key, VehicleConditionRecord& record) {
    std::lock_guard<std::mutex> lock(m_mutex);
    auto it = m_records.find(key);
    if (it == m_records.end() || it->second.status != "active" || it->second.restorePending ||
        it->second.restoreRevision == std::numeric_limits<uint32_t>::max()) return false;
    ++it->second.restoreRevision;
    it->second.restorePending = true;
    it->second.lastRestoreSucceeded = false;
    record = it->second;
    return true;
}

bool VehicleConditionRegistry::CompleteRestore(const std::string& key, uint32_t revision, bool succeeded) {
    std::lock_guard<std::mutex> lock(m_mutex);
    auto it = m_records.find(key);
    if (it == m_records.end() || !it->second.restorePending || revision == 0 ||
        it->second.restoreRevision != revision) return false;
    it->second.restorePending = false;
    it->second.lastRestoreSucceeded = succeeded;
    return true;
}

void VehicleConditionRegistry::Clear() {
    std::lock_guard<std::mutex> lock(m_mutex);
    m_records.clear();
}

VehicleConditionRegistry& VehicleConditions() {
    static VehicleConditionRegistry registry;
    return registry;
}
}
