package me.palmdevs.isocord.chat.search

import me.palmdevs.isocord.R

/**
 * The drawable of a channel icon sent by its JS icon name (`fullChannelIcon`, ChannelUtils.getChannelIcon). Icons
 * shared with channel mentions reuse their image.
 */
internal fun channelIconDrawable(name: String): Int? = when (name) {
  "TextIcon" -> R.drawable.mention_text
  "TextLockIcon" -> R.drawable.channel_text_lock
  "TextWarningIcon" -> R.drawable.mention_text_nsfw
  "TextSpoilerIcon" -> R.drawable.mention_text_spoiler
  "BookCheckIcon" -> R.drawable.channel_book_check
  "AnnouncementsIcon" -> R.drawable.mention_announcement
  "AnnouncementsLockIcon" -> R.drawable.channel_announcements_lock
  "AnnouncementsWarningIcon" -> R.drawable.mention_announcement_nsfw
  "AnnouncementsSpoilerIcon" -> R.drawable.mention_announcement_spoiler
  "ForumIcon" -> R.drawable.mention_forum
  "ForumLockIcon" -> R.drawable.channel_forum_lock
  "ForumWarningIcon" -> R.drawable.mention_forum_nsfw
  "ForumSpoilerIcon" -> R.drawable.mention_forum_spoiler
  "ExperimentalLfgIcon" -> R.drawable.channel_lfg
  "ExperimentalLfgLockIcon" -> R.drawable.channel_lfg_lock
  "ImageIcon" -> R.drawable.mention_media
  "ImageLockIcon" -> R.drawable.channel_image_lock
  "ImageWarningIcon" -> R.drawable.mention_media_nsfw
  "VoiceNormalIcon" -> R.drawable.mention_voice
  "VoiceLockIcon" -> R.drawable.mention_voice_locked
  "VoiceWarningIcon" -> R.drawable.mention_voice_nsfw
  "VoiceNormalSpoilerIcon" -> R.drawable.mention_voice_spoiler
  "StageIcon" -> R.drawable.mention_stage
  "StageLockIcon" -> R.drawable.mention_stage_locked
  "LockIcon" -> R.drawable.channel_lock
  "ThreadIcon" -> R.drawable.mention_thread
  "ThreadLockIcon" -> R.drawable.channel_thread_lock
  "ChatIcon" -> R.drawable.mention_message
  "FolderIcon" -> R.drawable.channel_folder
  "HubIcon" -> R.drawable.channel_hub
  else -> null
}
