// lnauth.cpp - Core implementation for GTAC Auth Module (part 2: SDK registration)

#include "pch.h"
#include "lnauth.h"

namespace LN
{
    void RegisterFunctions()
    {
        bootLog("RegisterFunctions: version");
        SDK::RegisterFunction("version", [](Galactic3D::Interfaces::INativeState* pState, int32_t argc, void* pUser)
        {
            SDK_TRY;
            SDK::State State(pState);
            SDK::StringValue rv("1.0.0");
            State.Return(rv);
            return true;
            SDK_ENDTRY;
        });
        bootLog("RegisterFunctions: version done");

        bootLog("RegisterFunctions: argon2id_hash");
        SDK::RegisterFunction("argon2id_hash", [](Galactic3D::Interfaces::INativeState* pState, int32_t argc, void* pUser)
        {
            SDK_TRY;
            SDK::State State(pState);
            const char* pwd = State.CheckString(0);
            const char* saltHex = State.CheckString(1);
            uint32_t t, m, p;
            State.CheckNumber(2, t);
            State.CheckNumber(3, m);
            State.CheckNumber(4, p);
            std::string result = argon2id_hash(pwd, saltHex, t, m, p);
            SDK::StringValue rv(result.c_str());
            State.Return(rv);
            return true;
            SDK_ENDTRY;
        });
        bootLog("RegisterFunctions: argon2id_hash done");

        bootLog("RegisterFunctions: argon2id_verify");
        SDK::RegisterFunction("argon2id_verify", [](Galactic3D::Interfaces::INativeState* pState, int32_t argc, void* pUser)
        {
            SDK_TRY;
            SDK::State State(pState);
            const char* encoded = State.CheckString(0);
            const char* pwd = State.CheckString(1);
            SDK::BooleanValue rv(argon2id_verify(encoded, pwd));
            State.Return(rv);
            return true;
            SDK_ENDTRY;
        });
        bootLog("RegisterFunctions: argon2id_verify done");

        bootLog("RegisterFunctions: hmac_sha256");
        SDK::RegisterFunction("hmac_sha256", [](Galactic3D::Interfaces::INativeState* pState, int32_t argc, void* pUser)
        {
            SDK_TRY;
            SDK::State State(pState);
            const char* keyHex = State.CheckString(0);
            const char* msgHex = State.CheckString(1);
            std::string result = hmac_sha256(keyHex, msgHex);
            SDK::StringValue rv(result.c_str());
            State.Return(rv);
            return true;
            SDK_ENDTRY;
        });
        bootLog("RegisterFunctions: hmac_sha256 done");

        bootLog("RegisterFunctions: timing_safe_equals");
        SDK::RegisterFunction("timing_safe_equals", [](Galactic3D::Interfaces::INativeState* pState, int32_t argc, void* pUser)
        {
            SDK_TRY;
            SDK::State State(pState);
            const char* a = State.CheckString(0);
            const char* b = State.CheckString(1);
            SDK::BooleanValue rv(timing_safe_equals(a, b));
            State.Return(rv);
            return true;
            SDK_ENDTRY;
        });
        bootLog("RegisterFunctions: timing_safe_equals done");

        bootLog("RegisterFunctions: secure_read");
        SDK::RegisterFunction("secure_read", [](Galactic3D::Interfaces::INativeState* pState, int32_t argc, void* pUser)
        {
            SDK_TRY;
            SDK::State State(pState);
            const char* path = State.CheckString(0);
            std::string result = secure_read(path);
            SDK::StringValue rv(result.c_str());
            State.Return(rv);
            return true;
            SDK_ENDTRY;
        });
        bootLog("RegisterFunctions: secure_read done");

        bootLog("RegisterFunctions: secure_write");
        SDK::RegisterFunction("secure_write", [](Galactic3D::Interfaces::INativeState* pState, int32_t argc, void* pUser)
        {
            SDK_TRY;
            SDK::State State(pState);
            const char* path = State.CheckString(0);
            const char* text = State.CheckString(1);
            SDK::BooleanValue rv(secure_write(path, text));
            State.Return(rv);
            return true;
            SDK_ENDTRY;
        });
        bootLog("RegisterFunctions: secure_write done");

        bootLog("RegisterFunctions: random_bytes");
        SDK::RegisterFunction("random_bytes", [](Galactic3D::Interfaces::INativeState* pState, int32_t argc, void* pUser)
        {
            SDK_TRY;
            SDK::State State(pState);
            uint32_t n;
            State.CheckNumber(0, n);
            std::string result = random_bytes(n);
            SDK::StringValue rv(result.c_str());
            State.Return(rv);
            return true;
            SDK_ENDTRY;
        });
        bootLog("RegisterFunctions: random_bytes done");
    }
}
