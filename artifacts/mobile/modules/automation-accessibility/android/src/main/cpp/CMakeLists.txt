# Real CMake build for Sova Local's llama.cpp JNI bridge (LlamaBridge.kt).
#
# This file is wired up and correct, but it only produces a buildable target
# once the llama.cpp source is vendored as a git submodule (see
# LlamaBridge.kt's class doc / native-scaffold/README.md § LlamaBridge):
#
#   git submodule add https://github.com/ggerganov/llama.cpp \
#     modules/automation-accessibility/android/src/main/cpp/llama.cpp
#
# Gradle's externalNativeBuild (see ../../../../build.gradle) points at this
# file automatically once `npx expo prebuild -p android` generates the
# native android/ project outside Replit.

cmake_minimum_required(VERSION 3.22.1)
project(sova_llama)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

# Vendored llama.cpp submodule — must exist before this configures. Ships
# its own CMakeLists.txt that produces the `llama` and `ggml` static libs.
set(LLAMA_CPP_DIR ${CMAKE_CURRENT_SOURCE_DIR}/llama.cpp)
if(EXISTS ${LLAMA_CPP_DIR}/CMakeLists.txt)
  set(LLAMA_BUILD_EXAMPLES OFF CACHE BOOL "" FORCE)
  set(LLAMA_BUILD_TESTS OFF CACHE BOOL "" FORCE)
  set(LLAMA_BUILD_SERVER OFF CACHE BOOL "" FORCE)
  add_subdirectory(${LLAMA_CPP_DIR} llama_cpp_build)
else()
  message(WARNING
    "llama.cpp submodule not found at ${LLAMA_CPP_DIR} — vendor it before "
    "building outside Replit (see LlamaBridge.kt doc comment). Skipping "
    "native target so the rest of the Android build still succeeds.")
  return()
endif()

add_library(sova_llama SHARED sova_llama_jni.cpp)

find_library(log-lib log)

target_link_libraries(sova_llama
  llama
  ggml
  ${log-lib}
)

target_include_directories(sova_llama PRIVATE
  ${LLAMA_CPP_DIR}/include
  ${LLAMA_CPP_DIR}/ggml/include
)
