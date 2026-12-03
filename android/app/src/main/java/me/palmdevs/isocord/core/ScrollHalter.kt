package me.palmdevs.isocord.core

/**
 * A view whose Compose content scrolls. [haltScrolls] stops a fling where it is.
 * HybridIsocordScroll calls it on a tab switch.
 */
interface ScrollHalter {
  fun haltScrolls()
}

/** The halt of a Compose list, set while it is composed (see [ScrollHalter]). */
class ScrollHaltTarget {
  var halt: (() -> Unit)? = null
}
