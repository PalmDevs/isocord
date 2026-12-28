package me.palmdevs.isocord.notifications.push

import me.palmdevs.isocord.notifications.notify.pushAllowed
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class PushAllowedTest {
  private val a = "1"
  private val b = "2"
  private val c = "3"

  @Test
  fun servesASingleAccountUnlessTurnedOff() {
    assertTrue(pushAllowed(wanted = true, listOf(a), emptySet()))
    assertFalse(pushAllowed(wanted = false, listOf(a), emptySet()))
  }

  @Test
  fun needsConsentForSeveralAccounts() {
    assertFalse(pushAllowed(wanted = true, listOf(a, b), emptySet()))
    assertTrue(pushAllowed(wanted = true, listOf(a, b), setOf(a, b)))
  }

  @Test
  fun needsConsentAgainForAnotherAccount() = assertFalse(pushAllowed(wanted = true, listOf(a, b, c), setOf(a, b)))

  @Test
  fun doesNotTakeASingleAccountForConsent() = assertFalse(pushAllowed(wanted = true, listOf(a, b), setOf(a)))
}
