#include "ready_chunker.hpp"

#include <yyjson.h>

#include <cstdlib>
#include <cstring>
#include <string_view>

namespace isocord::gateway {
namespace {

constexpr int kOpDispatch = 0;
constexpr int kOpInvalidSession = 9;
constexpr int kOpHello = 10;

constexpr size_t kMaxGuildsPerBatch = 8;
constexpr size_t kMaxPrivateChannelsPerBatch = 40;
constexpr size_t kMaxUsersPerBatch = 80;
constexpr size_t kMaxFriendsPerBatch = 80;

struct JsonDoc {
    yyjson_doc* ptr;
    explicit JsonDoc(const char* data, size_t len) : ptr(yyjson_read(data, len, 0)) {}
    ~JsonDoc() { yyjson_doc_free(ptr); }
    JsonDoc(const JsonDoc&) = delete;
    JsonDoc& operator=(const JsonDoc&) = delete;
};

struct JsonMutDoc {
    yyjson_mut_doc* ptr;
    JsonMutDoc() : ptr(yyjson_mut_doc_new(nullptr)) {}
    ~JsonMutDoc() { yyjson_mut_doc_free(ptr); }
    JsonMutDoc(const JsonMutDoc&) = delete;
    JsonMutDoc& operator=(const JsonMutDoc&) = delete;
};

struct Serialized {
    char* ptr = nullptr;
    size_t len = 0;
    explicit Serialized(const yyjson_val* val) {
        if (val) ptr = yyjson_val_write(val, 0, &len);
    }
    explicit Serialized(const yyjson_mut_val* val) {
        if (val) ptr = yyjson_mut_val_write(val, 0, &len);
    }
    ~Serialized() { std::free(ptr); }
    Serialized(const Serialized&) = delete;
    Serialized& operator=(const Serialized&) = delete;
    std::string_view view() const { return ptr ? std::string_view(ptr, len) : std::string_view(); }
};

std::string read_str(yyjson_val* val) {
    if (!yyjson_is_str(val)) return {};
    return std::string(yyjson_get_str(val), yyjson_get_len(val));
}

bool key_equals(yyjson_val* key, const char* lit) {
    return yyjson_equals_str(key, lit);
}

bool is_stripped_guild_key(yyjson_val* key) {
    return key_equals(key, "stage_instances") ||
           key_equals(key, "guild_scheduled_events") ||
           key_equals(key, "embedded_activities") ||
           key_equals(key, "soundboard_sounds") ||
           key_equals(key, "presences") ||
           key_equals(key, "voice_states") ||
           key_equals(key, "activity_instances") ||
           key_equals(key, "incidents_data");
}

std::string build_dispatch_frame(bool has_s, int64_t s, const char* type, std::string_view d_json) {
    std::string frame;
    frame.reserve(d_json.size() + 64);
    frame.append("{\"op\":0,");
    if (has_s) {
        frame.append("\"s\":");
        frame.append(std::to_string(s));
        frame.push_back(',');
    }
    frame.append("\"t\":\"");
    frame.append(type);
    frame.append("\",\"d\":");
    frame.append(d_json);
    frame.push_back('}');
    return frame;
}

void add_copied_field(yyjson_mut_doc* mdoc, yyjson_mut_val* dst, yyjson_val* src, const char* key) {
    yyjson_val* val = yyjson_obj_get(src, key);
    if (!val) return;
    yyjson_mut_val* k = yyjson_mut_str(mdoc, key);
    yyjson_mut_val* v = yyjson_val_mut_copy(mdoc, val);
    if (k && v) yyjson_mut_obj_add(dst, k, v);
}

std::string serialize_trimmed_guild(yyjson_val* guild) {
    JsonMutDoc mdoc;
    if (!mdoc.ptr) return {};
    yyjson_mut_val* out = yyjson_mut_obj(mdoc.ptr);
    if (!out) return {};
    yyjson_mut_doc_set_root(mdoc.ptr, out);

    yyjson_obj_iter iter = yyjson_obj_iter_with(guild);
    yyjson_val* key = nullptr;
    while ((key = yyjson_obj_iter_next(&iter)) != nullptr) {
        if (is_stripped_guild_key(key)) continue;
        yyjson_val* val = yyjson_obj_iter_get_val(key);
        yyjson_mut_val* mk = yyjson_val_mut_copy(mdoc.ptr, key);
        yyjson_mut_val* mv = yyjson_val_mut_copy(mdoc.ptr, val);
        if (mk && mv) yyjson_mut_obj_add(out, mk, mv);
    }
    Serialized json(out);
    return std::string(json.view());
}

std::string serialize_supplemental_guild(yyjson_val* guild) {
    JsonMutDoc mdoc;
    if (!mdoc.ptr) return {};
    yyjson_mut_val* out = yyjson_mut_obj(mdoc.ptr);
    if (!out) return {};
    yyjson_mut_doc_set_root(mdoc.ptr, out);
    add_copied_field(mdoc.ptr, out, guild, "id");
    add_copied_field(mdoc.ptr, out, guild, "unavailable");
    add_copied_field(mdoc.ptr, out, guild, "voice_states");
    Serialized json(out);
    return std::string(json.view());
}

void flush_simple_array_batch(
    std::vector<std::string>& out,
    bool has_s,
    int64_t s,
    const char* event_name,
    const char* field_name,
    std::string& items_json,
    size_t& count
) {
    if (count == 0) return;
    std::string d;
    d.reserve(items_json.size() + 40);
    d.append("{\"");
    d.append(field_name);
    d.append("\":[");
    d.append(items_json);
    d.append("]}");
    out.push_back(build_dispatch_frame(has_s, s, event_name, d));
    items_json.clear();
    count = 0;
}

void append_array_chunks(
    std::vector<std::string>& out,
    bool has_s,
    int64_t s,
    yyjson_val* arr,
    const char* event_name,
    const char* field_name,
    size_t max_chunk_bytes,
    size_t max_items
) {
    if (!yyjson_is_arr(arr)) return;
    std::string items;
    size_t count = 0;
    yyjson_arr_iter iter = yyjson_arr_iter_with(arr);
    yyjson_val* item = nullptr;
    while ((item = yyjson_arr_iter_next(&iter)) != nullptr) {
        Serialized json(item);
        auto sv = json.view();
        if (sv.empty()) continue;
        if (count > 0 && (items.size() + sv.size() > max_chunk_bytes || count >= max_items)) {
            flush_simple_array_batch(out, has_s, s, event_name, field_name, items, count);
        }
        if (count > 0) items.push_back(',');
        items.append(sv);
        count++;
    }
    flush_simple_array_batch(out, has_s, s, event_name, field_name, items, count);
}

void emit_ready_start(
    std::vector<std::string>& out,
    bool has_s,
    int64_t s,
    yyjson_val* d,
    yyjson_val* guilds
) {
    JsonMutDoc mdoc;
    if (!mdoc.ptr) return;
    yyjson_mut_val* start = yyjson_mut_obj(mdoc.ptr);
    if (!start) return;
    yyjson_mut_doc_set_root(mdoc.ptr, start);

    static constexpr const char* kMetaKeys[] = {
        "session_id",
        "resume_gateway_url",
        "qos_token",
        "api_code_version",
        "user",
        "sessions",
        "user_settings_proto",
        "user_guild_settings",
        "notification_settings",
        "read_state",
        "relationships",
    };
    for (const char* key : kMetaKeys) {
        add_copied_field(mdoc.ptr, start, d, key);
    }

    yyjson_mut_val* guild_ids = yyjson_mut_arr(mdoc.ptr);
    int64_t full = 0;
    int64_t partial = 0;
    int64_t unavailable = 0;
    if (yyjson_is_arr(guilds) && guild_ids) {
        yyjson_arr_iter iter = yyjson_arr_iter_with(guilds);
        yyjson_val* guild = nullptr;
        while ((guild = yyjson_arr_iter_next(&iter)) != nullptr) {
            yyjson_val* id = yyjson_obj_get(guild, "id");
            if (yyjson_is_str(id)) {
                yyjson_mut_arr_append(guild_ids, yyjson_val_mut_copy(mdoc.ptr, id));
            }
            yyjson_val* mode = yyjson_obj_get(guild, "data_mode");
            yyjson_val* unavail = yyjson_obj_get(guild, "unavailable");
            if (mode && yyjson_equals_str(mode, "partial")) partial++;
            else if ((mode && yyjson_equals_str(mode, "unavailable")) || yyjson_is_true(unavail)) unavailable++;
            else full++;
        }
    }
    if (guild_ids) yyjson_mut_obj_add_val(mdoc.ptr, start, "guild_ids", guild_ids);

    yyjson_mut_val* stats = yyjson_mut_obj(mdoc.ptr);
    if (stats) {
        yyjson_mut_obj_add_sint(mdoc.ptr, stats, "full", full);
        yyjson_mut_obj_add_sint(mdoc.ptr, stats, "partial", partial);
        yyjson_mut_obj_add_sint(mdoc.ptr, stats, "unavailable", unavailable);
        yyjson_mut_obj_add_val(mdoc.ptr, start, "guild_stats", stats);
    }

    Serialized json(start);
    if (!json.view().empty()) {
        out.push_back(build_dispatch_frame(has_s, s, "ISOCORD_READY_START", json.view()));
    }
}

void flush_guild_batch(
    std::vector<std::string>& out,
    bool has_s,
    int64_t s,
    std::string& guilds_json,
    std::string& members_json,
    bool has_merged_members,
    size_t& count
) {
    if (count == 0) return;
    std::string d;
    d.reserve(guilds_json.size() + members_json.size() + 48);
    d.append("{\"guilds\":[");
    d.append(guilds_json);
    d.push_back(']');
    if (has_merged_members) {
        d.append(",\"merged_members\":[");
        d.append(members_json);
        d.push_back(']');
    }
    d.push_back('}');
    out.push_back(build_dispatch_frame(has_s, s, "ISOCORD_READY_GUILD_BATCH", d));
    guilds_json.clear();
    members_json.clear();
    count = 0;
}

void emit_ready_guilds(
    std::vector<std::string>& out,
    bool has_s,
    int64_t s,
    yyjson_val* guilds,
    yyjson_val* merged_members,
    size_t max_chunk_bytes
) {
    if (!yyjson_is_arr(guilds)) return;
    const bool has_members = yyjson_is_arr(merged_members);
    std::string guilds_json;
    std::string members_json;
    size_t count = 0;

    size_t total = yyjson_arr_size(guilds);
    yyjson_arr_iter g_iter = yyjson_arr_iter_with(guilds);
    yyjson_arr_iter m_iter{};
    if (has_members) m_iter = yyjson_arr_iter_with(merged_members);

    for (size_t i = 0; i < total; i++) {
        yyjson_val* guild = yyjson_arr_iter_next(&g_iter);
        yyjson_val* members = has_members ? yyjson_arr_iter_next(&m_iter) : nullptr;
        if (!yyjson_is_obj(guild)) continue;

        std::string g_str = serialize_trimmed_guild(guild);
        if (g_str.empty()) continue;

        std::string m_str = "[]";
        if (has_members && yyjson_is_arr(members)) {
            Serialized m_ser(members);
            if (!m_ser.view().empty()) m_str.assign(m_ser.view());
        }

        const size_t entry_bytes = g_str.size() + (has_members ? m_str.size() : 0);
        if (count > 0 && (guilds_json.size() + members_json.size() + entry_bytes > max_chunk_bytes || count >= kMaxGuildsPerBatch)) {
            flush_guild_batch(out, has_s, s, guilds_json, members_json, has_members, count);
        }
        if (count > 0) {
            guilds_json.push_back(',');
            if (has_members) members_json.push_back(',');
        }
        guilds_json.append(g_str);
        if (has_members) members_json.append(m_str);
        count++;
    }
    flush_guild_batch(out, has_s, s, guilds_json, members_json, has_members, count);
}

void chunk_ready_payload(
    std::vector<std::string>& out,
    bool has_s,
    int64_t s,
    yyjson_val* d,
    size_t max_chunk_bytes
) {
    yyjson_val* guilds = yyjson_obj_get(d, "guilds");
    emit_ready_start(out, has_s, s, d, guilds);
    emit_ready_guilds(out, has_s, s, guilds, yyjson_obj_get(d, "merged_members"), max_chunk_bytes);
    append_array_chunks(
        out,
        has_s,
        s,
        yyjson_obj_get(d, "private_channels"),
        "ISOCORD_READY_PRIVATE_CHANNELS_BATCH",
        "private_channels",
        max_chunk_bytes,
        kMaxPrivateChannelsPerBatch
    );
    append_array_chunks(
        out,
        has_s,
        s,
        yyjson_obj_get(d, "users"),
        "ISOCORD_READY_USERS_BATCH",
        "users",
        max_chunk_bytes,
        kMaxUsersPerBatch
    );
    out.push_back(build_dispatch_frame(has_s, s, "ISOCORD_READY_COMPLETE", "{}"));
}

void flush_supplemental_friends(
    std::vector<std::string>& out,
    bool has_s,
    int64_t s,
    std::string& friends_json,
    size_t& count
) {
    if (count == 0) return;
    std::string d;
    d.reserve(friends_json.size() + 48);
    d.append("{\"merged_presences\":{\"friends\":[");
    d.append(friends_json);
    d.append("]}}");
    out.push_back(build_dispatch_frame(has_s, s, "ISOCORD_READY_SUPPLEMENTAL_FRIENDS_BATCH", d));
    friends_json.clear();
    count = 0;
}

void chunk_supplemental_payload(
    std::vector<std::string>& out,
    bool has_s,
    int64_t s,
    yyjson_val* d,
    size_t max_chunk_bytes
) {
    out.push_back(build_dispatch_frame(has_s, s, "ISOCORD_READY_SUPPLEMENTAL_START", "{}"));

    yyjson_val* merged_presences = yyjson_obj_get(d, "merged_presences");
    yyjson_val* friends = yyjson_is_obj(merged_presences) ? yyjson_obj_get(merged_presences, "friends") : nullptr;
    if (yyjson_is_arr(friends)) {
        std::string friends_json;
        size_t count = 0;
        yyjson_arr_iter iter = yyjson_arr_iter_with(friends);
        yyjson_val* item = nullptr;
        while ((item = yyjson_arr_iter_next(&iter)) != nullptr) {
            Serialized json(item);
            auto sv = json.view();
            if (sv.empty()) continue;
            if (count > 0 && (friends_json.size() + sv.size() > max_chunk_bytes || count >= kMaxFriendsPerBatch)) {
                flush_supplemental_friends(out, has_s, s, friends_json, count);
            }
            if (count > 0) friends_json.push_back(',');
            friends_json.append(sv);
            count++;
        }
        flush_supplemental_friends(out, has_s, s, friends_json, count);
    }

    yyjson_val* guilds = yyjson_obj_get(d, "guilds");
    if (yyjson_is_arr(guilds)) {
        std::string guilds_json;
        size_t count = 0;
        yyjson_arr_iter iter = yyjson_arr_iter_with(guilds);
        yyjson_val* guild = nullptr;
        while ((guild = yyjson_arr_iter_next(&iter)) != nullptr) {
            if (!yyjson_is_obj(guild)) continue;
            // Unavailable guilds or guilds with empty voice_states still reset/skip cleanly; omit empty active guilds.
            yyjson_val* vs = yyjson_obj_get(guild, "voice_states");
            yyjson_val* unavail = yyjson_obj_get(guild, "unavailable");
            if (!yyjson_is_true(unavail) && (!yyjson_is_arr(vs) || yyjson_arr_size(vs) == 0)) continue;

            std::string g_str = serialize_supplemental_guild(guild);
            if (g_str.empty()) continue;
            if (count > 0 && (guilds_json.size() + g_str.size() > max_chunk_bytes || count >= kMaxGuildsPerBatch)) {
                flush_simple_array_batch(out, has_s, s, "ISOCORD_READY_SUPPLEMENTAL_GUILD_BATCH", "guilds", guilds_json, count);
            }
            if (count > 0) guilds_json.push_back(',');
            guilds_json.append(g_str);
            count++;
        }
        flush_simple_array_batch(out, has_s, s, "ISOCORD_READY_SUPPLEMENTAL_GUILD_BATCH", "guilds", guilds_json, count);
    }

    out.push_back(build_dispatch_frame(has_s, s, "ISOCORD_READY_SUPPLEMENTAL_COMPLETE", "{}"));
}

}  // namespace

EnvelopeInfo peek_envelope(const char* data, size_t len) {
    EnvelopeInfo info;
    JsonDoc doc(data, len);
    if (!doc.ptr) return info;
    yyjson_val* root = yyjson_doc_get_root(doc.ptr);
    if (!yyjson_is_obj(root)) return info;

    yyjson_val* op = yyjson_obj_get(root, "op");
    if (!yyjson_is_int(op)) return info;
    info.valid = true;
    info.op = yyjson_get_int(op);

    yyjson_val* s = yyjson_obj_get(root, "s");
    if (yyjson_is_int(s)) {
        info.has_s = true;
        info.s = yyjson_get_sint(s);
    }

    info.t = read_str(yyjson_obj_get(root, "t"));
    yyjson_val* d = yyjson_obj_get(root, "d");

    if (info.op == kOpHello && yyjson_is_obj(d)) {
        yyjson_val* interval = yyjson_obj_get(d, "heartbeat_interval");
        if (yyjson_is_num(interval)) {
            info.heartbeat_interval = static_cast<int64_t>(yyjson_get_num(interval));
        }
    } else if (info.op == kOpInvalidSession) {
        info.resumable = yyjson_is_true(d);
    } else if (info.op == kOpDispatch && info.t == "READY" && yyjson_is_obj(d)) {
        info.session_id = read_str(yyjson_obj_get(d, "session_id"));
        info.resume_url = read_str(yyjson_obj_get(d, "resume_gateway_url"));
    }
    return info;
}

std::vector<std::string> chunk_dispatch(const char* data, size_t len, size_t max_chunk_bytes) {
    std::vector<std::string> out;
    JsonDoc doc(data, len);
    if (!doc.ptr) return out;
    yyjson_val* root = yyjson_doc_get_root(doc.ptr);
    if (!yyjson_is_obj(root)) return out;

    yyjson_val* s_val = yyjson_obj_get(root, "s");
    const bool has_s = yyjson_is_int(s_val);
    const int64_t s = has_s ? yyjson_get_sint(s_val) : 0;
    std::string type = read_str(yyjson_obj_get(root, "t"));
    yyjson_val* d = yyjson_obj_get(root, "d");
    if (!yyjson_is_obj(d)) return out;

    if (type == "READY") {
        chunk_ready_payload(out, has_s, s, d, max_chunk_bytes);
    } else if (type == "READY_SUPPLEMENTAL") {
        chunk_supplemental_payload(out, has_s, s, d, max_chunk_bytes);
    }
    return out;
}

}  // namespace isocord::gateway
