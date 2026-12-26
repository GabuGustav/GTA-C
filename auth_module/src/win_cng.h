// win_cng.h - Windows CNG cryptographic wrappers
// Provides BCryptGenRandom (random bytes) and HMAC-SHA256.

#pragma once

#include <cstdint>
#include <string>
#include <vector>

namespace win_cng
{
    // Generate n random bytes and return as hex string
    std::string random_bytes_hex(uint32_t n);

    // HMAC-SHA256: compute HMAC of msg using key, output to digest (32 bytes)
    void hmac_sha256(const uint8_t* key, size_t keyLen, const uint8_t* msg, size_t msgLen, uint8_t* digest);

    // PBKDF2-HMAC-SHA256: derive key of len bytes from password using salt and iterations
    void pbkdf2_hmac_sha256(const char* password, uint32_t passLen,
                             const uint8_t* salt, uint32_t saltLen,
                             uint32_t iterations, uint8_t* out);
}
