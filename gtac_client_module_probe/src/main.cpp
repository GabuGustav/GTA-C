#include <windows.h>
#include <cstdio>
#include <cstring>
#include <exception>

#include "GalacticInterfaces.h"
#include "SDKHelper.h"

static HMODULE g_moduleHandle = nullptr;

static void LogToFile(const char* message)
{
    char path[MAX_PATH] = {};
    DWORD length = 0;

    if (g_moduleHandle)
        length = GetModuleFileNameA(g_moduleHandle, path, MAX_PATH);

    if (length > 0 && length < MAX_PATH)
    {
        char* slash = strrchr(path, '\\');
        char* forwardSlash = strrchr(path, '/');
        char* separator = slash;

        if (!separator || (forwardSlash && forwardSlash > separator))
            separator = forwardSlash;

        if (separator)
            *(separator + 1) = '\0';
        else
            path[0] = '\0';

        strncat_s(path, MAX_PATH, "client_module_probe.log", _TRUNCATE);
    }
    else
    {
        strcpy_s(path, "client_module_probe.log");
    }

    FILE* file = nullptr;
    if (fopen_s(&file, path, "a") != 0 || !file)
    {
        char tempPath[MAX_PATH] = {};
        DWORD tempLength = GetTempPathA(MAX_PATH, tempPath);
        if (tempLength == 0 || tempLength >= MAX_PATH)
            return;

        if (strcat_s(tempPath, MAX_PATH, "client_module_probe.log") != 0)
            return;

        if (fopen_s(&file, tempPath, "a") != 0 || !file)
            return;
    }

    SYSTEMTIME now = {};
    GetLocalTime(&now);
    std::fprintf(
        file,
        "[%04u-%02u-%02u %02u:%02u:%02u.%03u] [client_probe] %s\n",
        now.wYear, now.wMonth, now.wDay,
        now.wHour, now.wMinute, now.wSecond, now.wMilliseconds,
        message ? message : "(null)"
    );
    std::fclose(file);
}

static bool ProbePing(
    Galactic3D::Interfaces::INativeState* state,
    int32_t,
    void*
)
{
    LogToFile("JavaScript called module.client_probe.ping()");

    const Galactic3D::Result result =
        state->ReturnStringZ("client module probe: alive");

    if (Galactic3D::Failed(result))
    {
        LogToFile("ProbePing failed while returning its result.");
        return false;
    }

    return true;
}

void ModuleRegister()
{
    LogToFile("ModuleRegister entered.");

    SDK::RegisterFunction("ping", &ProbePing);

    LogToFile("Registered script function: module.client_probe.ping()");
    SDK::Log("client_module_probe: module registered successfully");
}

void ModuleUnregister()
{
    LogToFile("ModuleUnregister entered.");
}

extern "C" DLL_EXPORT void* RegisterModule(
    void* user,
    Galactic3D::Interfaces::IModuleInterface* moduleInterface
)
{
    LogToFile("RegisterModule exported entry point called.");

    try
    {
        void* module = ::RegisterModule(user, moduleInterface, "client_probe");

        LogToFile(module
            ? "RegisterModule completed successfully."
            : "RegisterModule returned nullptr; SDK registration failed.");

        return module;
    }
    catch (const std::exception& error)
    {
        char message[512] = {};
        sprintf_s(message, "RegisterModule threw std::exception: %s", error.what());
        LogToFile(message);
        return nullptr;
    }
    catch (...)
    {
        LogToFile("RegisterModule threw an unknown exception.");
        return nullptr;
    }
}

extern "C" DLL_EXPORT void UnregisterModule(void* user)
{
    LogToFile("UnregisterModule exported entry point called.");

    try
    {
        ModuleUnregister();
    }
    catch (...)
    {
        LogToFile("ModuleUnregister threw an exception.");
    }

    delete static_cast<CModule*>(user);
    g_pModule = nullptr;
}

BOOL APIENTRY DllMain(HMODULE module, DWORD reason, LPVOID)
{
    if (reason == DLL_PROCESS_ATTACH)
    {
        g_moduleHandle = module;
        DisableThreadLibraryCalls(module);
    }
    return TRUE;
}
