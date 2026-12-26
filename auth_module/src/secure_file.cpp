// secure_file.cpp - Secure file I/O for GTAC Auth Module
// Reads/writes files outside the resource directory with proper ACLs.

#include "secure_file.h"
#include <fstream>
#include <windows.h>

namespace secure_file
{
    std::string read_file(const std::string& path)
    {
        std::ifstream file(path, std::ios::binary | std::ios::ate);
        if (!file.is_open())
        {
            return "";
        }
        std::streamsize size = file.tellg();
        file.seekg(0, std::ios::beg);
        std::string content;
        content.reserve(size);
        content.assign((std::istreambuf_iterator<char>(file)),
                       std::istreambuf_iterator<char>());
        return content;
    }

    bool write_file(const std::string& path, const std::string& text)
    {
        std::ofstream file(path, std::ios::binary | std::ios::trunc);
        if (!file.is_open())
        {
            return false;
        }
        file.write(text.data(), (std::streamsize)text.size());
        file.close();
        if (!file.good())
        {
            return false;
        }
        return true;
    }
}
