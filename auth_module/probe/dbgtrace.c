// dbgtrace.c - break on kernel32!LoadLibraryExW in Server.exe, log path+flags+return
#include <windows.h>
#include <stdio.h>
#include <psapi.h>
static FILE* g_log=NULL;
static void lg(const char* f,...){va_list ap;va_start(ap,f);char b[2048];vsnprintf(b,sizeof(b),f,ap);va_end(ap);fputs(b,g_log);fputc(10,g_log);fflush(g_log);printf("%s\n",b);}
static ULONG64 g_ll = 0;    // LoadLibraryExW
static ULONG64 g_llw = 0;   // LoadLibraryW
static BYTE g_saved = 0;
static BYTE g_savedW = 0;
static int g_hits = 0;
static const char* g_which = "?";

static DWORD readWStr(HANDLE hp, ULONG64 addr, wchar_t* out, int maxch)
{
    SIZE_T r = 0; ULONG64 p = 0;
    // rcx may be the string pointer directly (LoadLibraryW) or point at it
    // (LoadLibraryExW thunk). Try direct first.
    wchar_t probe[4] = {0};
    if (ReadProcessMemory(hp, (LPCVOID)addr, probe, sizeof(probe), &r) && probe[0] > 31 && probe[0] < 0xE000) {
        if (!ReadProcessMemory(hp, (LPCVOID)addr, out, maxch * 2, &r)) return 0;
        out[maxch - 1] = 0; return 1;
    }
    if (!ReadProcessMemory(hp, (LPCVOID)addr, &p, 8, &r) || !p) return 0;
    if (!ReadProcessMemory(hp, (LPCVOID)p, out, maxch * 2, &r)) return 0;
    out[maxch - 1] = 0; return 1;
}

static ULONG64 findLL(HANDLE hp, const char* name)
{
    HMODULE hk = GetModuleHandleA("kernel32.dll");
    ULONG64 off = (ULONG64)GetProcAddress(hk, name) - (ULONG64)hk;
    HMODULE mods[256]; DWORD need = 0;
    if (!EnumProcessModules(hp, mods, sizeof(mods), &need)) return 0;
    char nm[MAX_PATH];
    for (DWORD i = 0; i < need / sizeof(HMODULE); i++) {
        if (GetModuleFileNameExA(hp, mods[i], nm, sizeof(nm)) && strstr(nm, "KERNEL32")) {
            return (ULONG64)mods[i] + off;
        }
    }
    return 0;
}

static void armBp(HANDLE hp, ULONG64 addr, BYTE* saved)
{
    BYTE cc = 0xCC; SIZE_T r = 0, w = 0;
    ReadProcessMemory(hp, (LPCVOID)addr, saved, 1, &r);
    WriteProcessMemory(hp, (LPVOID)addr, &cc, 1, &w);
    FlushInstructionCache(hp, (LPCVOID)addr, 1);
}

static void disarmBp(HANDLE hp, ULONG64 addr, BYTE saved)
{
    SIZE_T w = 0;
    WriteProcessMemory(hp, (LPVOID)addr, &saved, 1, &w);
    FlushInstructionCache(hp, (LPCVOID)addr, 1);
}

