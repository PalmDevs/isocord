package com.margelo.nitro.isocord

import android.view.KeyEvent
import android.view.View
import android.widget.EditText
import androidx.annotation.Keep
import com.facebook.proguard.annotations.DoNotStrip
import com.facebook.react.R
import com.facebook.react.bridge.UiThreadUtil
import com.margelo.nitro.NitroModules
import java.util.concurrent.CopyOnWriteArrayList
import me.palmdevs.isocord.MainActivity

/**
 * Hardware keys at the edges of text fields. React Native's onKeyPress hears only the soft keyboard on Android, and
 * a hardware arrow at a field's edge moves the focus by Android's own search.
 */
@DoNotStrip
@Keep
/** How far up from a focused field its `nativeID` is looked for: the field, then the view holding it. */
private const val NATIVE_ID_DEPTH = 2

class HybridIsocordKeys : HybridIsocordKeysSpec() {
  private class Watch(val prefix: String, val listener: (FieldEdgeKey) -> Unit)

  private val watches = CopyOnWriteArrayList<Watch>()
  private var activity: MainActivity? = null

  /** The key whose down was consumed: its up is consumed too. */
  private var consumedKey: Int? = null

  private val interceptor: (KeyEvent) -> Boolean = interceptor@{ event ->
    if (event.action == KeyEvent.ACTION_UP && event.keyCode == consumedKey) {
      consumedKey = null
      return@interceptor true
    }
    // A soft keyboard's keys reach onKeyPress already.
    if (event.action != KeyEvent.ACTION_DOWN || event.flags and KeyEvent.FLAG_SOFT_KEYBOARD != 0) {
      return@interceptor false
    }
    if (event.isShiftPressed) return@interceptor false
    val field = activity?.currentFocus as? EditText ?: return@interceptor false
    val nativeId = nativeIdOf(field) ?: return@interceptor false
    val watching = watches.filter { nativeId.startsWith(it.prefix) }
    if (watching.isEmpty()) return@interceptor false
    val key = edgeKey(event.keyCode, field) ?: return@interceptor false
    consumedKey = event.keyCode
    val edge = FieldEdgeKey(nativeId, key)
    for (watch in watching) watch.listener(edge)
    true
  }

  /**
   * The field's `nativeID`: on the field itself (a TextInput), or on the native view that holds it (the composer's
   * input, which a command's text option uses).
   */
  private fun nativeIdOf(field: EditText): String? =
    generateSequence(field as View) { it.parent as? View }
      .take(NATIVE_ID_DEPTH)
      .firstNotNullOfOrNull { it.getTag(R.id.view_tag_native_id) as? String }

  /** The edge the key is pressed at, or null for a key the field handles itself. */
  private fun edgeKey(keyCode: Int, field: EditText): String? {
    val start = field.selectionStart
    val collapsed = start == field.selectionEnd
    return when {
      keyCode == KeyEvent.KEYCODE_DEL && field.length() == 0 -> "backspace"
      keyCode == KeyEvent.KEYCODE_DPAD_LEFT && collapsed && start == 0 -> "left"
      keyCode == KeyEvent.KEYCODE_DPAD_RIGHT && collapsed && start == field.length() -> "right"
      else -> null
    }
  }

  override fun onFieldEdgeKey(prefix: String, listener: (event: FieldEdgeKey) -> Unit): () -> Unit {
    val watch = Watch(prefix, listener)
    watches.add(watch)
    UiThreadUtil.runOnUiThread { sync() }
    return {
      watches.remove(watch)
      UiThreadUtil.runOnUiThread { sync() }
    }
  }

  /** Hooks the activity while anything is watched, and unhooks it after. */
  private fun sync() {
    val next = (NitroModules.applicationContext?.currentActivity as? MainActivity).takeIf { watches.isNotEmpty() }
    if (next === activity) return
    if (activity?.keyInterceptor === interceptor) activity?.keyInterceptor = null
    activity = next
    next?.keyInterceptor = interceptor
  }

  override fun dispose() {
    watches.clear()
    UiThreadUtil.runOnUiThread { sync() }
    super.dispose()
  }
}
