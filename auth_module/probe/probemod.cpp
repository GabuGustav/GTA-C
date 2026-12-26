#include "pch.h"

// Minimal probe module: no auth code, no argon2, no C++ statics.
MODULE_MAIN("probemod");

void ModuleRegister()
{
    FILE* f = fopen("probemod_boot.log", "a");
    if (f) { fprintf(f, "[probemod] ModuleRegister ran\n"); fclose(f); }
}

void ModuleUnregister()
{
}
