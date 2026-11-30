package me.palmdevs.isocord.chat.rows

import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.snap
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil3.compose.AsyncImage
import kotlinx.serialization.Serializable
import me.palmdevs.isocord.R
import me.palmdevs.isocord.chat.chatPress
import me.palmdevs.isocord.chat.list.LocalChatActions
import me.palmdevs.isocord.chat.list.LocalChatFonts
import me.palmdevs.isocord.chat.list.LocalChatTheme
import me.palmdevs.isocord.chat.media.cachedPainter

@Immutable
@Serializable
data class PollAnswer(
  val text: String = "",
  val emoji: String? = null,
  val emojiUrl: String? = null,
  /** "3 votes". */
  val votes: String = "",
  val percent: Int = 0,
  /** PollStyles' style set (`PollAnswerStyle` in rows.ts). */
  val style: String = NORMAL_VOTE,
  /** Picks the answer, or lists its voters. Null: not tappable. */
  val url: String? = null,
)

/** A poll's action (PollAction): `button`, `secondaryButton`, `textButton` or `text`. No url: disabled or plain. */
@Immutable
@Serializable
data class PollAction(val label: String = "", val presentation: String = TEXT, val url: String? = null)

@Immutable
@Serializable
data class Poll(
  val question: String = "",
  val hint: String? = null,
  val answers: List<PollAnswer> = emptyList(),
  /** PollChatAnswerInteractionType: `list`, `radio` or `checkbox`; checkboxes get squarer markers. */
  val interaction: String = "list",
  /** canShowVoteCounts: bars, percentages and counts are drawn. */
  val showResults: Boolean = false,
  val primary: PollAction? = null,
  val secondary: PollAction? = null,
  val tertiary: PollAction? = null,
)

private const val NORMAL_VOTE = "normalVote"
private const val TEXT = "text"
private const val CHECKBOX = "checkbox"

/** PollRadioStyle: how an answer's marker is drawn. */
private enum class Marker { NONE, HOLLOW, FILLED, CHECKMARK }

/** One of PollStyles' style sets: the border (none when null), the result bar and the marker. */
private data class AnswerLook(val border: Color?, val bar: Color, val marker: Marker, val markerBackground: Color, val markerForeground: Color)

/** PollStyles.pollStyleSets, by style name. */
private fun answerLook(style: String, theme: ChatTheme): AnswerLook = when (style) {
  "selected" -> AnswerLook(theme.pollBorderSelected, theme.pollBar, Marker.FILLED, theme.pollRadioSelected, theme.pollRadioMark)
  "voted" -> AnswerLook(theme.pollBorderSelected, theme.pollBarVoted, Marker.CHECKMARK, theme.pollRadioSelected, theme.pollRadioMark)
  "notVoted" -> AnswerLook(null, theme.pollBarNotVoted, Marker.NONE, theme.pollRadio, theme.pollRadioMark)
  "victorNotSelected" -> AnswerLook(theme.pollBorderVictor, theme.pollBarVictor, Marker.NONE, theme.pollRadio, theme.pollRadioMark)
  "victorSelected" -> AnswerLook(theme.pollBorderVictor, theme.pollBarVictor, Marker.CHECKMARK, theme.pollBorderVictor, theme.pollRadioMark)
  "loserSelected" -> AnswerLook(null, theme.pollBarNotVoted, Marker.CHECKMARK, theme.pollRadio, theme.pollRadioLoserMark)
  else -> AnswerLook(null, theme.pollBar, Marker.HOLLOW, theme.pollRadio, theme.pollRadioMark)
}

private val CARD_SHAPE = RoundedCornerShape(16.dp)
private val CARD_PADDING = 16.dp
/** BORDER_RADIUS and the button corners with the visual refresh. */
private val ANSWER_SHAPE = RoundedCornerShape(8.dp)
private val ANSWER_GAP = 8.dp
private val ANSWER_MIN_HEIGHT = 56.dp
private val EMOJI_SIZE = 24.dp
/** PollCheckboxView: a 24dp marker, round (12dp corners) or with 8dp corners for checkboxes. */
private val MARKER_SIZE = 24.dp
/** VOTED_TRANSITION_DURATION_MS: a bar growing from nothing. */
private const val BAR_MS = 1200
private const val PERCENT = 100f

