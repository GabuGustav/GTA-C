// preload.c - THE experiment.
// 1. Create Server.exe suspended.
// 2. Patch its import entry for LoadLibraryW -> our PreHook (injected DLL).
// 3. PreHook loads probemod.dll EARLY (loader idle, known-good conditions),
//    records handle + error, then restores the import and returns the handle.
// 4. Resume. If the module phase succeeds -> loader-lock/timing confirmed.
#include <windows.h>
#include <stdio.h>

static HMODULE g_h = NULL;
static DWORD g_err = 0;
static wchar_t g_path[512] = L"";
__declspec(dllexport) volatile LONG g_stage = 0;

// Runs INSIDE Server.exe. Signature matches LoadLibraryW.
__declspec(dllexport) HMODULE WINAPI PreHook(LPCWSTR lp)
{
    g_stage = 1;
    if (lp) wcsncpy(g_path, lp, 511);
    g_stage = 2;
    // LoadLibraryExW via GetModuleHandle+GetProcAddress (no patched imports used).
    HMODULE k = GetModuleHandleW(L"kernel32.dll");
    g_stage = 3;
    HMODULE(WINAPI *ex)(LPCWSTR, HANDLE, DWORD) = (void*)GetProcAddress(k, "LoadLibraryExW");
    g_stage = 4;
    HMODULE h = ex(lp, NULL, 0);
    g_stage = 5;
    g_h = h;
    g_err = (h ? 0 : GetLastError());
    g_stage = 6;
    return h;
}

__declspec(dllexport) HMODULE PreResult(DWORD* err, wchar_t* path)
{
    if (err) *err = g_err;
    if (path) wcscpy(path, g_path);
    return g_h;
}

__declspec(dllexport) LONG PreStage(void) { return g_stage; }

BOOL WINAPI DllMain(HINSTANCE h, DWORD r, LPVOID x) { return TRUE; }
