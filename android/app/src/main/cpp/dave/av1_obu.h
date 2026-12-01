// Undoes stock libwebrtc's AV1 depacketizer, which writes a size on every OBU (CalculateObuSizes).
// DAVE senders omit the last OBU's size, so the added one breaks decryption.
// Discord patches its libwebrtc instead: DAVE protocol.md, Appendix A.
#pragma once

#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#include <string.h>

/** OBU header bits (AV1 spec 5.3.2). The reserved bits are 0 in every frame libwebrtc assembles. */
#define AV1_OBU_FORBIDDEN_BITS 0x81
#define AV1_OBU_EXTENSION_BIT 0x04
#define AV1_OBU_SIZE_BIT 0x02

/** Longest leb128 OBU size libwebrtc writes. */
#define AV1_MAX_SIZE_BYTES 5

static inline size_t Av1HeaderSize(uint8_t header) { return (header & AV1_OBU_EXTENSION_BIT) ? 2 : 1; }

/**
 * Copies `frame` to `out` without its last OBU's size, and returns the new length. Returns 0 for other codecs:
 * sized OBUs must fill the frame exactly. `out` holds `size` bytes. `last_obu` gets the last OBU's offset.
 */
static inline size_t Av1StripLastObuSize(const uint8_t* frame, size_t size, uint8_t* out, size_t* last_obu) {
    size_t obu = 0;
    while (obu < size) {
        uint8_t header = frame[obu];
        if ((header & AV1_OBU_FORBIDDEN_BITS) || !(header & AV1_OBU_SIZE_BIT)) return 0;
        size_t size_start = obu + Av1HeaderSize(header);
        size_t payload = size_start;
        uint64_t payload_size = 0;
        bool more = true;
        while (more) {
            if (payload >= size || payload - size_start >= AV1_MAX_SIZE_BYTES) return 0;
            payload_size |= (uint64_t)(frame[payload] & 0x7f) << (7 * (payload - size_start));
            more = (frame[payload] & 0x80) != 0;
            payload++;
        }
        if (payload_size > size - payload) return 0;
        size_t next = payload + (size_t)payload_size;
        if (next == size) {
            memcpy(out, frame, size_start);
            out[obu] = (uint8_t)(header & ~AV1_OBU_SIZE_BIT);
            memcpy(out + size_start, frame + payload, size - payload);
            *last_obu = obu;
            return size - (payload - size_start);
        }
        obu = next;
    }
    return 0;
}

/**
 * Writes the size of the OBU at `last_obu` back in place, since some decoders refuse an OBU without one.
 * Returns the new length, or 0 when it would not fit in `capacity`.
 */
static inline size_t Av1RestoreLastObuSize(uint8_t* frame, size_t size, size_t capacity, size_t last_obu) {
    if (last_obu >= size) return 0;
    size_t size_start = last_obu + Av1HeaderSize(frame[last_obu]);
    if (size_start > size) return 0;
    size_t payload_size = size - size_start;
    uint8_t leb[AV1_MAX_SIZE_BYTES];
    size_t count = 0;
    size_t rest = payload_size;
    do {
        if (count == AV1_MAX_SIZE_BYTES) return 0;
        leb[count] = (uint8_t)(rest & 0x7f);
        rest >>= 7;
        if (rest) leb[count] |= 0x80;
        count++;
    } while (rest);
    if (count > capacity - size) return 0;
    memmove(frame + size_start + count, frame + size_start, payload_size);
    memcpy(frame + size_start, leb, count);
    frame[last_obu] |= AV1_OBU_SIZE_BIT;
    return size + count;
}
