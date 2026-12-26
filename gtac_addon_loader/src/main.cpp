#include <windows.h>
#include <thread>
#include <chrono>
#include <fstream>
#include "ide_loader.h"

static void LogToFile(const std::string& msg) {
    std::ofstream log("addon_loader.log", std::ios::app);
    if (log.is_open()) {
        log << msg << std::endl;
    }
}

static void WorkerThread() {
    LogToFile("[addon_loader] ASI loaded into GTAIV.exe. Waiting for GTAC resource cache...");

    // Poll until GTAC downloads mods/lapd_pack/vehicles.ide into Caches\ELS-test
    for (int attempt = 0; attempt < 120; ++attempt) {
        std::this_thread::sleep_for(std::chrono::seconds(1));
        IdeLoadResult res = RegisterVehicleIdeFromCache("mods/lapd_pack/vehicles.ide");
        if (res.success) {
            LogToFile("[addon_loader] SUCCESS: " + res.message);
            return;
        }
    }

    LogToFile("[addon_loader] Timed out waiting for mods/lapd_pack/vehicles.ide.");
}

BOOL APIENTRY DllMain(HMODULE hModule, DWORD ul_reason_for_call, LPVOID lpReserved) {
    if (ul_reason_for_call == DLL_PROCESS_ATTACH) {
        DisableThreadLibraryCalls(hModule);
        std::thread(WorkerThread).detach();
    }
    return TRUE;
}
