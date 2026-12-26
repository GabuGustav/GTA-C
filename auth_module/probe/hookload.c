// hookload.c - inject into Server.exe, hook LoadLibraryExW + LoadLibraryW,
// print every attempt + error code. Usage: hookload.exe <pid>
#define _WIN32_WINNT 0x0600
#include <windows.h>
#include <stdio.h>
#include <wchar.h>
#include <winternl.h>
#include <dbghelp.h>

static HMODULE(WINAPI *RealLLEW)(LPCWSTR, HANDLE, DWORD) = NULL;
static HMODULE(WINAPI *RealLLW)(LPCWSTR) = NULL;
static HMODULE(WINAPI *RealLLEA)(LPCSTR, HANDLE, DWORD) = NULL;
static HMODULE(WINAPI *RealLLA)(LPCSTR) = NULL;
static FILE* g_log = NULL;

static void wlog(const wchar_t* fmt, ...)
{
    if (!g_log) g_log = fopen("C:/srvtest/hook.log", "a");
    if (!g_log) return;
    va_list ap; va_start(ap, fmt);
    char path[1024]; WideCharToMultiByte(CP_UTF8, 0, NULL, 0, NULL, 0, NULL, NULL);
    wchar_t wbuf[1024]; _vsnwprintf(wbuf, 1024, fmt, ap); va_end(ap);
    char buf[2048]; WideCharToMultiByte(CP_UTF8, 0, wbuf, -1, buf, sizeof(buf), NULL, NULL);
    fprintf(g_log, "%s\n", buf); fflush(g_log);
}

HMODULE WINAPI HookLLEW(LPCWSTR lp, HANDLE hf, DWORD flags)
{
    SetLastError(0);
    HMODULE h = RealLLEW(lp, hf, flags);
    DWORD e = GetLastError();
    wlog(L"LLEW('%ls', flags=0x%x) -> %p err=%u", lp ? lp : L"(null)", (unsigned)flags, (void*)h, (unsigned)e);
    return h;
}

HMODULE WINAPI HookLLW(LPCWSTR lp)
{
    SetLastError(0);
    HMODULE h = RealLLW(lp);
    DWORD e = GetLastError();
    wlog(L"LLW('%ls') -> %p err=%u", lp ? lp : L"(null)", (void*)h, (unsigned)e);
    return h;
}

static int patchIAT(HMODULE mod, const char* dll, const char* func, void* hook, void** real)
{
    ULONG sz = 0;
    PIMAGE_IMPORT_DESCRIPTOR imp = (PIMAGE_IMPORT_DESCRIPTOR)ImageDirectoryEntryToData(
        mod, TRUE, IMAGE_DIRECTORY_ENTRY_IMPORT, &sz);
    if (!imp) return 0;
    for (; imp->Name; imp++) {
        const char* name = (const char*)((BYTE*)mod + imp->Name);
        if (_stricmp(name, dll)) continue;
        PIMAGE_THUNK_DATA oft = (PIMAGE_THUNK_DATA)((BYTE*)mod + imp->OriginalFirstThunk);
        PIMAGE_THUNK_DATA ft  = (PIMAGE_THUNK_DATA)((BYTE*)mod + imp->FirstThunk);
        for (; oft->u1.AddressOfData; oft++, ft++) {
            if (IMAGE_SNAP_BY_ORDINAL(oft->u1.Ordinal)) continue;
            PIMAGE_IMPORT_BY_NAME ibn = (PIMAGE_IMPORT_BY_NAME)((BYTE*)mod + oft->u1.AddressOfData);
            if (!strcmp((char*)ibn->Name, func)) {
                DWORD old;
                *real = (void*)ft->u1.Function;
                VirtualProtect(&ft->u1.Function, sizeof(void*), PAGE_READWRITE, &old);
                ft->u1.Function = (ULONGLONG)hook;
                VirtualProtect(&ft->u1.Function, sizeof(void*), old, &old);
                return 1;
            }
        }
    }
    return 0;
}

