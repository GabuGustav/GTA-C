#include <windows.h>
#include <stdio.h>
int main(int argc,char**argv){ HMODULE h=LoadLibraryA(argv[1]); if(!h){printf("FAIL %lu\n",GetLastError());return 1;} printf("OK %p\n",(void*)h); return (GetProcAddress(h,"RegisterModule")&&GetProcAddress(h,"UnregisterModule"))?0:2; }
