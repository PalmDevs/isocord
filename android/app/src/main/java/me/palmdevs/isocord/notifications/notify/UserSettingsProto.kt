package me.palmdevs.isocord.notifications.notify

import android.util.Log
import java.io.EOFException
import kotlinx.serialization.Serializable
import okio.Buffer
import okio.ByteString.Companion.decodeBase64

private const val TAG = "IsocordSettingsProto"

/** PreloadedUserSettings' `notifications` category, and the fields of it read here. */
private const val NOTIFICATIONS = 7
private const val REACTION_NOTIFICATIONS = 7
private const val CUSTOM_STATUS_PUSH_NOTIFICATIONS = 9

private const val WIRE_VARINT = 0
private const val WIRE_FIXED64 = 1
private const val WIRE_BYTES = 2
private const val WIRE_FIXED32 = 5

/** The account's synced notification settings (settingsProto.ts reads the same fields). */
@Serializable
data class SyncedNotificationSettings(
  /** A [me.palmdevs.isocord.network.ReactionNotifications]. */
  val reactions: Int = 0,
  /** A [me.palmdevs.isocord.network.StatusNotifications]. */
  val statuses: Int = 0,
)

/** Reads a base64 PreloadedUserSettings message. Null when it is unreadable or lacks the category, as partial ones may. */
fun readNotificationSettings(proto: String): SyncedNotificationSettings? {
  val bytes = proto.decodeBase64() ?: return null
  return try {
    var category: Buffer? = null
    readFields(Buffer().write(bytes)) { field, _, message -> if (field == NOTIFICATIONS && message != null) category = message }
    category?.let { message ->
      var settings = SyncedNotificationSettings()
      readFields(message) { field, value, _ ->
        when (field) {
          REACTION_NOTIFICATIONS -> settings = settings.copy(reactions = value.toInt())
          CUSTOM_STATUS_PUSH_NOTIFICATIONS -> settings = settings.copy(statuses = value.toInt())
        }
      }
      settings
    }
  } catch (e: EOFException) {
    Log.w(TAG, "truncated settings: ${e.javaClass.simpleName}")
    null
  } catch (e: IllegalArgumentException) {
    Log.w(TAG, "unreadable settings: ${e.message}")
    null
  }
}

/** Calls [onField] with each field's number, and its varint or its bytes. */
private fun readFields(source: Buffer, onField: (field: Int, value: Long, bytes: Buffer?) -> Unit) {
  while (!source.exhausted()) {
    val tag = source.readVarint().toInt()
    val field = tag ushr 3
    when (val wire = tag and 7) {
      WIRE_VARINT -> onField(field, source.readVarint(), null)
      WIRE_BYTES -> {
        val length = source.readVarint()
        val message = Buffer()
        source.require(length)
        message.write(source, length)
        onField(field, 0, message)
      }
      WIRE_FIXED64 -> source.skip(Long.SIZE_BYTES.toLong())
      WIRE_FIXED32 -> source.skip(Int.SIZE_BYTES.toLong())
      else -> throw IllegalArgumentException("wire type $wire")
    }
  }
}

private fun Buffer.readVarint(): Long {
  var result = 0L
  var shift = 0
  while (shift < Long.SIZE_BITS) {
    val byte = readByte().toInt()
    result = result or ((byte and 0x7f).toLong() shl shift)
    if (byte and 0x80 == 0) return result
    shift += 7
  }
  throw IllegalArgumentException("varint too long")
}
