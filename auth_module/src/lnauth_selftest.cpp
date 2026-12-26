// lnauth_selftest.cpp - header + helpers (part 1 of 2)

#include <iostream>
#include <fstream>
#include <sstream>
#include <cstdio>
#include <cstring>
#include <vector>
#include <cstdint>
#include <string>

#include "lnauth.h"
#include "win_cng.h"
#include "../third_party/argon2/argon2.h"

static int errors = 0;

#define TEST_ASSERT(cond, msg) \
    do { if (!(cond)) { std::cerr << "FAIL: " << msg << std::endl; errors++; } \
         else { std::cout << "  ok - " << msg << std::endl; } } while(0)

static std::string lower_hex(const std::string& s)
{
    std::string o = s;
    for (size_t i = 0; i < o.size(); i++)
        o[i] = (char)tolower((unsigned char)o[i]);
    return o;
}

// "Password[32]: 01 01 ..." -> raw bytes (skipTokens=1).
// "Associated data[12]: 04 04 ..." -> skipTokens=2 ("Associated", "data[12]:").
static std::vector<uint8_t> parse_kat_bytes(const std::string& line, int skipTokens = 1)
{
    std::vector<uint8_t> out;
    std::istringstream iss(line);
    std::string tok;
    int skipped = 0;
    while (iss >> tok)
    {
        if (skipped < skipTokens) { skipped++; continue; }
        out.push_back((uint8_t)strtoul(tok.c_str(), nullptr, 16));
    }
    return out;
}

static std::string parse_kat_tag(const std::string& line)
{
    std::string o;
    std::istringstream iss(line);
    std::string tok;
    bool first = true;
    while (iss >> tok)
    {
        if (first) { first = false; continue; }
        o += tok;
    }
    return lower_hex(o);
}
static void test_random_bytes()
{
    std::cout << "Random bytes (CNG)..." << std::endl;
    std::string hex = LN::random_bytes(32);
    TEST_ASSERT(hex.size() == 64, "random_bytes(32)=64 hex");
    bool valid = (hex.find_first_not_of("0123456789abcdefABCDEF") == std::string::npos);
    TEST_ASSERT(valid, "hex valid");
}

static void test_hmac_rfc4231()
{
    // RFC 4231 TC1: key 20x0x0b, data "Hi There".
    std::cout << "HMAC-SHA256 RFC 4231..." << std::endl;
    std::string key1 = "0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b";
    std::string msg1 = "4869205468657265";
    std::string exp1 = "b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7";
    TEST_ASSERT(LN::hmac_sha256(key1, msg1) == exp1, "RFC4231 TC1 match");
}

static void test_phc_roundtrip()
{
    std::cout << "Argon2id PHC round-trip..." << std::endl;
    std::string enc = LN::argon2id_hash("password", "000102030405060708090a0b0c0d0e0f", 1, 32, 1);
    TEST_ASSERT(enc.find("$argon2id$v=19$m=32,t=1,p=1$") == 0, "PHC prefix ok");
    TEST_ASSERT(LN::argon2id_verify(enc, "password"), "verify good pwd");
    TEST_ASSERT(!LN::argon2id_verify(enc, "wrongpassword"), "reject bad pwd");
    TEST_ASSERT(LN::timing_safe_equals("abc", "abc"), "tse equal");
    TEST_ASSERT(!LN::timing_safe_equals("abc", "abd"), "tse differ");
    TEST_ASSERT(!LN::timing_safe_equals("abc", "abcd"), "tse len differ");
}

static void test_files()
{
    std::cout << "secure file I/O..." << std::endl;
    const char* p = "lnauth_selftest.tmp";
    TEST_ASSERT(LN::secure_write(p, "pepper-bytes"), "write ok");
    TEST_ASSERT(LN::secure_read(p) == "pepper-bytes", "read round-trip");
    remove(p);
}

