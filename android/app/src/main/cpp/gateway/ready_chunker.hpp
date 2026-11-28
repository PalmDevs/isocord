#pragma once

#include <cstddef>
#include <cstdint>
#include <string>
#include <vector>

namespace isocord::gateway {

struct EnvelopeInfo {
    bool valid = false;
    int op = -1;
    bool has_s = false;
    int64_t s = 0;
    std::string t;
    std::string session_id;
    std::string resume_url;
    int64_t heartbeat_interval = 0;
    bool resumable = false;
};

/** Peeks op, sequence, dispatch type, and control fields from one UTF-8 gateway frame. */
EnvelopeInfo peek_envelope(const char* data, size_t len);

/** Trims unused fields and slices READY or READY_SUPPLEMENTAL into bounded JSON dispatch chunks. */
std::vector<std::string> chunk_dispatch(const char* data, size_t len, size_t max_chunk_bytes);

}  // namespace isocord::gateway
