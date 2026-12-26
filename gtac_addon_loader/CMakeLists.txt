cmake_minimum_required(VERSION 3.15)
project(gtac_addon_loader LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_MSVC_RUNTIME_LIBRARY "MultiThreaded")

if(NOT CMAKE_SIZEOF_VOID_P EQUAL 4)
    message(FATAL_ERROR "Client module for GTA IV must be built as 32-bit (Win32).")
endif()

add_library(gtac_addon_loader SHARED
    src/main.cpp
    src/ide_loader.cpp
)

target_include_directories(gtac_addon_loader PRIVATE
    ${CMAKE_CURRENT_SOURCE_DIR}/sdk/include
    ${CMAKE_CURRENT_SOURCE_DIR}/sdk/Helper
    ${CMAKE_CURRENT_SOURCE_DIR}/src
)

target_compile_definitions(gtac_addon_loader PRIVATE
    WIN32_LEAN_AND_MEAN
    NOMINMAX
    _CRT_SECURE_NO_WARNINGS
)

set_target_properties(gtac_addon_loader PROPERTIES
    OUTPUT_NAME "addon_loader"
    PREFIX ""
)
