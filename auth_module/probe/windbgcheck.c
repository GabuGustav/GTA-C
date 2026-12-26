// windbgcheck.c - check WinDbg availability + list debuggers
#include <windows.h>
#include <stdio.h>
int main() {
    const char* paths[] = {
        "C:/Program Files (x86)/Windows Kits/10/Debuggers/x64/cdb.exe",
        "C:/Program Files/Windows Kits/10/Debuggers/x64/cdb.exe",
        NULL };
    for (int i = 0; paths[i]; i++) {
        DWORD a = GetFileAttributesA(paths[i]);
        printf("%s : %s\n", paths[i], a == 0xFFFFFFFF ? "missing" : "PRESENT");
    }
    return 0;
}