// KAT runner: parses kats/argon2id blocks, including Secret + AD via argon2_ctx.
static int run_kats(const char* path, int maxVec)
{
    std::cout << "KATS: " << path << std::endl;
    std::ifstream f(path);
    if (!f) { std::cerr << "FAIL: cannot open KAT file" << std::endl; return 1; }
    std::string line;
    std::vector<uint8_t> pwd, salt, secret, ad;
    std::string expTag;
    bool havePwd = false, haveSalt = false, haveSecret = false, haveAD = false, haveTag = false;
    unsigned m = 0, t = 0, p = 0, taglen = 0;
    int vec = 0, checked = 0;
    while (std::getline(f, line))
    {
        if (line.compare(0, 7, "Memory:") == 0)
        {
            unsigned mm = 0, tt = 0, pp = 0, tl = 0;
            sscanf(line.c_str(),
                "Memory: %u KiB, Iterations: %u, Parallelism: %u lanes, Tag length: %u bytes",
                &mm, &tt, &pp, &tl);
            m = mm; t = tt; p = pp; taglen = tl;
        }
        else if (line.compare(0, 8, "Password") == 0) { pwd = parse_kat_bytes(line); havePwd = true; }
        else if (line.compare(0, 4, "Salt") == 0) { salt = parse_kat_bytes(line); haveSalt = true; }
        else if (line.compare(0, 6, "Secret") == 0) { secret = parse_kat_bytes(line); haveSecret = true; }
        else if (line.compare(0, 10, "Associated") == 0) { ad = parse_kat_bytes(line, 2); haveAD = true; }
        else if (line.compare(0, 4, "Tag:") == 0) { expTag = parse_kat_tag(line); haveTag = true; }
        if (havePwd && haveSalt && haveSecret && haveAD && haveTag)
        {
            havePwd = false; haveSalt = false; haveSecret = false; haveAD = false; haveTag = false;
            vec++;
            if (vec > maxVec) break;
            if (pwd.size() > 64) { std::cout << "  skip vec " << vec << std::endl; continue; }
            uint8_t out[64];
            argon2_context ctx;
            memset(&ctx, 0, sizeof(ctx));
            ctx.out = out; ctx.outlen = taglen;
            ctx.pwd = (uint8_t*)pwd.data(); ctx.pwdlen = (uint32_t)pwd.size();
            ctx.salt = salt.data(); ctx.saltlen = (uint32_t)salt.size();
            ctx.secret = secret.data(); ctx.secretlen = (uint32_t)secret.size();
            ctx.ad = ad.data(); ctx.adlen = (uint32_t)ad.size();
            ctx.t_cost = t; ctx.m_cost = m; ctx.lanes = p; ctx.threads = p;
            ctx.version = ARGON2_VERSION_NUMBER;
            int rc = argon2_ctx(&ctx, Argon2_id);
            std::string got = LN::bytes_to_hex(std::vector<uint8_t>(out, out + taglen));
            bool ok = (rc == ARGON2_OK && got == expTag);
            if (!ok) { std::cerr << "FAIL: KAT vector " << vec << " rc=" << rc << std::endl; errors++; }
            else { std::cout << "  ok - KAT " << vec << " m=" << m << " t=" << t << " p=" << p << std::endl; checked++; }
        }
    }
    std::cout << "  KATs checked: " << checked << std::endl;
    return 0;
}

int main(int argc, char** argv)
{
    std::cout << "=== LN Auth Module Self-Test ===" << std::endl;
    try
    {
        test_random_bytes();
        test_hmac_rfc4231();
        test_phc_roundtrip();
        test_files();
        if (argc > 1) run_kats(argv[1], 3);
    }
    catch (const std::exception& e)
    {
        std::cerr << "FAIL: exception: " << e.what() << std::endl;
        errors++;
    }
    if (errors) std::cout << "FAILURES: " << errors << std::endl;
    else std::cout << "ALL OK" << std::endl;
    return errors > 0 ? 1 : 0;
}
