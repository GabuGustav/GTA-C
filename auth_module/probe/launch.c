#include <windows.h>
#include <stdio.h>
#include <psapi.h>
int main() {
    const char* exe = "C:/srvtest/Server.exe";
    const char* dll = "C:/Users/HomePC/source/repos/auth_module/probe/hookload.dll";
    STARTUPINFOA si; PROCESS_INFORMATION pi;
    ZeroMemory(&si, sizeof(si)); si.cb = sizeof(si);
    ZeroMemory(&pi, sizeof(pi));
    if (!CreateProcessA(exe, NULL, NULL, NULL, FALSE, CREATE_SUSPENDED, NULL, "C:/srvtest", &si, &pi)) {
        printf("create fail %lu\n", GetLastError()); return 1;
    }
    void* m = VirtualAllocEx(pi.hProcess, 0, 512, MEM_COMMIT, PAGE_READWRITE);
    SIZE_T w = 0;
    WriteProcessMemory(pi.hProcess, m, dll, strlen(dll)+1, &w);
    HANDLE t = CreateRemoteThread(pi.hProcess, 0, 0, (LPTHREAD_START_ROUTINE)LoadLibraryA, m, 0, 0);
    WaitForSingleObject(t, 8000); CloseHandle(t);
    printf("injected, resuming\n");
    ResumeThread(pi.hThread);
    // wait for the server banner in the log = loader released, main thread alive
    for (int i = 0; i < 100; i++) {
        Sleep(300);
        FILE* f = fopen("C:/srvtest/logs", "r");
        if (f) {
            char buf[8192]; size_t n = fread(buf, 1, sizeof(buf)-1, f); fclose(f);
            buf[n] = 0;
            if (strstr(buf, "Galactic 1.2.0")) break;
        }
    }
    printf("banner seen, arming logger\n");
    // find hookload.dll in target, call ArmLogger remotely
    HANDLE hp = OpenProcess(PROCESS_QUERY_INFORMATION | PROCESS_VM_READ, FALSE, pi.dwProcessId);
    HMODULE hHook = 0;
    if (hp) {
        HMODULE mods[512]; DWORD need = 0;
        if (EnumProcessModules(hp, mods, sizeof(mods), &need)) {
            char nm[MAX_PATH];
            for (DWORD i = 0; i < need / sizeof(HMODULE); i++) {
                if (GetModuleFileNameExA(hp, mods[i], nm, sizeof(nm)) && strstr(nm, "hookload.dll")) {
                    hHook = mods[i]; break;
                }
            }
        }
    }
    if (hHook) {
        HMODULE local = LoadLibraryA(dll);
        FARPROC lf = GetProcAddress(local, "ArmLogger");
        ULONG64 off = (char*)lf - (char*)local;
        HANDLE at = CreateRemoteThread(pi.hProcess, 0, 0,
            (LPTHREAD_START_ROUTINE)((char*)hHook + off), 0, 0, 0);
        WaitForSingleObject(at, 8000); CloseHandle(at);
        FreeLibrary(local);
        printf("armed\n");
    } else printf("hook dll not found in target\n");
    if (hp) CloseHandle(hp);
    WaitForSingleObject(pi.hProcess, 25000);
    TerminateProcess(pi.hProcess, 0);
    printf("done\n");
    return 0;
}
