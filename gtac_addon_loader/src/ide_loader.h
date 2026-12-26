#pragma once
#include <string>

struct IdeLoadResult {
    bool success;
    std::string resolvedPath;
    std::string message;
};

IdeLoadResult RegisterVehicleIdeFromCache(const std::string& relativeIdePath);
