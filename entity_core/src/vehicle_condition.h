#pragma once

#include <cstdint>
#include <map>
#include <mutex>
#include <string>

namespace EntityCore {
struct VehicleConditionRecord {
    std::string vehicleKey;
    std::string ownerKey;
    std::string model;
    std::string status = "active";
    std::map<std::string, double> values;
    uint32_t restoreRevision = 0;
    bool restorePending = false;
    bool lastRestoreSucceeded = false;
};

class VehicleConditionRegistry {
public:
    bool Create(const std::string&, const std::string&, const std::string&);
    bool SetValue(const std::string&, const std::string&, double);
    bool SetStatus(const std::string&, const std::string&);
    bool Get(const std::string&, VehicleConditionRecord&) const;
    bool BeginRestore(const std::string&, VehicleConditionRecord&);
    bool CompleteRestore(const std::string&, uint32_t, bool);
    void Clear();
    static bool IsValidKey(const std::string&);
private:
    mutable std::mutex m_mutex;
    std::map<std::string, VehicleConditionRecord> m_records;
};

VehicleConditionRegistry& VehicleConditions();
}
