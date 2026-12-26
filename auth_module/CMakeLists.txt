cmake_minimum_required(VERSION 3.31)

# GTAC Liberty Network - Native Auth Module
# C++ module exposing crypto/security primitives to server-side JS.
# Build: x64 Release DLL (MSVC, via CMake/MSBuild)

project(auth_module
    VERSION 1.0.0
    DESCRIPTION "GTAC Auth Module - Argon2id, HMAC-SHA256, BCrypt, secure files"
    LANGUAGES CXX
)

# Enable C++17
set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

# Output as DLL (matches existing module binaries: mod_sqlite/mod_mysql)
set(CMAKE_WINDOWS_EXPORT_ALL_SYMBOLS ON)

# ---------------------------------------------------------------------------
# Source files
# ---------------------------------------------------------------------------
# C++ module sources (SDK registration + LN wrappers + CNG + file I/O).
set(MODULE_SOURCES
    src/main.cpp
    src/lnauth.cpp
    src/lnauth_core.cpp
    src/win_cng.cpp
    src/secure_file.cpp
)

# PHC Argon2 reference implementation (pure C, MIT/CC0).
set(ARGON2_SOURCES
    third_party/argon2/src/argon2.c
    third_party/argon2/src/core.c
    third_party/argon2/src/ref.c
    third_party/argon2/src/thread.c
    third_party/argon2/src/encoding.c
    third_party/argon2/src/blake2/blake2b.c
)

# SDK headers + argon2 headers.
include_directories(${CMAKE_CURRENT_SOURCE_DIR}/sdk)
include_directories(${CMAKE_CURRENT_SOURCE_DIR}/src)
include_directories(${CMAKE_CURRENT_SOURCE_DIR}/third_party/argon2)
include_directories(${CMAKE_CURRENT_SOURCE_DIR}/third_party/argon2/include)
include_directories(${CMAKE_CURRENT_SOURCE_DIR}/third_party/argon2/src)

# Main module (shared library + bundled argon2 objects).
add_library(auth_module SHARED
    ${MODULE_SOURCES}
    ${ARGON2_SOURCES}
)

set_target_properties(auth_module PROPERTIES
    LINKER_LANGUAGE CXX
)

target_link_libraries(auth_module
    bcrypt
    Ws2_32
)

# Self-test executable (standalone: core + CNG + file + argon2, no SDK needed).
add_executable(lnauth_selftest
    src/lnauth_selftest.cpp
    src/lnauth_core.cpp
    src/win_cng.cpp
    src/secure_file.cpp
    ${ARGON2_SOURCES}
)
target_link_libraries(lnauth_selftest
    bcrypt
)

# ---------------------------------------------------------------------------
# x64 Debug / Release config (matches Server.exe + mozjs 64-bit)
# ---------------------------------------------------------------------------
set(CMAKE_CXX_FLAGS_DEBUG   "/MDd /Ob0 /Od /RTC1")
set(CMAKE_CXX_FLAGS_RELEASE "/MD  /O2 /Ob2 /DNDEBUG")

# Output directory aligned with existing modules (GTAC-Server-Win64-1.7.1\modules)
set_target_properties(auth_module PROPERTIES
    RUNTIME_OUTPUT_DIRECTORY ${CMAKE_SOURCE_DIR}
    RUNTIME_OUTPUT_DIRECTORY_DEBUG ${CMAKE_SOURCE_DIR}
    RUNTIME_OUTPUT_DIRECTORY_RELEASE ${CMAKE_SOURCE_DIR}
    OUTPUT_NAME "auth_module"
    SUFFIX ".dll"
    ARCHIVE_OUTPUT_DIRECTORY ${CMAKE_SOURCE_DIR}
)
set_target_properties(lnauth_selftest PROPERTIES
    RUNTIME_OUTPUT_DIRECTORY ${CMAKE_SOURCE_DIR}
    OUTPUT_NAME "lnauth_selftest"
)