HMODULE WINAPI HookLLEA(LPCSTR lp, HANDLE hf, DWORD flags)
{
    SetLastError(0);
    HMODULE h = RealLLEA(lp, hf, flags);
    DWORD e = GetLastError();
    wlog(L"LLEA('%hs', flags=0x%x) -> %p err=%u", lp ? lp : "(null)", (unsigned)flags, (void*)h, (unsigned)e);
    return h;
}

HMODULE WINAPI HookLLA(LPCSTR lp)
{
    SetLastError(0);
    HMODULE h = RealLLA(lp);
    DWORD e = GetLastError();
    wlog(L"LLA('%hs') -> %p err=%u", lp ? lp : "(null)", (void*)h, (unsigned)e);
    return h;
}

typedef NTSTATUS(NTAPI *LdrLoadDll_t)(PWCHAR, ULONG, PUNICODE_STRING, PHANDLE);
static LdrLoadDll_t RealLdrLoadDll = NULL;

static void* g_tramp = NULL;   // executable copy of original prologue
volatile LONG g_hitCount = 0;
static HANDLE g_hOut = INVALID_HANDLE_VALUE;

static void rawlog(const char* s)
{
    if (g_hOut == INVALID_HANDLE_VALUE)
        g_hOut = CreateFileA("C:/srvtest/ldrtrace.txt", GENERIC_WRITE, FILE_SHARE_READ,
                             NULL, CREATE_ALWAYS, FILE_ATTRIBUTE_NORMAL, NULL);
    if (g_hOut != INVALID_HANDLE_VALUE) {
        DWORD w = 0;
        WriteFile(g_hOut, s, (DWORD)strlen(s), &w, NULL);
        WriteFile(g_hOut, "\r\n", 2, &w, NULL);
    }
}

NTSTATUS NTAPI HookLdrLoadDll(PWCHAR path, ULONG flags, PUNICODE_STRING name, PHANDLE out)
{
    // counter first (no I/O): even if the trampoline call misbehaves we count the hit
    InterlockedIncrement(&g_hitCount);
    LdrLoadDll_t orig = (LdrLoadDll_t)g_tramp;
    wlog(L"hook: calling tramp=%p for '%ls'", g_tramp, L"?");
    NTSTATUS st = orig(path, flags, name, out);
    wchar_t nm[256]; wcsncpy(nm, name && name->Buffer ? name->Buffer : L"(null)", 255); nm[255] = 0;
    wlog(L"hook done: '%ls' -> 0x%x h=%p", nm, (unsigned)st, out ? (void*)*out : NULL);
    return st;
}

BYTE g_saved[16];

static void hookNtdll()
{
    // synchronize: wait until the process main thread is out of the loader
    // (server prints its banner early); this avoids hooking while DLLs that
    // OUR OWN hook dll depends on are still being resolved for us.
    Sleep(2500);
    HMODULE ntdll = GetModuleHandleW(L"ntdll.dll");
    void* p = (void*)GetProcAddress(ntdll, "LdrLoadDll");
    char dbg[128];
    if (p) {
        BYTE* bb = (BYTE*)p;
        snprintf(dbg, sizeof(dbg), "prologue: %02X %02X %02X %02X %02X %02X",
                 bb[0], bb[1], bb[2], bb[3], bb[4], bb[5]);
        wlog(L"%hs", dbg);
        RealLdrLoadDll = (LdrLoadDll_t)p;
        DWORD old;
        BYTE* b = (BYTE*)p;
        // trampoline: original 16 bytes + jump back to p+16
        g_tramp = VirtualAlloc(NULL, 32, MEM_COMMIT | MEM_RESERVE, PAGE_EXECUTE_READWRITE);
        BYTE* t = (BYTE*)g_tramp;
        memcpy(t, b, 16);
        t[16] = 0x48; t[17] = 0xB8;                 // mov rax, p+16
        *(void**)(t + 18) = (void*)(b + 16);
        t[26] = 0xFF; t[27] = 0xE0;                 // jmp rax
        // patch target: mov rax, HookLdrLoadDll; jmp rax (12 bytes)
        memcpy(g_saved, b, 16);
        if (!VirtualProtect(b, 16, PAGE_EXECUTE_READWRITE, &old)) {
            wlog(L"VP fail %u", (unsigned)GetLastError());
            return;
        }
        b[0] = 0x48; b[1] = 0xB8;
        *(void**)(b + 2) = (void*)HookLdrLoadDll;
        b[10] = 0xFF; b[11] = 0xE0;
        memset(b + 12, 0xCC, 4);
        VirtualProtect(b, 16, old, &old);
        FlushInstructionCache(GetCurrentProcess(), b, 16);
        wlog(L"ntdll LdrLoadDll hooked at %p tramp=%p", p, g_tramp);
    } else {
        wlog(L"ntdll LdrLoadDll NOT FOUND");
    }
}

