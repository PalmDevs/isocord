#include <jni.h>

#include <string>
#include <vector>

#include "ready_chunker.hpp"

namespace {

jstring to_jstring(JNIEnv* env, const std::string& value) {
    return env->NewStringUTF(value.c_str());
}

}  // namespace

#define FN(name) Java_me_palmdevs_isocord_gateway_ReadyChunker_##name

extern "C" {

JNIEXPORT jobject JNICALL FN(nativePeekEnvelope)(JNIEnv* env, jclass, jbyteArray utf8) {
    if (!utf8) return nullptr;
    const jsize len = env->GetArrayLength(utf8);
    jbyte* ptr = env->GetByteArrayElements(utf8, nullptr);
    if (!ptr) return nullptr;

    const auto info = isocord::gateway::peek_envelope(reinterpret_cast<const char*>(ptr), static_cast<size_t>(len));
    env->ReleaseByteArrayElements(utf8, ptr, JNI_ABORT);
    if (!info.valid) return nullptr;

    jclass cls = env->FindClass("me/palmdevs/isocord/gateway/EnvelopeInfo");
    if (!cls) return nullptr;
    jmethodID ctor = env->GetMethodID(
        cls,
        "<init>",
        "(IZJLjava/lang/String;Ljava/lang/String;Ljava/lang/String;JZ)V"
    );
    if (!ctor) return nullptr;

    jstring t = info.t.empty() ? nullptr : to_jstring(env, info.t);
    jstring session_id = info.session_id.empty() ? nullptr : to_jstring(env, info.session_id);
    jstring resume_url = info.resume_url.empty() ? nullptr : to_jstring(env, info.resume_url);
    return env->NewObject(
        cls,
        ctor,
        static_cast<jint>(info.op),
        static_cast<jboolean>(info.has_s),
        static_cast<jlong>(info.s),
        t,
        session_id,
        resume_url,
        static_cast<jlong>(info.heartbeat_interval),
        static_cast<jboolean>(info.resumable)
    );
}

JNIEXPORT jobjectArray JNICALL FN(nativeChunkDispatch)(JNIEnv* env, jclass, jbyteArray utf8, jint maxChunkBytes) {
    if (!utf8) return nullptr;
    const jsize len = env->GetArrayLength(utf8);
    jbyte* ptr = env->GetByteArrayElements(utf8, nullptr);
    if (!ptr) return nullptr;

    const size_t limit = maxChunkBytes > 0 ? static_cast<size_t>(maxChunkBytes) : 40000;
    const auto chunks = isocord::gateway::chunk_dispatch(
        reinterpret_cast<const char*>(ptr),
        static_cast<size_t>(len),
        limit
    );
    env->ReleaseByteArrayElements(utf8, ptr, JNI_ABORT);

    jclass str_cls = env->FindClass("java/lang/String");
    if (!str_cls) return nullptr;
    jobjectArray result = env->NewObjectArray(static_cast<jsize>(chunks.size()), str_cls, nullptr);
    if (!result) return nullptr;

    for (size_t i = 0; i < chunks.size(); i++) {
        jstring item = to_jstring(env, chunks[i]);
        env->SetObjectArrayElement(result, static_cast<jsize>(i), item);
        env->DeleteLocalRef(item);
    }
    return result;
}

}  // extern "C"
