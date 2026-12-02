import { View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'
import CutoutView from '../../../native/CutoutViewNativeComponent'
import { Icon } from '../../icons/Icon'
import { rawColors } from '../../tokens/generated/rawColors'
import { Avatar } from './Avatar'
import type { Status } from '../../../core/discord/status'
import type { AvatarUser } from './avatarUrl'

const STATUS_COLORS = {
    online: rawColors.GREEN_360,
    idle: rawColors.YELLOW_300,
    dnd: rawColors.RED_400,
    offline: rawColors.PRIMARY_400,
    streaming: rawColors.PLATFORM_TWITCH,
}

/** design/void/Avatar getStatusSize, by the pixel sizes of CutoutableAvatarImage.AVATAR_SIZE_MAP. Avatars below 18 have no status. */
const STATUS_SIZE_BY_AVATAR: Record<number, number> = {
    18: 8,
    20: 8,
    24: 8,
    30: 8,
    32: 10,
    22: 12,
    40: 12,
    50: 12,
    48: 16,
    60: 16,
    64: 16,
    72: 16,
    80: 16,
    128: 16,
}

function statusSizeForAvatar(avatar: number): number {
    const exact = STATUS_SIZE_BY_AVATAR[avatar]
    if (exact !== undefined) return exact
    if (avatar < 18) return 0
    if (avatar <= 30) return 8
    if (avatar <= 32) return 10
    if (avatar <= 40) return 12
    return 16
}

export interface StatusAvatarProps {
    user: AvatarUser
    /** Overrides the user's own avatar, such as a server avatar. */
    url?: string
    size?: number
    status?: Status
    /** Online on mobile only (Presence.mobile). */
    mobile?: boolean
    /** Streaming (Presence.streaming). */
    streaming?: boolean
    /** Kept for callers; CutoutView clips the avatar and status holes natively. */
    cutoutBackground?: string
    /** Shows a pencil badge, cut out of the top left of the avatar. */
    editable?: boolean
}

/** The pencil badge and the gap round it. */
const BADGE_SIZE = 24
const BADGE_GAP = 3
/** The badge sits on the avatar's edge at 45 degrees, top left. */
const BADGE_INSET = 1 - Math.SQRT1_2

/** Returns the badge's centre, from the avatar's top left. */
const badgeCentre = (size: number) => (size / 2) * BADGE_INSET

/** Avatar with the status icon in its bottom-right corner, cut out of the avatar like the reference. */
export function StatusAvatar({
    user,
    url,
    size = 40,
    status,
    mobile = false,
    streaming = false,
    editable = false,
}: StatusAvatarProps) {
    const { theme } = useUnistyles()
    const statusSize = statusSizeForAvatar(size)
    const phone = mobile && !streaming
    const kind = status
        ? streaming
            ? 'streaming'
            : phone
              ? 'online'
              : status === 'invisible'
                ? 'offline'
                : status
        : undefined
    const centre = badgeCentre(size)
    return (
        <View style={styles.container(size)}>
            <CutoutView
                style={styles.container(size)}
                badgeX={centre}
                badgeY={centre}
                badgeRadius={editable ? BADGE_SIZE / 2 + BADGE_GAP : 0}
                status={kind}
                statusSize={kind ? statusSize : 0}
                mobile={phone}
                statusColor={kind ? STATUS_COLORS[kind] : undefined}
                playColor={theme.colors.WHITE}
            >
                <Avatar user={user} size={size} url={url} />
            </CutoutView>
            {editable && (
                <View pointerEvents="none" style={styles.badge(centre)}>
                    <Icon
                        name="PencilIcon"
                        size="xxs"
                        color="INTERACTIVE_TEXT_ACTIVE"
                    />
                </View>
            )}
        </View>
    )
}

const styles = StyleSheet.create(theme => ({
    container: (size: number) => ({ width: size, height: size }),
    badge: (centre: number) => ({
        position: 'absolute',
        left: centre - BADGE_SIZE / 2,
        top: centre - BADGE_SIZE / 2,
        width: BADGE_SIZE,
        height: BADGE_SIZE,
        borderRadius: theme.radii.round,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.colors.BACKGROUND_SURFACE_HIGHEST,
    }),
}))
