// secure_file.h - Secure file I/O for GTAC Auth Module
// Reads/writes files outside the resource directory.

#pragma once

#include <cstdint>
#include <string>

namespace secure_file
{
    std::string read_file(const std::string& path);
    bool write_file(const std::string& path, const std::string& text);
}