/**
 * A poll card (BasePollWithRecyclerView, poll_recycler_view.xml): question and prompt, the answers, the primary
 * button over the whole width, and the votes line with Show results.
 */
@Composable
fun PollView(poll: Poll) {
  val theme = LocalChatTheme.current
  val fonts = LocalChatFonts.current
  Column(
    Modifier
      .padding(top = 4.dp)
      .fillMaxWidth()
      .background(theme.pollBackground, CARD_SHAPE)
      .border(1.dp, theme.codeBorder, CARD_SHAPE)
      .padding(CARD_PADDING),
  ) {
    BasicText(
      poll.question,
      style = TextStyle(color = theme.headingPrimary, fontFamily = fonts.sans, fontWeight = FontWeight.SemiBold, fontSize = 16.sp, lineHeight = 20.sp),
    )
    poll.hint?.let {
      BasicText(
        it,
        style = TextStyle(color = theme.pollText, fontFamily = fonts.sans, fontSize = 14.sp, lineHeight = 18.sp),
        modifier = Modifier.padding(top = 8.dp),
      )
    }
    Column(Modifier.padding(top = 8.dp), verticalArrangement = Arrangement.spacedBy(ANSWER_GAP)) {
      poll.answers.forEach { PollAnswerView(it, poll) }
    }
    poll.primary?.let { PollActionView(it, Modifier.padding(top = 16.dp).fillMaxWidth()) }
    PollFooter(poll)
  }
}

/**
 * ImageAndTextAnswerHolder (poll_text_and_image_answer_view.xml): emoji, then the label over the percentage and the
 * votes once results show, then the marker.
 */
@Composable
private fun PollAnswerView(answer: PollAnswer, poll: Poll) {
  val theme = LocalChatTheme.current
  val actions = LocalChatActions.current
  val look = answerLook(answer.style, theme)
  val url = answer.url
  Row(
    Modifier
      .fillMaxWidth()
      .heightIn(min = ANSWER_MIN_HEIGHT)
      .clip(ANSWER_SHAPE)
      .background(theme.pollAnswerBackground)
      .resultBar(poll.showResults, answer.percent, look.bar)
      .then(if (look.border != null) Modifier.border(1.dp, look.border, ANSWER_SHAPE) else Modifier)
      .then(if (url != null) Modifier.chatPress(onClick = { actions.onLinkPress(url) }) else Modifier)
      .padding(horizontal = 16.dp, vertical = 10.dp),
    verticalAlignment = Alignment.CenterVertically,
    horizontalArrangement = Arrangement.spacedBy(8.dp),
  ) {
    if (answer.emojiUrl != null) {
      AsyncImage(model = answer.emojiUrl, contentDescription = answer.emoji, modifier = Modifier.size(EMOJI_SIZE))
    } else if (answer.emoji != null) {
      BasicText(answer.emoji, style = TextStyle(fontSize = 20.sp, lineHeight = 24.sp))
    }
    Column(Modifier.weight(1f)) {
      AnswerText(answer, poll.showResults)
    }
    AnswerMarker(look, if (poll.interaction == CHECKBOX) 8.dp else MARKER_SIZE / 2)
  }
}

/** The label, over "50%  3 votes" once results show. */
@Composable
private fun AnswerText(answer: PollAnswer, showResults: Boolean) {
  val text = TextStyle(color = LocalChatTheme.current.textDefault, fontFamily = LocalChatFonts.current.sans)
  BasicText(answer.text, style = text.copy(fontWeight = FontWeight.SemiBold, fontSize = 14.sp, lineHeight = 18.sp))
  if (!showResults) return
  val result = text.copy(fontSize = 12.sp, lineHeight = 16.sp)
  Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
    BasicText("${answer.percent}%", style = result.copy(fontWeight = FontWeight.Bold))
    BasicText(answer.votes, style = result.copy(fontWeight = FontWeight.Medium))
  }
}

/**
 * The percentage bar from the left edge, behind the answer. Grows as results come up or votes come in. The reference
 * only animates it for the user's own vote.
 */
