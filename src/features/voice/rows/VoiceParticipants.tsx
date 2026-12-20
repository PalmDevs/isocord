import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { useSession, useSessionStore } from '../../../core/react'
import { Avatar } from '../../../design/components/avatars/Avatar'
import { RipplePressable } from '../../../design/components/buttons/RipplePressable'
import { Text } from '../../../design/components/Text'
import { Icon } from '../../../design/icons/Icon'
import { t } from '../../../i18n'
import { guildsStore } from '../../../stores/guilds'
import { membersStore } from '../../../stores/members'
import { usersStore } from '../../../stores/users'
import { guildVoiceState, voiceStatesStore } from '../../../stores/voiceStates'
import { authorStyle } from '../../chat/author'
import { useNameOf } from '../../names/names'
import { openProfileSheet } from '../../userProfile/openProfileSheet'
import { localVolumesStore } from '../localVolumes'
import { rtcStore } from '../rtc'
import { watchStream } from '../streamActions'
import { LiveTag } from './LiveTag'
import { VoiceStateIcons } from './VoiceStateIcons'
import { VoiceUserName } from './VoiceUserName'

/** VoiceChannel's `voiceStates` margin, before the row's own margin. */
const PARTICIPANTS_MARGIN = 36
/** VOICE_USERS_MARGIN_BOTTOM. */
const PARTICIPANTS_MARGIN_BOTTOM = 2
/** VoiceUserItem voiceState: paddingVertical. */
const PARTICIPANT_PADDING = 5
/** AvatarSizes.XSMALL_20. */
const AVATAR_SIZE = 20
/** The speaking ring's width, drawn outside the avatar so the row keeps its height. */
const SPEAKING_RING = 2
/** VoiceUserItem voiceStateIcon: makeSizeStyle(14). */
const STATE_ICON_SIZE = 14

/**
 * VoiceUserItem: avatar, name and server tag, then mute, deafen, video and LIVE, as a channel list row under its
 * voice channel (VoiceChannel's voiceStates margins on the first and last). Tapping opens the user's profile
 * (our addition; the reference leaves taps on the channel). A streaming user in our channel can be watched.
 */
export function VoiceParticipant({
    guildId,
    userId,
    first,
    last,
}: {
    guildId: string
    userId: string
    first: boolean
    last: boolean
}) {
    const session = useSession()
    const voice = useSessionStore(voiceStatesStore, state =>
        guildVoiceState(state, guildId, userId),
    )
    const user = useSessionStore(usersStore, state => state.users[userId])
    const member = useSessionStore(
        membersStore,
        state => state.members[guildId]?.[userId],
    )
    const guild = useSessionStore(guildsStore, state => state.guilds[guildId])
    const nameOf = useNameOf(guildId)
    const localMute = useSessionStore(
        localVolumesStore,
        state => state.default[userId]?.muted === true,
    )
    const speaking = useSessionStore(rtcStore, state =>
        state.speaking.includes(userId),
    )
    const watchable = useSessionStore(
        rtcStore,
        state =>
            voice?.selfStream === true &&
            userId !== session.userId &&
            state.channelId === voice.channelId,
    )
    // The row outlives the voice state by a render when the user leaves.
    if (!voice) return null
    const name = nameOf(user, member?.nick)
    const { color, colors } = authorStyle(guild, member)
    return (
        <RipplePressable
            accessibilityRole="button"
            accessibilityLabel={name}
            onPress={() => openProfileSheet(session, userId, guildId)}
            style={[
                styles.participant,
                first && styles.first,
                last && styles.last,
            ]}
        >
            <View>
                <Avatar
                    user={user ?? { id: userId, avatar: null }}
                    size={AVATAR_SIZE}
                />
                {speaking && <View style={styles.speaking} />}
            </View>
            <VoiceUserName
                // Remounted when the row is recycled for another user, so the tag is measured again.
                key={userId}
                user={user}
                name={name}
                color={color}
                colors={colors}
            />
            <VoiceStateIcons
                voice={voice}
                color="REDESIGN_CHANNEL_NAME_MUTED_TEXT"
                localMute={localMute}
                style={styles.stateIcon}
            />
            {voice.selfVideo && (
                <Icon
                    name="VideoIcon"
                    size="xs"
                    color="REDESIGN_CHANNEL_NAME_MUTED_TEXT"
                    style={styles.stateIcon}
                />
            )}
            {voice.selfStream && (
                <View style={styles.trailing}>
                    <LiveTag />
                </View>
            )}
            {watchable && (
                <RipplePressable
                    accessibilityRole="button"
                    onPress={() => watchStream(session, voice.userId)}
                    style={[styles.trailing, styles.watch]}
                >
                    <Text variant="body-xs/semibold" color="TEXT_LINK">
                        {t('voice.watchStream')}
                    </Text>
                </RipplePressable>
            )}
        </RipplePressable>
    )
}

const styles = StyleSheet.create(theme => ({
    // VoiceChannel voiceStates; left/right padding lives on the ripple.
    participant: {
        marginLeft: PARTICIPANTS_MARGIN + theme.space.PX_4,
        marginRight: theme.space.PX_8,
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: PARTICIPANT_PADDING,
        paddingLeft: theme.space.PX_4,
        paddingRight: theme.space.PX_8,
        borderRadius: theme.modules.mobile.CHANNEL_ITEM_RADIUS,
    },
    // VOICE_USERS_MARGIN_TOP and VOICE_USERS_MARGIN_BOTTOM.
    first: { marginTop: -theme.space.PX_4 },
    last: { marginBottom: PARTICIPANTS_MARGIN_BOTTOM },
    speaking: {
        position: 'absolute',
        top: -SPEAKING_RING,
        left: -SPEAKING_RING,
        right: -SPEAKING_RING,
        bottom: -SPEAKING_RING,
        borderRadius: theme.radii.round,
        borderWidth: SPEAKING_RING,
        borderColor: theme.colors.STATUS_SPEAKING,
    },
    // VoiceUserItem voiceStateIcon and legacyVoiceStateIcon.
    stateIcon: {
        width: STATE_ICON_SIZE,
        height: STATE_ICON_SIZE,
        marginLeft: theme.space.PX_6,
    },
    trailing: { marginLeft: theme.space.PX_6 },
    watch: {
        paddingHorizontal: theme.space.PX_8,
        paddingVertical: theme.space.PX_4,
        borderRadius: theme.radii.sm,
    },
}))
