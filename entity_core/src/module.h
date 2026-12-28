#pragma once

#include "GalacticInterfaces.h"
#include "GalacticResult.h"
#include "GalacticStrongPtr.h"
#include "GalacticUUID.h"
#include "SDKHelper.h"

#include <cstdint>

namespace EntityCore
{
    constexpr const char* kModuleNamespace = "entitycore";
    constexpr const char* kModuleVersion = "0.1.0-dev";
    constexpr int32_t kApiVersion = 1;

    void RegisterApi();
    void UnregisterApi();
}
