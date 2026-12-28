#include "module.h"

namespace EntityCore
{
    namespace
    {
        bool Version(
            Galactic3D::Interfaces::INativeState* pState,
            int32_t,
            void*)
        {
            SDK_TRY;
            SDK::State state(pState);
            SDK::StringValue result(kModuleVersion);
            state.Return(result);
            return true;
            SDK_ENDTRY;
        }

        bool ApiVersion(
            Galactic3D::Interfaces::INativeState* pState,
            int32_t,
            void*)
        {
            SDK_TRY;
            SDK::State state(pState);
            SDK::NumberValue result(kApiVersion);
            state.Return(result);
            return true;
            SDK_ENDTRY;
        }

        bool Ready(
            Galactic3D::Interfaces::INativeState* pState,
            int32_t,
            void*)
        {
            SDK_TRY;
            SDK::State state(pState);
            SDK::BooleanValue result(true);
            state.Return(result);
            return true;
            SDK_ENDTRY;
        }
    }

    void RegisterApi()
    {
        SDK::RegisterFunction("version", Version);
        SDK::RegisterFunction("api_version", ApiVersion);
        SDK::RegisterFunction("ready", Ready);
    }

    void UnregisterApi()
    {
        // Entity/state subsystems will release their owned data here.
    }
}
