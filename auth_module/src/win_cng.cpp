// win_cng.cpp - Windows CNG wrappers for cryptographic operations
// Provides BCryptGenRandom (random bytes) and BCryptHashData/HMAC.

#include "win_cng.h"

#include <windows.h>
#include <winternl.h>   // STATUS_SUCCESS (MinGW does not get it from bcrypt.h)
#include <bcrypt.h>
#include <ntstatus.h>   // STATUS_SUCCESS for both MSVC and MinGW
#include <stdexcept>
#include <sstream>
#include <iomanip>
#include <vector>
#include <cstring>

// MinGW-w64 names these differently than the MSVC SDK.
#ifndef BCRYPT_SHA256_ALG_ID
#define BCRYPT_SHA256_ALG_ID BCRYPT_SHA256_ALGORITHM
#endif
#ifndef BCRYPT_HASH_REUSABLE_FLAG
#define BCRYPT_HASH_REUSABLE_FLAG 0x00000020
#endif

namespace win_cng
{
    // Convert hex string to bytes
    std::vector<uint8_t> hex_to_bytes(const std::string& hex)
    {
        std::vector<uint8_t> out;
        out.reserve(hex.size() / 2);
        for (size_t i = 0; i < hex.size(); i += 2)
        {
            std::string byteStr = hex.substr(i, 2);
            out.push_back((uint8_t)strtol(byteStr.c_str(), nullptr, 16));
        }
        return out;
    }

    // Convert bytes to hex string
    std::string bytes_to_hex(const std::vector<uint8_t>& data)
    {
        std::ostringstream oss;
        oss << std::hex << std::setfill('0');
        for (uint8_t byte : data)
            oss << std::setw(2) << (int)byte;
        return oss.str();
    }

    // Generate random bytes using BCryptGenRandom (Windows CSPRNG)
    std::string random_bytes_hex(uint32_t n)
    {
        if (n == 0) return "";
        std::vector<uint8_t> data(n);
        NTSTATUS status = BCryptGenRandom(
            nullptr,
            data.data(),
            (ULONG)n,
            BCRYPT_USE_SYSTEM_PREFERRED_RNG
        );
        if (status != STATUS_SUCCESS)
        {
            throw std::runtime_error("BCryptGenRandom failed");
        }
        return bytes_to_hex(data);
    }

    // HMAC-SHA256 using CNG.
    // Portable pattern (works on all providers, incl. MinGW-linked bcrypt):
    // open SHA256 with BCRYPT_ALG_HANDLE_HMAC_FLAG, then BCryptCreateHash
    // passing pbSecret=key directly (no GenerateSymmetricKey round-trip).
    void hmac_sha256(const uint8_t* key, size_t keyLen, const uint8_t* msg, size_t msgLen, uint8_t* digest)
    {
        BCRYPT_ALG_HANDLE hAlg = nullptr;
        NTSTATUS status = BCryptOpenAlgorithmProvider(&hAlg, BCRYPT_SHA256_ALG_ID, nullptr,
                                                      BCRYPT_ALG_HANDLE_HMAC_FLAG);
        if (status != STATUS_SUCCESS)
        {
            char msg[96];
            snprintf(msg, sizeof(msg), "BCryptOpenAlgorithmProvider (HMAC) failed (0x%08lx)",
                     (unsigned long)status);
            throw std::runtime_error(msg);
        }

        BCRYPT_HASH_HANDLE hHash = nullptr;
        ULONG cbHashObject = 0, cbDone = 0;
        status = BCryptGetProperty(hAlg, BCRYPT_OBJECT_LENGTH,
                                   reinterpret_cast<PUCHAR>(&cbHashObject), sizeof(cbHashObject), &cbDone, 0);
        if (status != STATUS_SUCCESS || cbHashObject == 0)
        {
            char msg[96];
            snprintf(msg, sizeof(msg), "HMAC hash-object size query failed (0x%08lx)",
                     (unsigned long)status);
            BCryptCloseAlgorithmProvider(hAlg, 0);
            throw std::runtime_error(msg);
        }
        std::vector<uint8_t> hashObject(cbHashObject);
        status = BCryptCreateHash(hAlg, &hHash,
                                  hashObject.data(), (ULONG)hashObject.size(),
                                  const_cast<PUCHAR>(key), (ULONG)keyLen, 0);
        if (status != STATUS_SUCCESS)
        {
            char msg[96];
            snprintf(msg, sizeof(msg), "BCryptCreateHash (HMAC, keyLen=%u) failed (0x%08lx)",
                     (unsigned)keyLen, (unsigned long)status);
            BCryptCloseAlgorithmProvider(hAlg, 0);
            throw std::runtime_error(msg);
        }

        status = BCryptHashData(hHash, const_cast<PUCHAR>(msg), (ULONG)msgLen, 0);
        if (status != STATUS_SUCCESS)
        {
            BCryptDestroyHash(hHash);
            BCryptCloseAlgorithmProvider(hAlg, 0);
            throw std::runtime_error("BCryptHashData (HMAC) failed");
        }

        status = BCryptFinishHash(hHash, digest, 32, 0);
        BCryptDestroyHash(hHash);
        BCryptCloseAlgorithmProvider(hAlg, 0);
        if (status != STATUS_SUCCESS)
        {
            throw std::runtime_error("BCryptFinishHash (HMAC) failed");
        }
    }

    // PBKDF2-HMAC-SHA256 per RFC 2898:
    //   T(block) = U1 xor U2 xor ... xor Uc,  U1 = PRF(P, S || INT32_BE(block)), Uj = PRF(P, U(j-1))
    static void pbkdf2_block(const uint8_t* password, size_t passLen,
                             const uint8_t* salt, size_t saltLen,
                             uint32_t iterations, uint32_t blockIndex, uint8_t* out32)
    {
        std::vector<uint8_t> msg(saltLen + 4);
        if (saltLen > 0)
            memcpy(msg.data(), salt, saltLen);
        msg[saltLen + 0] = (uint8_t)((blockIndex >> 24) & 0xFF);
        msg[saltLen + 1] = (uint8_t)((blockIndex >> 16) & 0xFF);
        msg[saltLen + 2] = (uint8_t)((blockIndex >>  8) & 0xFF);
        msg[saltLen + 3] = (uint8_t)( blockIndex        & 0xFF);

        uint8_t u[32];
        hmac_sha256(password, passLen, msg.data(), msg.size(), u);
        memcpy(out32, u, 32);
        for (uint32_t i = 1; i < iterations; i++)
        {
            hmac_sha256(password, passLen, u, 32, u);
            for (int j = 0; j < 32; j++)
                out32[j] ^= u[j];
        }
        SecureZeroMemory(u, sizeof(u));
    }

    void pbkdf2_hmac_sha256(const char* password, uint32_t passLen,
                             const uint8_t* salt, uint32_t saltLen,
                             uint32_t iterations, uint8_t* out)
    {
        if (iterations == 0)
            throw std::runtime_error("PBKDF2 iterations must be > 0");
        pbkdf2_block(reinterpret_cast<const uint8_t*>(password), passLen,
                     salt, saltLen, iterations, 1, out);
    }
}
