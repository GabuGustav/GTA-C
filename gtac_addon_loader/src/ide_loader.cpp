#include "ide_loader.h"
#include <windows.h>
#include <shlobj.h>
#include <filesystem>
#include <fstream>

namespace fs = std::filesystem;

static uintptr_t GetGtaIvBase() {
    return reinterpret_cast<uintptr_t>(GetModuleHandleA("GTAIV.exe"));
}

static bool CallLoadObjectTypesSafe(const char* fullPath) {
    uintptr_t base = GetGtaIvBase();
    if (!base) return false;

    using LoadObjectTypesFn = void(__cdecl*)(const char*);
    auto fn = reinterpret_cast<LoadObjectTypesFn>(base + 0x4D46A0);

    __try {
        fn(fullPath);
        return true;
    }
    __except (EXCEPTION_EXECUTE_HANDLER) {
        return false;
    }
}

static std::string FindFileInGtacCache(const std::string& relativePath) {
    fs::path rel(relativePath);
    if (fs::exists(rel)) {
        return fs::canonical(rel).string();
    }

    char localAppData[MAX_PATH] = { 0 };
    if (SUCCEEDED(SHGetFolderPathA(nullptr, CSIDL_LOCAL_APPDATA, nullptr, 0, localAppData))) {
        // Exact GTAC client cache directory
        fs::path cacheRoot = fs::path(localAppData) / "Jack's Mini Network" / "Grand Theft Auto Connected" / "Caches";
        if (fs::exists(cacheRoot)) {
            std::string targetSuffix = rel.generic_string();
            for (const auto& entry : fs::recursive_directory_iterator(
                cacheRoot, fs::directory_options::skip_permission_denied)) {
                if (!entry.is_regular_file()) continue;
                std::string generic = entry.path().generic_string();
                if (generic.size() >= targetSuffix.size() &&
                    generic.compare(generic.size() - targetSuffix.size(), targetSuffix.size(), targetSuffix) == 0) {
                    return entry.path().string();
                }
            }
        }
    }
    return "";
}

IdeLoadResult RegisterVehicleIdeFromCache(const std::string& relativeIdePath) {
    IdeLoadResult res{ false, "", "" };

    std::string fullPath = FindFileInGtacCache(relativeIdePath);
    if (fullPath.empty()) {
        res.message = "Waiting for '" + relativeIdePath + "' in GTAC Caches...";
        return res;
    }

    res.resolvedPath = fullPath;

    if (CallLoadObjectTypesSafe(fullPath.c_str())) {
        res.success = true;
        res.message = "Registered IDE into CModelInfo: " + fullPath;
    } else {
        res.success = false;
        res.message = "Exception calling CFileLoader::LoadObjectTypes.";
    }
    return res;
}
