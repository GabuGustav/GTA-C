#include "vehicle_condition.h"
#include <cmath>
namespace EntityCore {
namespace {
bool ValidModel(const std::string& v){return !v.empty()&&v.size()<=64&&v.find('\0')==std::string::npos;}
bool ValidField(const std::string& f,double v){
 if(!std::isfinite(v))return false;
 if(f=="engine_health"||f=="tank_health")return v>=-4000&&v<=1000;
 if(f=="body_health"||f=="dent_score")return v>=0&&v<=1000;
 if(f=="damaged_doors"||f=="damaged_panels"||f=="damaged_windows"||f=="damaged_tyres")return v>=0&&v<=32&&std::floor(v)==v;
 return false;
}
}
bool VehicleConditionRegistry::IsValidKey(const std::string& k){if(k.size()!=36)return false;for(size_t i=0;i<k.size();++i){if(i==8||i==13||i==18||i==23){if(k[i]!='-')return false;}else{char c=k[i];if(!((c>='0'&&c<='9')||(c>='a'&&c<='f')||(c>='A'&&c<='F')))return false;}}return true;}
bool VehicleConditionRegistry::Create(const std::string& k,const std::string& o,const std::string& m){if(!IsValidKey(k)||!IsValidKey(o)||k==o||!ValidModel(m))return false;std::lock_guard<std::mutex> l(m_mutex);if(m_records.count(k))return false;VehicleConditionRecord r;r.vehicleKey=k;r.ownerKey=o;r.model=m;r.values={{"engine_health",1000},{"body_health",1000},{"tank_health",1000},{"dent_score",0},{"damaged_doors",0},{"damaged_panels",0},{"damaged_windows",0},{"damaged_tyres",0}};m_records.emplace(k,r);return true;}
bool VehicleConditionRegistry::SetValue(const std::string& k,const std::string& f,double v){if(!IsValidKey(k)||!ValidField(f,v))return false;std::lock_guard<std::mutex> l(m_mutex);auto i=m_records.find(k);if(i==m_records.end()||i->second.status!="active")return false;i->second.values[f]=v;return true;}
bool VehicleConditionRegistry::SetStatus(const std::string& k,const std::string& s){if(!IsValidKey(k)||(s!="active"&&s!="total_loss"))return false;std::lock_guard<std::mutex> l(m_mutex);auto i=m_records.find(k);if(i==m_records.end()||(i->second.status=="total_loss"&&s!="total_loss"))return false;i->second.status=s;return true;}
bool VehicleConditionRegistry::Get(const std::string& k,VehicleConditionRecord& r)const{std::lock_guard<std::mutex> l(m_mutex);auto i=m_records.find(k);if(i==m_records.end())return false;r=i->second;return true;}
void VehicleConditionRegistry::Clear(){std::lock_guard<std::mutex> l(m_mutex);m_records.clear();}
VehicleConditionRegistry& VehicleConditions(){static VehicleConditionRegistry r;return r;}
}
