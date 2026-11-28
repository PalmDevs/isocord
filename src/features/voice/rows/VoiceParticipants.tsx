import { useEffect } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { useSession, useSessionStore } from '../../../core/react'
import { Avatar } from '../../../design/components/avatars/Avatar'
import { RipplePressable } from '../../../design/components/buttons/RipplePressable'
import { Text } from '../../../design/components/Text'
import { Icon } from '../../../design/icons/Icon'
import { t } from '../../../i18n'
import { guildsStore } from '../../../stores/guilds'
import { membersStore, requestMembers } from '../../../stores/members'
import { displayName, usersStore } from '../../../stores/users'
import {
    channelVoiceStates,
    voiceStatesStore,
} from '../../../stores/voiceStates'
import { authorStyle } from '../../chat/author'
import { openProfileSheet } from '../../userProfile/openProfileSheet'
import { localVolumesStore } from '../localVolumes'
import { rtcStore } from '../rtc'
import { watchStream } from '../streamActions'
import { LiveTag } from './LiveTag'
import { VoiceStateIcons } from './VoiceStateIcons'
import { VoiceUserName } from './VoiceUserName'
import type { VoiceState } from '../../../stores/voiceStates'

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
 * VoiceUserItem: avatar, name and server tag, then mute, deafen, video and LIVE. Tapping opens the user's profile
 * (our addition; the reference leaves taps on the channel). A streaming user in our channel can be watched.
 */
function VoiceParticipant({ voice }: { voice: VoiceState }) {
    const session = useSession()
    const user = useSessionStore(usersStore, state => state.users[voice.userId])
    const member = useSessionStore(membersStore, state =>
        voice.guildId
            ? state.members[voice.guildId]?.[voice.userId]
            : undefined,
    )
    const guild = useSessionStore(guildsStore, state =>
        voice.guildId ? state.guilds[voice.guildId] : undefined,
    )
    const localMute = useSessionStore(
        localVolumesStore,
        state => state.default[voice.userId]?.muted === true,
    )
    const speaking = useSessionStore(rtcStore, state =>
        state.speaking.includes(voice.userId),
    )
    const watchable = useSessionStore(
        rtcStore,
        state =>
            voice.selfStream &&
            voice.userId !== session.userId &&
            state.channelId === voice.channelId,
    )
    const name = displayName(user, member?.nick)
    return (
        <RipplePressable
            accessibilityRole="button"
            accessibilityLabel={name}
            onPress={() =>
                openProfileSheet(
                    session,
                    voice.userId,
                    voice.guildId ?? undefined,
                )
            }
            style={styles.participant}
        >
            <View>
                <Avatar
                    user={user ?? { id: voice.userId, avatar: null }}
                    size={AVATAR_SIZE}
                />
                {speaking && <View style={styles.speaking} />}
            </View>
            <VoiceUserName
                user={user}
                name={name}
                color={authorStyle(guild, member).color}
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
                    <Text variant="text-xs/semibold" color="TEXT_LINK">
                        {t('voice.watchStream')}
                    </Text>
                </RipplePressable>
            )}
        </RipplePressable>
    )
}

/** VoiceUsers: who is in a voice channel, under its row in the channel list. */
export function VoiceParticipants({
    guildId,
    channelId,
}: {
    guildId: string
    channelId: string
}) {
    const session = useSession()
    const states = useSessionStore(voiceStatesStore, state =>
        channelVoiceStates(state, channelId),
    )
    const userIds = states.map(state => state.userId).join()
    // Voice states carry no names, so members the client has not loaded are asked for.
    useEffect(() => {
        if (userIds) requestMembers(session, guildId, userIds.split(','))
    }, [session, guildId, userIds])
    if (states.length === 0) return null
    return (
        <View style={styles.list}>
            {states.map(voice => (
                <VoiceParticipant key={voice.userId} voice={voice} />
            ))}
        </View>
    )
}

const styles = StyleSheet.create(theme => ({
    // VoiceChannel voiceStates (VOICE_USERS_MARGIN_TOP and _BOTTOM); left/right padding lives on each row's ripple.
    list: {
        marginLeft: PARTICIPANTS_MARGIN + theme.space.PX_4,
        marginTop: -theme.space.PX_4,
        marginBottom: PARTICIPANTS_MARGIN_BOTTOM,
        marginRight: theme.space.PX_8,
    },
    participant: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: PARTICIPANT_PADDING,
        paddingLeft: theme.space.PX_4,
        paddingRight: theme.space.PX_8,
        borderRadius: theme.modules.mobile.CHANNEL_ITEM_RADIUS,
    },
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
