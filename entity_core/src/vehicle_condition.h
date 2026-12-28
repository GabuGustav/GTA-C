#pragma once
#include <map>
#include <mutex>
#include <string>
namespace EntityCore {
struct VehicleConditionRecord { std::string vehicleKey, ownerKey, model, status="active"; std::map<std::string,double> values; };
class VehicleConditionRegistry {
public:
 bool Create(const std::string&,const std::string&,const std::string&);
 bool SetValue(const std::string&,const std::string&,double);
 bool SetStatus(const std::string&,const std::string&);
 bool Get(const std::string&,VehicleConditionRecord&) const;
 void Clear(); static bool IsValidKey(const std::string&);
private: mutable std::mutex m_mutex; std::map<std::string,VehicleConditionRecord> m_records;
};
VehicleConditionRegistry& VehicleConditions();
}
