#include <windows.h>
#include <stdio.h>
#include <psapi.h>

static void dumpMods(HANDLE hp, const char* tag)
{
    HMODULE mods[256]; DWORD need = 0;
    printf("--- %s ---\n", tag);
    if (EnumProcessModules(hp, mods, sizeof(mods), &need)) {
        char nm[MAX_PATH];
        for (DWORD i = 0; i < need / sizeof(HMODULE); i++) {
            if (GetModuleFileNameExA(hp, mods[i], nm, sizeof(nm)))
                printf("  %p %s\n", (void*)mods[i], nm);
        }
    }
    fflush(stdout);
}

int main() {
    const char* exe = "C:/srvtest/Server.exe";
    STARTUPINFOA si; PROCESS_INFORMATION pi;
    ZeroMemory(&si, sizeof(si)); si.cb = sizeof(si); ZeroMemory(&pi, sizeof(pi));
    if (!CreateProcessA(exe, NULL, NULL, NULL, FALSE, CREATE_SUSPENDED, NULL, "C:/srvtest", &si, &pi)) {
        printf("create fail\n"); return 1;
    }
    HANDLE hp = OpenProcess(PROCESS_QUERY_INFORMATION | PROCESS_VM_READ, FALSE, pi.dwProcessId);
    dumpMods(hp, "suspended-at-entry");
    ResumeThread(pi.hThread);
    Sleep(6000);   // banner printed, loader done, threads up, modules NOT yet loaded
    dumpMods(hp, "after-6s");
    // find kernel32 + user32 bases in target, print LoadLibraryExW/W + MessageBoxW addrs
    HMODULE hk = GetModuleHandleA("kernel32.dll");
    ULONG64 offEx = (ULONG64)GetProcAddress(hk, "LoadLibraryExW") - (ULONG64)hk;
    ULONG64 offW = (ULONG64)GetProcAddress(hk, "LoadLibraryW") - (ULONG64)hk;
    HMODULE hu = GetModuleHandleA("user32.dll");
    ULONG64 offMsg = (ULONG64)GetProcAddress(hu, "MessageBoxW") - (ULONG64)hu;
    HMODULE mods[256]; DWORD need = 0;
    if (EnumProcessModules(hp, mods, sizeof(mods), &need)) {
        char nm[MAX_PATH];
        for (DWORD i = 0; i < need / sizeof(HMODULE); i++) {
            if (!GetModuleFileNameExA(hp, mods[i], nm, sizeof(nm))) continue;
            if (strstr(nm, "KERNEL32")) printf("TARGET LoadLibraryExW=%p LoadLibraryW=%p\n",
                (void*)((char*)mods[i]+offEx), (void*)((char*)mods[i]+offW));
            if (strstr(nm, "USER32")) printf("TARGET MessageBoxW=%p\n", (void*)((char*)mods[i]+offMsg));
        }
    }
    fflush(stdout);
    TerminateProcess(pi.hProcess, 0);
    CloseHandle(hp);
    return 0;
}