@Composable
private fun Modifier.resultBar(shown: Boolean, percent: Int, color: Color): Modifier {
  val share by animateFloatAsState(
    targetValue = if (shown) percent / PERCENT else 0f,
    animationSpec = if (shown) tween(BAR_MS, easing = FastOutSlowInEasing) else snap(),
    label = "pollBar",
  )
  return drawBehind { drawRect(color, size = Size(size.width * share, size.height)) }
}

/** PollCheckboxView.configure. NONE keeps the space empty (INVISIBLE). */
@Composable
private fun AnswerMarker(look: AnswerLook, corner: Dp) {
  val shape = RoundedCornerShape(corner)
  val base = Modifier.size(MARKER_SIZE)
  when (look.marker) {
    Marker.NONE -> Spacer(base)
    // A 2dp ring.
    Marker.HOLLOW -> Box(base.border(2.dp, look.markerBackground, shape))
    // The mark colour inside a 6dp ring; a checkbox draws the checkmark instead.
    Marker.FILLED -> if (corner == MARKER_SIZE / 2) {
      Box(base.background(look.markerForeground, shape).border(6.dp, look.markerBackground, shape))
    } else {
      Checkmark(look, shape, base)
    }
    Marker.CHECKMARK -> Checkmark(look, shape, base)
  }
}

/** The checkmark icon tinted with the mark colour on the marker's fill. */
@Composable
private fun Checkmark(look: AnswerLook, shape: RoundedCornerShape, modifier: Modifier) {
  Box(modifier.background(look.markerBackground, shape), contentAlignment = Alignment.Center) {
    Image(
      painter = cachedPainter(R.drawable.ic_checkmark),
      contentDescription = null,
      colorFilter = ColorFilter.tint(look.markerForeground),
      modifier = Modifier.size(16.dp),
    )
  }
}

/** The votes line at the start, Show results at the end. */
@Composable
private fun PollFooter(poll: Poll) {
  Row(
    verticalAlignment = Alignment.CenterVertically,
    horizontalArrangement = Arrangement.spacedBy(8.dp),
    modifier = Modifier.padding(top = 16.dp).fillMaxWidth(),
  ) {
    Box(Modifier.weight(1f)) { poll.secondary?.let { PollActionView(it) } }
    poll.tertiary?.let { PollActionView(it) }
  }
}

/**
 * PollActionButton: plain text (text-subtle, medium), a text button (text-brand, semibold), or a filled button
 * (8dp corners) in the primary or secondary control colours. A button without a link is drawn disabled.
 */
@Composable
private fun PollActionView(action: PollAction, modifier: Modifier = Modifier) {
  val theme = LocalChatTheme.current
  val fonts = LocalChatFonts.current
  val actions = LocalChatActions.current
  val url = action.url
  val press = if (url != null) Modifier.chatPress(onClick = { actions.onLinkPress(url) }) else Modifier
  val text = TextStyle(fontFamily = fonts.sans, fontSize = 14.sp, lineHeight = 18.sp)
  when (action.presentation) {
    "button", "secondaryButton" -> {
      val primary = action.presentation == "button"
      BasicText(
        action.label,
        maxLines = 1,
        style = text.copy(
          color = if (primary) theme.controlPrimaryText else theme.controlSecondaryText,
          fontWeight = FontWeight.Medium,
          textAlign = TextAlign.Center,
        ),
        modifier = modifier
          .alpha(if (url == null) 0.5f else 1f)
          .clip(ANSWER_SHAPE)
          .background(if (primary) theme.controlPrimary else theme.controlSecondary)
          .then(press)
          .padding(horizontal = 12.dp, vertical = 8.dp),
      )
    }
    "textButton" -> BasicText(
      action.label,
      maxLines = 1,
      style = text.copy(color = theme.pollTextButton, fontWeight = FontWeight.SemiBold),
      modifier = modifier.clip(RoundedCornerShape(4.dp)).then(press),
    )
    else -> BasicText(
      action.label,
      style = text.copy(color = theme.pollText, fontWeight = FontWeight.Medium),
      modifier = modifier.clip(RoundedCornerShape(4.dp)).then(press),
    )
  }
}