int main(int argc, char** argv)
{
    if (argc < 4) { printf("usage: dbgtrace exe workdir log\n"); return 1; }
    g_log = fopen(argv[3], "w");
    STARTUPINFOA si; PROCESS_INFORMATION pi;
    ZeroMemory(&si, sizeof(si)); si.cb = sizeof(si); ZeroMemory(&pi, sizeof(pi));
    if (!CreateProcessA(argv[1], NULL, NULL, NULL, FALSE,
                        DEBUG_PROCESS | DEBUG_ONLY_THIS_PROCESS,
                        NULL, argv[2], &si, &pi)) {
        printf("create fail %lu\n", GetLastError()); return 1;
    }
    int firstBreak = 0;
    DEBUG_EVENT ev; DWORD start = GetTickCount();
    for (;;) {
        if (!WaitForDebugEvent(&ev, 30000)) { lg("wait timeout"); break; }
        // heartbeat every ~15s of silence
        {
            static DWORD lastEv = 0;
            DWORD now = GetTickCount();
            if (!lastEv) lastEv = now;
            if (now - lastEv > 15000) { lastEv = now; lg("... waiting (hits=%d)", g_hits); }
        }
        DWORD cont = DBG_CONTINUE;
        if (ev.dwDebugEventCode == CREATE_PROCESS_DEBUG_EVENT) {
            CloseHandle(ev.u.CreateProcessInfo.hFile);
        } else if (ev.dwDebugEventCode == LOAD_DLL_DEBUG_EVENT) {
            CloseHandle(ev.u.LoadDll.hFile);
        } else if (ev.dwDebugEventCode == EXCEPTION_DEBUG_EVENT) {
            DWORD code = ev.u.Exception.ExceptionRecord.ExceptionCode;
            ULONG64 ip = (ULONG64)ev.u.Exception.ExceptionRecord.ExceptionAddress;
            if (code == EXCEPTION_BREAKPOINT && !firstBreak) {
                firstBreak = 1;
                g_ll = findLL(pi.hProcess, "LoadLibraryExW");
                g_llw = findLL(pi.hProcess, "LoadLibraryW");
                lg("first break; LLEW @ %p LLW @ %p", (void*)g_ll, (void*)g_llw);
                if (g_ll) armBp(pi.hProcess, g_ll, &g_saved);
                if (g_llw && g_llw != g_ll) armBp(pi.hProcess, g_llw, &g_savedW);
            } else if (code == EXCEPTION_BREAKPOINT && firstBreak && (ip == g_ll || ip == g_llw)) {
                g_which = (ip == g_llw) ? "LLW" : "LLEW";
                HANDLE ht = OpenThread(THREAD_GET_CONTEXT, FALSE, ev.dwThreadId);
                CONTEXT cx; memset(&cx, 0, sizeof(cx)); cx.ContextFlags = CONTEXT_FULL;
                if (GetThreadContext(ht, &cx)) {
                    wchar_t w[512] = L"?"; readWStr(pi.hProcess, cx.Rcx, w, 512);
                    char u8[1100]; WideCharToMultiByte(CP_UTF8, 0, w, -1, u8, sizeof(u8), 0, 0);
                    lg("%s('%s') flags=0x%x", g_which, u8, (unsigned)cx.Rdx);
                }
                CloseHandle(ht);
                disarmBp(pi.hProcess, ip, (ip == g_llw) ? g_savedW : g_saved);
                ht = OpenThread(THREAD_SET_CONTEXT | THREAD_GET_CONTEXT, FALSE, ev.dwThreadId);
                if (GetThreadContext(ht, &cx)) { cx.EFlags |= 0x100; SetThreadContext(ht, &cx); }
                CloseHandle(ht);
                if (++g_hits > 2000) { lg("hit cap"); ContinueDebugEvent(ev.dwProcessId, ev.dwThreadId, cont); break; }
            } else if (code == EXCEPTION_SINGLE_STEP && firstBreak) {
                HANDLE ht = OpenThread(THREAD_GET_CONTEXT, FALSE, ev.dwThreadId);
                CONTEXT cx; memset(&cx, 0, sizeof(cx)); cx.ContextFlags = CONTEXT_FULL;
                if (GetThreadContext(ht, &cx)) {
                    // unwind ONE frame: read return address from [rsp] to see WHO called LoadLibrary
                    ULONG64 retAddr = 0; SIZE_T rr0 = 0;
                    ReadProcessMemory(pi.hProcess, (LPCVOID)cx.Rsp, &retAddr, 8, &rr0);
                    lg("  -> ret=%p caller=%p", (void*)cx.Rax, (void*)retAddr);
                    DWORD terr = 0; SIZE_T rr = 0;
                    NTSTATUS (*qi)(HANDLE, int, PVOID, ULONG, PULONG) =
                        (void*)GetProcAddress(GetModuleHandleA("ntdll.dll"), "NtQueryInformationThread");
                    if (qi) {
                        struct { NTSTATUS es; NTSTATUS ec; ULONG64 teb; ULONG64 pid; ULONG64 tid; ULONG64 aff; LONG prio; LONG baseprio; } tbi;
                        ULONG rl = 0;
                        if (qi(ht, 0, &tbi, sizeof(tbi), &rl) == 0 && tbi.teb) {
                            ReadProcessMemory(pi.hProcess, (LPCVOID)(tbi.teb + 0x68), &terr, 4, &rr);
                        }
                    }
                    lg("     lasterr=%u", terr);
                    if (cx.Rax == 0 && g_hits > 12) {
                        lg("NULL-RET-CAPTURED path above is the failing module load (probably)");
                    }
                }
                CloseHandle(ht);
                if (g_ll) armBp(pi.hProcess, g_ll, &g_saved);
                if (g_llw && g_llw != g_ll) armBp(pi.hProcess, g_llw, &g_savedW);
            }
        } else if (ev.dwDebugEventCode == EXIT_PROCESS_DEBUG_EVENT) {
            lg("target exited code=%u", ev.u.ExitProcess.dwExitCode);
            ContinueDebugEvent(ev.dwProcessId, ev.dwThreadId, cont);
            break;
        }
        ContinueDebugEvent(ev.dwProcessId, ev.dwThreadId, cont);
        if (GetTickCount() - start > 240000) { lg("time cap"); break; }
    }
    TerminateProcess(pi.hProcess, 0);
    fclose(g_log);
    return 0;
}