#include <windows.h>
#include <stdio.h>

int main(int argc, char** argv) {
    const char* path = (argc > 1) ? argv[1] :
        "c:/Program Files (x86)/Steam/steamapps/common/Grand Theft Auto IV/GTAC-Server-Win64-1.7.1/modules/auth_module.dll";
    SetDllDirectoryA("c:/Program Files (x86)/Steam/steamapps/common/Grand Theft Auto IV/GTAC-Server-Win64-1.7.1");
    HMODULE h = LoadLibraryA(path);
    if (!h) {
        DWORD e = GetLastError();
        char buf[512];
        FormatMessageA(FORMAT_MESSAGE_FROM_SYSTEM | FORMAT_MESSAGE_IGNORE_INSERTS,
                       NULL, e, 0, buf, sizeof(buf), NULL);
        printf("LOAD FAIL err=%lu: %s\n", (unsigned long)e, buf);
        return 1;
    }
    printf("LOADED ok=%p\n", (void*)h);
    FARPROC reg = GetProcAddress(h, "RegisterModule");
    FARPROC unreg = GetProcAddress(h, "UnregisterModule");
    printf("RegisterModule=%p UnregisterModule=%p\n", (void*)reg, (void*)unreg);
    return (reg && unreg) ? 0 : 2;
}
