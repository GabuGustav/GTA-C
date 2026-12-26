// lnauth.cpp - Core implementation for GTAC Auth Module (part 1: crypto core)
// Implements real Argon2id (PHC reference), HMAC-SHA256 (CNG), RNG, file I/O.

#include "pch.h"
#include "lnauth.h"
#include "secure_file.h"
#include "win_cng.h"

#include "../third_party/argon2/argon2.h"

#include <sstream>
#include <iomanip>
#include <cstring>
#include <cstdio>

namespace LN
{
    std::vector<uint8_t> hex_to_bytes(const std::string& hex)
    {
        std::vector<uint8_t> out;
        out.reserve(hex.size() / 2);
        for (size_t i = 0; i + 1 < hex.size(); i += 2)
            out.push_back((uint8_t)strtoul(hex.substr(i, 2).c_str(), nullptr, 16));
        return out;
    }

    std::string bytes_to_hex(const std::vector<uint8_t>& data)
    {
        std::ostringstream oss;
        oss << std::hex << std::setfill('0');
        for (uint8_t byte : data)
            oss << std::setw(2) << (int)byte;
        return oss.str();
    }

    std::string uint32_to_hex(uint32_t value)
    {
        std::ostringstream oss;
        oss << std::hex << std::setw(8) << std::setfill('0') << value;
        return oss.str();
    }

    // Real Argon2id via the PHC reference implementation.
    // Output: PHC string "$argon2id$v=19$m=<m>,t=<t>,p=<p>$<b64salt>$<b64hash>".
    std::string argon2id_hash(const std::string& password, const std::string& saltHex,
                              uint32_t t, uint32_t m, uint32_t p)
    {
        if (t == 0) throw std::runtime_error("argon2 t_cost must be > 0");
        if (m < 8) throw std::runtime_error("argon2 m_cost must be >= 8 KiB");
        if (p == 0) throw std::runtime_error("argon2 parallelism must be > 0");

        std::vector<uint8_t> salt = hex_to_bytes(saltHex);
        if (salt.size() < 8)
            throw std::runtime_error("argon2 salt must be >= 8 bytes");

        char encoded[1024];
        int rc = argon2_hash(t, m, p,
                             password.data(), password.size(),
                             salt.data(), salt.size(),
                             nullptr, 32,
                             encoded, sizeof(encoded),
                             Argon2_id, ARGON2_VERSION_NUMBER);
        if (rc != ARGON2_OK)
            throw std::runtime_error(std::string("argon2_hash failed: ") + argon2_error_message(rc));
        return std::string(encoded);
    }

    bool argon2id_verify(const std::string& encoded, const std::string& password)
    {
        int rc = argon2_verify(encoded.c_str(), password.data(), password.size(), Argon2_id);
        return rc == ARGON2_OK;
    }

    std::string hmac_sha256(const std::string& keyHex, const std::string& messageHex)
    {
        std::vector<uint8_t> key = hex_to_bytes(keyHex);
        std::vector<uint8_t> msg = hex_to_bytes(messageHex);
        uint8_t digest[32];
        win_cng::hmac_sha256(key.data(), key.size(), msg.data(), msg.size(), digest);
        return bytes_to_hex(std::vector<uint8_t>(digest, digest + 32));
    }

    bool timing_safe_equals(const std::string& a, const std::string& b)
    {
        if (a.size() != b.size()) return false;
        uint8_t diff = 0;
        for (size_t i = 0; i < a.size(); i++)
            diff |= (uint8_t)(a[i] ^ b[i]);
        return diff == 0;
    }

    std::string secure_read(const std::string& path)
    {
        return secure_file::read_file(path);
    }

    bool secure_write(const std::string& path, const std::string& text)
    {
        return secure_file::write_file(path, text);
    }

    std::string random_bytes(uint32_t n)
    {
        if (n == 0) return "";
        if (n > 64) throw std::runtime_error("random_bytes: max 64");
        return win_cng::random_bytes_hex(n);
    }
} // namespace LN