static void hookNtdll();
static void hookNtOpenFile();
static void ntraw(const char* s, DWORD n);

static DWORD WINAPI hookThread(LPVOID p)
{
    wlog(L"hookThread running in pid=%u", (unsigned)GetCurrentProcessId());
    hookNtdll();
    ntraw("SELFTEST", 8);
    wlog(L"selftest ntraw done");
    hookNtOpenFile();
    return 0;
}

// ---- NtOpenFile syscall logger: fires once per DLL file resolution ----
typedef NTSTATUS(NTAPI *NtOpenFile_t)(PHANDLE, ACCESS_MASK, POBJECT_ATTRIBUTES,
                                      PIO_STATUS_BLOCK, ULONG, ULONG);
static NtOpenFile_t RealNtOpenFile = NULL;
static HANDLE g_ntLog = INVALID_HANDLE_VALUE;
volatile LONG g_ntHits = 0;
volatile LONG g_armed = 0;

static void ntraw(const char* s, DWORD n)
{
    NTSTATUS (*wr)(HANDLE, HANDLE, PVOID, PVOID, PIO_STATUS_BLOCK, PVOID, ULONG, PLARGE_INTEGER, PULONG)
        = (void*)GetProcAddress(GetModuleHandleW(L"ntdll.dll"), "NtWriteFile");
    if (!wr) { wlog(L"ntraw: no NtWriteFile"); return; }
    if (g_ntLog == INVALID_HANDLE_VALUE) {
        wlog(L"ntraw: about to create trace file");
        UNICODE_STRING up; OBJECT_ATTRIBUTES oa; IO_STATUS_BLOCK iosb;
        static WCHAR wp[] = L"\\??\\C:\\srvtest\\nttrace.txt";
        up.Buffer = wp; up.Length = (USHORT)(wcslen(wp) * 2); up.MaximumLength = up.Length + 2;
        InitializeObjectAttributes(&oa, &up, OBJ_CASE_INSENSITIVE, NULL, NULL);
        NtOpenFile_t opener = (NtOpenFile_t)GetProcAddress(GetModuleHandleW(L"ntdll.dll"), "NtOpenFile");
        HANDLE h = INVALID_HANDLE_VALUE;
        NTSTATUS st = opener(&h, FILE_APPEND_DATA | SYNCHRONIZE, &oa, &iosb,
                             FILE_SHARE_READ | FILE_SHARE_WRITE,
                             FILE_SYNCHRONOUS_IO_NONALERT | FILE_NON_DIRECTORY_FILE);
        wlog(L"ntraw: opener -> 0x%x", (unsigned)st);
        if (st == 0) g_ntLog = h;
        else return;
    }
    IO_STATUS_BLOCK iosb;
    NTSTATUS ws = wr(g_ntLog, 0, 0, 0, &iosb, (PVOID)s, n, 0, 0);
    (void)ws;
}

