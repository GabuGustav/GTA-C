// runpreload.c - driver for preload experiment
#include <windows.h>
#include <stdio.h>
#include <psapi.h>
#include <dbghelp.h>

static ULONG64 g_iatEntry = 0;  // address of IAT slot for LoadLibraryW in Server.exe

static int patchIAT(HANDLE hp, ULONG64 exeBase, void* hookAddr)
{
    ULONG sz = 0;
    // read headers locally from the FILE to find IAT (same file = same layout pre-reloc? NO - ASLR slides it).
    // Instead walk remote PE: read DOS+NT headers, find import dir, walk descriptors.
    BYTE hdr[0x1000]; SIZE_T r = 0;
    if (!ReadProcessMemory(hp, (LPCVOID)exeBase, hdr, sizeof(hdr), &r)) return 0;
    PIMAGE_DOS_HEADER dos = (PIMAGE_DOS_HEADER)hdr;
    PIMAGE_NT_HEADERS64 nt = (PIMAGE_NT_HEADERS64)(hdr + dos->e_lfanew);
    ULONG impRVA = nt->OptionalHeader.DataDirectory[IMAGE_DIRECTORY_ENTRY_IMPORT].VirtualAddress;
    // read import descriptors (assume within first 64k)
    BYTE ibuf[8192];
    if (!ReadProcessMemory(hp, (LPCVOID)(exeBase + impRVA), ibuf, sizeof(ibuf), &r)) return 0;
    PIMAGE_IMPORT_DESCRIPTOR imp = (PIMAGE_IMPORT_DESCRIPTOR)ibuf;
    for (; imp->Name; imp++) {
        char dllnm[64] = {0};
        SIZE_T rr = 0;
        ReadProcessMemory(hp, (LPCVOID)(exeBase + imp->Name), dllnm, sizeof(dllnm)-1, &rr);
        if (_stricmp(dllnm, "KERNEL32.dll")) continue;
        // walk thunks: FT RVA = imp->FirstThunk (remote, slid by same base delta as exeBase - prefBase? exe is ASLR: use exeBase directly since RVAs are base-relative)
        ULONG64 ftRVA = imp->FirstThunk, oftRVA = imp->OriginalFirstThunk;
        for (int i = 0; i < 4096; i++) {
            ULONG64 oft = 0, ft = 0;
            ReadProcessMemory(hp, (LPCVOID)(exeBase + oftRVA + i*8), &oft, 8, &rr);
            if (!oft) break;
            if (oft & 0x8000000000000000ULL) continue;
            char fn[128] = {0};
            ReadProcessMemory(hp, (LPCVOID)(exeBase + oft + 2), fn, sizeof(fn)-1, &rr);
            if (!strcmp(fn, "LoadLibraryW")) {
                g_iatEntry = exeBase + ftRVA + i*8;
                ULONG64 cur = 0;
                ReadProcessMemory(hp, (LPCVOID)g_iatEntry, &cur, 8, &rr);
                printf("IAT LoadLibraryW @ %p (currently %p)\n", (void*)g_iatEntry, (void*)cur);
                SIZE_T w = 0;
                ULONG64 ha = (ULONG64)hookAddr;
                WriteProcessMemory(hp, (LPVOID)g_iatEntry, &ha, 8, &w);
                return 1;
            }
        }
    }
    return 0;
}

int main() {
    const char* exe = "C:/srvtest/Server.exe";
    const char* dll = "C:/Users/HomePC/source/repos/auth_module/probe/preload.dll";
    STARTUPINFOA si; PROCESS_INFORMATION pi;
    ZeroMemory(&si, sizeof(si)); si.cb = sizeof(si); ZeroMemory(&pi, sizeof(pi));
    if (!CreateProcessA(exe, NULL, NULL, NULL, FALSE, CREATE_SUSPENDED, NULL, "C:/srvtest", &si, &pi)) {
        printf("create fail\n"); return 1;
    }
    HANDLE hp = OpenProcess(PROCESS_ALL_ACCESS, FALSE, pi.dwProcessId);
    // inject preload.dll
    void* m = VirtualAllocEx(hp, 0, 512, MEM_COMMIT, PAGE_READWRITE);
    SIZE_T w = 0;
    WriteProcessMemory(hp, m, dll, strlen(dll)+1, &w);
    HANDLE t = CreateRemoteThread(hp, 0, 0, (LPTHREAD_START_ROUTINE)LoadLibraryA, m, 0, 0);
    WaitForSingleObject(t, 15000); CloseHandle(t);
    // find preload base + PreHook
    HMODULE hHook = 0;
    HMODULE mods[512]; DWORD need = 0;
    if (EnumProcessModules(hp, mods, sizeof(mods), &need)) {
        char nm[MAX_PATH];
        for (DWORD i = 0; i < need / sizeof(HMODULE); i++) {
            if (GetModuleFileNameExA(hp, mods[i], nm, sizeof(nm)) && strstr(nm, "preload.dll")) {
                hHook = mods[i]; break;
            }
        }
    }
    printf("preload @ %p\n", (void*)hHook);
    HMODULE local = LoadLibraryA(dll);
    ULONG64 off = (char*)GetProcAddress(local, "PreHook") - (char*)local;
    ULONG64 offRes = (char*)GetProcAddress(local, "PreResult") - (char*)local;
    FreeLibrary(local);
    // exe base in target
    HMODULE mods0[8]; DWORD n0 = 0;
    EnumProcessModules(hp, mods0, sizeof(mods0), &n0);
    printf("exe @ %p\n", (void*)mods0[0]);
    if (!patchIAT(hp, (ULONG64)mods0[0], (void*)((char*)hHook + off))) {
        printf("IAT patch FAILED\n"); TerminateProcess(pi.hProcess, 0); return 1;
    }
    printf("IAT patched, resuming\n");
    ResumeThread(pi.hThread);
    Sleep(12000);  // let module phase run
    // read stage + call PreResult remotely
    HMODULE local2 = LoadLibraryA(dll);
    ULONG64 offStage = (char*)GetProcAddress(local2, "PreStage") - (char*)local2;
    ULONG64 fnRes = (ULONG64)hHook + offRes;
    ULONG64 fnStage = (ULONG64)hHook + offStage;
    FreeLibrary(local2);
    HANDLE rt = CreateRemoteThread(hp, 0, 0, (LPTHREAD_START_ROUTINE)fnRes, 0, 0, 0);
    DWORD rc = 0; WaitForSingleObject(rt, 8000); GetExitCodeThread(rt, &rc); CloseHandle(rt);
    printf("PreHook early-load handle=%p\n", (void*)(ULONG64)rc);
    HANDLE rt2 = CreateRemoteThread(hp, 0, 0, (LPTHREAD_START_ROUTINE)fnStage, 0, 0, 0);
    DWORD stg = 0; WaitForSingleObject(rt2, 8000); GetExitCodeThread(rt2, &stg); CloseHandle(rt2);
    printf("PreHook stage=%u\n", stg);
    // also read g via direct memory? skip; rax is enough + check server log
    TerminateProcess(pi.hProcess, 0);
    CloseHandle(hp);
    printf("--- server module lines ---\n");
    FILE* f = fopen("C:/srvtest/logs", "r");
    if (f) {
        char line[1024];
        while (fgets(line, sizeof(line), f)) {
            if (strstr(line, "odule")) printf("%s", line);
        }
        fclose(f);
    }
    return 0;
}
