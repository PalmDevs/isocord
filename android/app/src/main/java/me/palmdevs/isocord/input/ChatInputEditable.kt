package me.palmdevs.isocord.input

import android.os.Build
import android.text.Editable
import android.text.NoCopySpan
import android.text.SpanWatcher
import android.text.Spannable
import android.text.SpannableStringBuilder
import android.text.TextWatcher
import android.text.style.ReplacementSpan

/** The platform's private text layout watcher, wrapped by [ChatInputEditable]. */
private val layoutWatcherClass: Class<*> = Class.forName("android.text.DynamicLayout\$ChangeWatcher")

/**
 * The composer's text, after androidx.emoji2 `SpannableBuilder`, which replaces it as the field's editable.
 * An edit moves every span after it, and the layout lays out the whole paragraph again per moved replacement span.
 * Those calls are dropped during an edit. The edit already lays out its paragraph.
 */
class ChatInputEditable(text: CharSequence) : SpannableStringBuilder(text) {
  private val watchers = ArrayList<LayoutWatcher>()
  private var editing = 0

  override fun replace(start: Int, end: Int, tb: CharSequence, tbstart: Int, tbend: Int): SpannableStringBuilder {
    editing++
    try {
      return super.replace(start, end, tb, tbstart, tbend)
    } finally {
      editing--
    }
  }

  override fun setSpan(what: Any?, start: Int, end: Int, flags: Int) {
    val span = if (isLayoutWatcher(what)) LayoutWatcher(what!!).also(watchers::add) else what
    super.setSpan(span, start, end, flags)
  }

  @Suppress("UNCHECKED_CAST")
  override fun <T : Any?> getSpans(queryStart: Int, queryEnd: Int, kind: Class<T>?): Array<T> {
    if (kind != layoutWatcherClass) return super.getSpans(queryStart, queryEnd, kind)
    val wrapped = super.getSpans(queryStart, queryEnd, LayoutWatcher::class.java)
    val result = java.lang.reflect.Array.newInstance(kind, wrapped.size) as Array<T>
    wrapped.forEachIndexed { index, watcher -> result[index] = watcher.layout as T }
    return result
  }

  override fun removeSpan(what: Any?) {
    val watcher = watcherFor(what)
    super.removeSpan(watcher ?: what)
    if (watcher != null) watchers.remove(watcher)
  }

  override fun getSpanStart(tag: Any?): Int = super.getSpanStart(watcherFor(tag) ?: tag)

  override fun getSpanEnd(tag: Any?): Int = super.getSpanEnd(watcherFor(tag) ?: tag)

  override fun getSpanFlags(tag: Any?): Int = super.getSpanFlags(watcherFor(tag) ?: tag)

  override fun nextSpanTransition(start: Int, limit: Int, kind: Class<*>?): Int =
    super.nextSpanTransition(start, limit, if (kind == null || kind == layoutWatcherClass) LayoutWatcher::class.java else kind)

  private fun isLayoutWatcher(span: Any?): Boolean = span != null && span.javaClass == layoutWatcherClass

  private fun watcherFor(span: Any?): LayoutWatcher? =
    if (isLayoutWatcher(span)) watchers.firstOrNull { it.layout === span } else null

  /** Passes everything to the layout but the span moves of an edit. Not copied, like the watcher it wraps. */
  private inner class LayoutWatcher(val layout: Any) : TextWatcher, SpanWatcher, NoCopySpan {
    override fun beforeTextChanged(s: CharSequence, start: Int, count: Int, after: Int) =
      (layout as TextWatcher).beforeTextChanged(s, start, count, after)

    override fun onTextChanged(s: CharSequence, start: Int, before: Int, count: Int) =
      (layout as TextWatcher).onTextChanged(s, start, before, count)

    override fun afterTextChanged(s: Editable) = (layout as TextWatcher).afterTextChanged(s)

    override fun onSpanAdded(text: Spannable, what: Any, start: Int, end: Int) =
      (layout as SpanWatcher).onSpanAdded(text, what, start, end)

    override fun onSpanRemoved(text: Spannable, what: Any, start: Int, end: Int) =
      (layout as SpanWatcher).onSpanRemoved(text, what, start, end)

    override fun onSpanChanged(text: Spannable, what: Any, ostart: Int, oend: Int, nstart: Int, nend: Int) {
      if (editing > 0 && what is ReplacementSpan) return
      // Before Android P an edit can report a start past the end (emoji2 b/67926915). The layout starts over from 0.
      val legacy = Build.VERSION.SDK_INT < Build.VERSION_CODES.P
      (layout as SpanWatcher).onSpanChanged(
        text,
        what,
        if (legacy && ostart > oend) 0 else ostart,
        oend,
        if (legacy && nstart > nend) 0 else nstart,
        nend,
      )
    }
  }

  /** Makes the field's text a [ChatInputEditable]. */
  object Factory : Editable.Factory() {
    override fun newEditable(source: CharSequence): Editable = ChatInputEditable(source)
  }
}
