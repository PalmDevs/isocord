# libisocord_gateway.so: yyjson, fetched by vendor/yyjson/fetch.sh, plus the READY chunker and its JNI bridge.
set(YYJSON_ROOT ${CMAKE_CURRENT_SOURCE_DIR}/../../../../../../vendor/yyjson/src)
if(NOT EXISTS ${YYJSON_ROOT}/src/yyjson.c)
    message(FATAL_ERROR "yyjson is missing. Run vendor/yyjson/fetch.sh")
endif()

add_library(yyjson STATIC ${YYJSON_ROOT}/src/yyjson.c)
target_include_directories(yyjson PUBLIC ${YYJSON_ROOT}/src)
set_target_properties(yyjson PROPERTIES POSITION_INDEPENDENT_CODE ON)
target_compile_options(yyjson PRIVATE -O3)

add_library(isocord_gateway SHARED
    ready_chunker.cpp
    ready_chunker_jni.cpp)
set_target_properties(isocord_gateway PROPERTIES CXX_STANDARD 20 CXX_STANDARD_REQUIRED ON)
target_link_libraries(isocord_gateway PRIVATE yyjson log)
target_link_options(isocord_gateway PRIVATE -Wl,--exclude-libs,ALL -Wl,--gc-sections)
