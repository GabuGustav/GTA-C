// main.cpp - GTAC Native Auth Module entry point
// Follows the mod_sqlite/mod_mysql reference pattern:
//   MODULE_MAIN("name") generates RegisterModule/UnregisterModule,
//   ModuleRegister()/ModuleUnregister() are our hooks.
//
// NOTE: we do NOT use MODULE_MAIN directly: its generated entry lets C++
// exceptions (GALACTIC_CALL throws) cross the DLL boundary into the engine,
// which reports a generic "failed to load". Our entry catches everything,
// logs each step to auth_module_boot.log, and returns nullptr on failure.
//
// NOTE: SDKHelper.h's inline ::RegisterModule(void*, IModuleInterface*, name)
// already calls ModuleRegister() internally (line 106) - we must NOT call it
// twice or every function gets registered twice.

#include "pch.h"
#include "lnauth.h"

#include <cstdio>

// g_pModule definition (extern declared in SDKHelper.h)
CModule* g_pModule = nullptr;

void bootLog(const char* msg)
{
    FILE* f = fopen("auth_module_boot.log", "a");
    if (f) { fprintf(f, "[lnauth] %s\n", msg); fclose(f); }
}

// The module's internal name (also used for the namespace: module.lnauth.*)
#define LNAUTH_NAME "lnauth"

extern "C" DLL_EXPORT void* RegisterModule(void* p, Galactic3D::Interfaces::IModuleInterface* pModuleInterface)
{
    bootLog("RegisterModule enter");
    try
    {
        void* mod = ::RegisterModule(p, pModuleInterface, LNAUTH_NAME);
        bootLog("RegisterModule success");
        return mod;
    }
    catch (const std::exception& e)
    {
        char buf[256];
        snprintf(buf, sizeof(buf), "RegisterModule FAIL: %s", e.what());
        bootLog(buf);
        return nullptr;
    }
    catch (...)
    {
        bootLog("RegisterModule FAIL: unknown");
        return nullptr;
    }
}

extern "C" DLL_EXPORT void UnregisterModule(void* pUser)
{
    bootLog("UnregisterModule");
    try
    {
        ModuleUnregister();
        delete (CModule*)pUser;
    }
    catch (...) {}
}

void ModuleRegister()
{
    bootLog("ModuleRegister enter");
    LN::RegisterFunctions();
}

void ModuleUnregister()
{
    bootLog("ModuleUnregister");
}


