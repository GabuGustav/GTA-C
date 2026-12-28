cmake_minimum_required(VERSION 3.20)

project(entity_core
    VERSION 0.1.0
    DESCRIPTION "Reusable GTA Connected entity state module"
    LANGUAGES CXX
)

if(NOT CMAKE_SIZEOF_VOID_P EQUAL 8)
    message(FATAL_ERROR "entity_core supports 64-bit GTA Connected servers only.")
endif()

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

add_library(entity_core SHARED
    src/main.cpp
    src/api.cpp
    src/registry.cpp
    src/vehicle_condition.cpp
)

target_include_directories(entity_core PRIVATE
    ${CMAKE_CURRENT_SOURCE_DIR}/sdk/include
    ${CMAKE_CURRENT_SOURCE_DIR}/sdk/Helper
    ${CMAKE_CURRENT_SOURCE_DIR}/src
)

target_compile_definitions(entity_core PRIVATE
    NOMINMAX
    WIN32_LEAN_AND_MEAN
)

if(MSVC)
    target_compile_options(entity_core PRIVATE /W4 /EHsc)
    set_property(TARGET entity_core PROPERTY MSVC_RUNTIME_LIBRARY "MultiThreadedDLL")
    set_target_properties(entity_core PROPERTIES
        PREFIX ""
        OUTPUT_NAME "entity_core"
        SUFFIX ".dll"
    )
else()
    target_compile_options(entity_core PRIVATE -Wall -Wextra -Wpedantic -fvisibility=hidden)
    set_target_properties(entity_core PROPERTIES
        PREFIX ""
        OUTPUT_NAME "entity_core"
        SUFFIX ".so"
        POSITION_INDEPENDENT_CODE ON
    )
endif()

include(CTest)
if(BUILD_TESTING)
    add_executable(entity_core_registry_tests
        tests/registry_tests.cpp
        src/registry.cpp
        src/vehicle_condition.cpp
    )
    target_include_directories(entity_core_registry_tests PRIVATE
        ${CMAKE_CURRENT_SOURCE_DIR}/src
    )
    if(MSVC)
        target_compile_options(entity_core_registry_tests PRIVATE /W4 /EHsc)
    else()
        target_compile_options(entity_core_registry_tests PRIVATE -Wall -Wextra -Wpedantic)
    endif()
    add_test(NAME entity_core_registry_tests COMMAND entity_core_registry_tests)
endif()

install(TARGETS entity_core
    RUNTIME DESTINATION modules
    LIBRARY DESTINATION modules
)
