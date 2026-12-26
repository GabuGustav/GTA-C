#pragma once

// Precompiled header
#ifdef _WIN32
#include <SDKDDKVer.h>
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#endif

// GalacticC SDK (sdk/ dir holds the extracted ModuleSDK headers)
#include "GalacticInterfaces.h"
#include "GalacticResult.h"
#include "GalacticStrongPtr.h"
#include "GalacticUUID.h"
#include "SDKHelper.h"

// Module source
#include "lnauth.h"
#include "win_cng.h"
#include "secure_file.h"

