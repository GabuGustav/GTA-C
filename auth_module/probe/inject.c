#include <windows.h>
#include <stdio.h>
int main(int argc,char**argv){
  DWORD pid=atoi(argv[1]); HANDLE p=OpenProcess(PROCESS_ALL_ACCESS,0,pid); if(!p){printf("open fail\n");return 1;}
  const char*dll="C:/Users/HomePC/source/repos/auth_module/probe/hookload.dll"; void*m=VirtualAllocEx(p,0,512,MEM_COMMIT,PAGE_READWRITE);
  WriteProcessMemory(p,m,dll,(DWORD)strlen(dll)+1,0);
  HANDLE t=CreateRemoteThread(p,0,0,(LPTHREAD_START_ROUTINE)LoadLibraryA,m,0,0); WaitForSingleObject(t,8000); printf("injected\n"); return 0; }