NTSTATUS NTAPI HookNtOpenFile(PHANDLE fh, ACCESS_MASK acc, POBJECT_ATTRIBUTES oa,
                              PIO_STATUS_BLOCK iosb, ULONG share, ULONG opts)
{
    InterlockedIncrement(&g_ntHits);
    if (!g_armed) return RealNtOpenFile(fh, acc, oa, iosb, share, opts);
    // log BEFORE the call too: if RealNtOpenFile crashes we still have the path.
    // use stack buffer only; WideCharToMultiByte is in kernel32 (already loaded).
    if (oa && oa->ObjectName && oa->ObjectName->Buffer && oa->ObjectName->Length < 1000) {
        USHORT nch = oa->ObjectName->Length / 2;
        char n8[1100]; int n = WideCharToMultiByte(CP_UTF8, 0, oa->ObjectName->Buffer, nch, n8, 500, 0, 0);
        if (n > 0) {
            n8[n] = 0;
            if (strstr(n8, ".dll") || strstr(n8, ".DLL")) {
                char line[1200]; int nn = 0;
                line[0]='O';line[1]='P';line[2]='E';line[3]='N';line[4]=' ';
                for (int k = 0; k < n && nn < 1000; k++) line[5+(nn++)] = n8[k];
                line[5+nn]='.';
                ntraw(line, (DWORD)(6+nn));
                // marker: prove ntraw itself completed
                ntraw("FLUSHMARK", 9);
            }
        }
    }
    NTSTATUS st = RealNtOpenFile(fh, acc, oa, iosb, share, opts);
    {
        // hand-rolled hex status
        char st8[40]; const char* hexd = "0123456789ABCDEF";
        unsigned u = (unsigned)st;
        st8[0]='>';st8[1]=' ';
        for (int k = 0; k < 8; k++) st8[2+k] = hexd[(u >> (28-4*k)) & 0xF];
        ntraw(st8, 10);
    }
    return st;
}

static void hookNtOpenFile()
{
    HMODULE ntdll = GetModuleHandleW(L"ntdll.dll");
    void* p = (void*)GetProcAddress(ntdll, "NtOpenFile");
    BYTE* b = (BYTE*)p;
    void* tramp = VirtualAlloc(NULL, 32, MEM_COMMIT | MEM_RESERVE, PAGE_EXECUTE_READWRITE);
    BYTE* t = (BYTE*)tramp;
    memcpy(t, b, 16);
    t[16] = 0x48; t[17] = 0xB8; *(void**)(t + 18) = (void*)(b + 16);
    t[26] = 0xFF; t[27] = 0xE0;
    DWORD old;
    RealNtOpenFile = (NtOpenFile_t)tramp;
    if (!VirtualProtect(b, 16, PAGE_EXECUTE_READWRITE, &old)) { wlog(L"NtOpen VP fail"); return; }
    b[0] = 0x48; b[1] = 0xB8; *(void**)(b + 2) = (void*)HookNtOpenFile;
    b[10] = 0xFF; b[11] = 0xE0; memset(b + 12, 0xCC, 4);
    VirtualProtect(b, 16, old, &old);
    FlushInstructionCache(GetCurrentProcess(), b, 16);
    wlog(L"NtOpenFile hooked at %p", p);
}

BOOL WINAPI DllMain(HINSTANCE h, DWORD r, LPVOID x)
{
    if (r == DLL_PROCESS_ATTACH) {
        DisableThreadLibraryCalls(h);
        // DO NOT hook here: loader lock is held. Spin a thread that waits for
        // the server banner (loader released, threads running), then hook.
        CreateThread(NULL, 0, hookThread, NULL, 0, NULL);
    }
    return TRUE;
}

// Export: arm the logger only right before the module-load phase, from outside.
__declspec(dllexport) void ArmLogger(void) { InterlockedExchange(&g_armed, 1); }
