package me.palmdevs.isocord.chat.media

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.unit.dp
import me.palmdevs.isocord.chat.chatPress
import me.palmdevs.isocord.chat.list.LocalChatActions
import me.palmdevs.isocord.chat.list.LocalChatTheme
import me.palmdevs.isocord.core.LinkKind
import me.palmdevs.isocord.core.Links
import me.palmdevs.isocord.upload.UploadProgress

/** attachment_upload_overlay_view.xml: the circle, its ring and the cross in it. */
private val CIRCLE_SIZE = 24.dp
private val RING_SIZE = 22.dp
private val RING_STROKE = 2.dp
private val CROSS_SIZE = 8.dp
private const val CIRCLE_ALPHA = 0.6f
private const val FULL_TURN = 360f

/** The room around the circle that takes its taps. */
private val TOUCH_SIZE = 48.dp

/** [UploadButton]'s ring, 2 dp inside its edge, and its cross. */
private val BUTTON_RING_INSET = 2.dp
private val BUTTON_CROSS_SIZE = 12.dp

/**
 * AttachmentUploadOverlayView: the upload's progress around a cross, over a tile or at the end of a file. A tap takes
 * the file off the message. The reference's checkmark at the end isn't drawn: the message is sent by then.
 */
@Composable
internal fun UploadOverlay(messageId: String, uploadId: String, modifier: Modifier = Modifier) {
  val actions = LocalChatActions.current
  val progress by animateFloatAsState(UploadProgress.of(uploadId), label = "upload")
  Box(
    contentAlignment = Alignment.Center,
    modifier = modifier
      .size(TOUCH_SIZE)
      .clip(CircleShape)
      .chatPress(onClick = { actions.onLinkPress(cancelLink(messageId, uploadId)) }),
  ) {
    Canvas(Modifier.size(CIRCLE_SIZE)) {
      drawCircle(Color.Black, alpha = CIRCLE_ALPHA)
      drawUpload(progress, RING_SIZE.toPx(), CROSS_SIZE.toPx())
    }
  }
}

/** A voice message's play button while it uploads: the same circle, the progress around a cross. A tap cancels. */
@Composable
internal fun UploadButton(messageId: String, uploadId: String) {
  val actions = LocalChatActions.current
  val progress by animateFloatAsState(UploadProgress.of(uploadId), label = "upload")
  Canvas(
    Modifier
      .size(AUDIO_BUTTON_SIZE)
      .clip(CircleShape)
      .background(LocalChatTheme.current.botTagBackground)
      .chatPress(onClick = { actions.onLinkPress(cancelLink(messageId, uploadId)) }),
  ) {
    drawUpload(progress, size.width - 2 * BUTTON_RING_INSET.toPx(), BUTTON_CROSS_SIZE.toPx())
  }
}

private fun cancelLink(messageId: String, uploadId: String) =
  "${Links.SCHEME}${LinkKind.CANCEL_UPLOAD}/$messageId/$uploadId"

/** Draws the progress as a white arc from the top, [ringSize] across, around a white cross. */
private fun DrawScope.drawUpload(progress: Float, ringSize: Float, crossSize: Float) {
  val stroke = RING_STROKE.toPx()
  val ring = ringSize - stroke
  val inset = (size.width - ring) / 2
  drawArc(
    Color.White,
    startAngle = -FULL_TURN / 4,
    sweepAngle = FULL_TURN * progress,
    useCenter = false,
    topLeft = Offset(inset, inset),
    size = Size(ring, ring),
    style = Stroke(stroke),
  )
  val arm = crossSize / 2
  drawLine(Color.White, center + Offset(-arm, -arm), center + Offset(arm, arm), stroke, StrokeCap.Round)
  drawLine(Color.White, center + Offset(-arm, arm), center + Offset(arm, -arm), stroke, StrokeCap.Round)
}
