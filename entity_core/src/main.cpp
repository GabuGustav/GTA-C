#include "module.h"

#include <exception>

CModule* g_pModule = nullptr;

void ModuleRegister()
{
    EntityCore::RegisterApi();
    SDK::Log("EntityCore: module registered.");
}

void ModuleUnregister()
{
    EntityCore::UnregisterApi();
}

extern "C" DLL_EXPORT void* RegisterModule(
    void* userData,
    Galactic3D::Interfaces::IModuleInterface* moduleInterface)
{
    try
    {
        return ::RegisterModule(
            userData,
            moduleInterface,
            EntityCore::kModuleNamespace);
    }
    catch (const std::exception& error)
    {
        if (moduleInterface)
            moduleInterface->SetError(error.what());
        return nullptr;
    }
    catch (...)
    {
        if (moduleInterface)
            moduleInterface->SetError("EntityCore: unknown module registration failure.");
        return nullptr;
    }
}

extern "C" DLL_EXPORT void UnregisterModule(void* userData)
{
    try
    {
        ModuleUnregister();
        delete static_cast<CModule*>(userData);
        g_pModule = nullptr;
    }
    catch (...)
    {
        // Do not allow exceptions to escape the module unload boundary.
        g_pModule = nullptr;
    }
}
