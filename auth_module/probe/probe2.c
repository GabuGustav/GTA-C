#include <windows.h>
#include <stdio.h>

static void tryLoad(const wchar_t* desc, const wchar_t* path, DWORD flags, int useEx)
{
    SetLastError(0);
    HMODULE h = useEx ? LoadLibraryExW(path, NULL, flags) : LoadLibraryW(path);
    DWORD e = GetLastError();
    if (h) { printf("[OK]   %ls -> %p\n", desc, (void*)h); FreeLibrary(h); }
    else   { printf("[FAIL] %ls -> err=%lu\n", desc, (unsigned long)e); }
}

int main()
{
    const wchar_t* srv = L"c:/Program Files (x86)/Steam/steamapps/common/Grand Theft Auto IV/GTAC-Server-Win64-1.7.1";
    SetCurrentDirectoryW(srv);

    // engine uses src="modules/auth_module.dll" (relative, forward slash)
    tryLoad(L"cwd=server LoadLibraryW relative", L"modules/auth_module.dll", 0, 0);
    tryLoad(L"cwd=server LoadLibraryExW ALTERED relative", L"modules/auth_module.dll", LOAD_WITH_ALTERED_SEARCH_PATH, 1);
    tryLoad(L"cwd=server LoadLibraryExW default(0) relative", L"modules/auth_module.dll", 0, 1);

    // simulate hardened loader: only System32 searchable
    SetDefaultDllDirectories(LOAD_LIBRARY_SEARCH_SYSTEM32);
    tryLoad(L"SYSTEM32-only LoadLibraryW relative", L"modules/auth_module.dll", 0, 0);
    tryLoad(L"SYSTEM32-only LoadLibraryExW relative", L"modules/auth_module.dll", 0, 1);

    // sanity: absolute path
    SetDefaultDllDirectories(LOAD_LIBRARY_SEARCH_DEFAULT_DIRS);
    tryLoad(L"absolute path", L"c:/Program Files (x86)/Steam/steamapps/common/Grand Theft Auto IV/GTAC-Server-Win64-1.7.1/modules/auth_module.dll", 0, 0);
    return 0;
}
