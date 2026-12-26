cmake_minimum_required(VERSION 3.15)

project(gtac_client_module_probe LANGUAGES CXX)

if(NOT WIN32 OR NOT MSVC)
    message(FATAL_ERROR "This probe must be built with MSVC for Windows.")
endif()

if(NOT CMAKE_SIZEOF_VOID_P EQUAL 4)
    message(FATAL_ERROR "GTA IV client modules must be built as 32-bit (Win32). Configure with -A Win32.")
endif()

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)
set(CMAKE_MSVC_RUNTIME_LIBRARY "MultiThreaded")

add_library(gtac_client_module_probe SHARED
    src/main.cpp
)

target_include_directories(gtac_client_module_probe PRIVATE
    "${CMAKE_CURRENT_SOURCE_DIR}/../gtac_addon_loader/sdk/include"
    "${CMAKE_CURRENT_SOURCE_DIR}/../gtac_addon_loader/sdk/Helper"
)

target_compile_definitions(gtac_client_module_probe PRIVATE
    WIN32_LEAN_AND_MEAN
    NOMINMAX
    _CRT_SECURE_NO_WARNINGS
)

set_target_properties(gtac_client_module_probe PROPERTIES
    OUTPUT_NAME "client_module_probe"
    PREFIX ""
    SUFFIX ".dll"
    RUNTIME_OUTPUT_DIRECTORY "${CMAKE_BINARY_DIR}/out"
    RUNTIME_OUTPUT_DIRECTORY_RELEASE "${CMAKE_BINARY_DIR}/out"
    RUNTIME_OUTPUT_DIRECTORY_DEBUG "${CMAKE_BINARY_DIR}/out"
)
