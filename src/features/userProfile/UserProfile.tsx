import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { useSession, useSessionStore } from '../../core/react'
import { BotTag } from '../../design/components/BotTag'
import { Skeleton, SkeletonPulse } from '../../design/components/Skeleton'
import { useCloseSheet } from '../../design/components/sheets/sheetContext'
import { Text } from '../../design/components/Text'
import { t } from '../../i18n'
import { membersStore } from '../../stores/members'
import { fetchUserProfile } from '../../stores/userProfiles'
import { isNonUserBot } from '../../stores/users'
import { IncomingRequestNotice } from './IncomingRequestNotice'
import { PrivateNotice } from './PrivateNotice'
import { ProfileActions } from './ProfileActions'
import { ProfileActivity } from './ProfileActivity'
import { ProfileBadges } from './ProfileBadges'
import { ProfileBio } from './ProfileBio'
import { ProfileConnections } from './ProfileConnections'
import { ProfileEditButtons } from './ProfileEditButtons'
import { ProfileGuildTag } from './ProfileGuildTag'
import { ProfileHeader } from './ProfileHeader'
import { ProfileMemberSince } from './ProfileMemberSince'
import { ProfileModeration } from './ProfileModeration'
import { ProfileMutuals } from './ProfileMutuals'
import { ProfileNote } from './ProfileNote'
import { ProfileRoles } from './ProfileRoles'
import { ProfileSection } from './ProfileSection'
import { ProfileVoiceSettings } from './ProfileVoiceSettings'
import { ProfileThemeScope } from './profileTheme'
import { RemediatedNotice } from './safety/RemediatedNotice'
import { useProfileView } from './useProfileView'
import type { ReactNode } from 'react'
import type { ProfileView } from './useProfileView'

const LOADING_BIO_LINES = 2

export interface UserProfileProps {
    userId: string
    /** The server whose profile is shown, undefined for the main profile. */
    guildId: string | undefined
    /** The server the profile is fetched in, `guildId` when left out. A server's fetch fills the main profile too. */
    fetchGuildId?: string
    /** The plain background behind the profile, for the avatar's cutout. */
    background: string
    /** The button at the banner's top right, such as the more menu. None when left out. */
    action?: ReactNode
    /** Shown under the name, username and mutuals, below the edit buttons of your own profile. */
    afterIdentity?: ReactNode
    /** Replaces opening the avatar in the media viewer, such as the online status picker in the You tab. */
    onPressAvatar?: () => void
    /** Whether overlays inherit this profile's theme. */
    active?: boolean
    /** Changes the view before it draws, such as a preview of unsaved edits. Hides the edit buttons. */
    transform?: (view: ProfileView) => ProfileView
}

/**
 * UserProfileContent: the header and the main tab, in the theme the profile's colours pick. The owner draws the
 * gradient behind it. What the client already knows shows at once, the fetch fills in the rest.
 */
export function UserProfile({
    userId,
    guildId,
    fetchGuildId = guildId,
    background,
    action,
    onPressAvatar,
    afterIdentity,
    active = false,
    transform,
}: UserProfileProps) {
    const session = useSession()
    const fetched = useProfileView(userId, guildId)
    const view = fetched && transform ? transform(fetched) : fetched
    const [failed, setFailed] = useState(false)
    const hasProfile = view ? !isNonUserBot(view.user) : true
    useEffect(() => {
        setFailed(false)
        if (!hasProfile) return
        fetchUserProfile(session, userId, fetchGuildId).catch(() =>
            setFailed(true),
        )
    }, [session, userId, fetchGuildId, hasProfile])
    if (!view) return null
    return (
        <ProfileThemeScope colors={view.themeColors} active={active}>
            <ProfileHeader
                view={view}
                background={background}
                action={action}
                onPressAvatar={onPressAvatar}
            />
            <ProfileContent
                view={view}
                loading={hasProfile && !view.profile && !failed}
                afterIdentity={afterIdentity}
                preview={!!transform}
            />
        </ProfileThemeScope>
    )
}

function ProfileContent({
    view,
    loading,
    afterIdentity,
    preview,
}: {
    view: ProfileView
    loading: boolean
    afterIdentity: ReactNode
    preview: boolean
}) {
    const session = useSession()
    const closeSheet = useCloseSheet()
    const { user, profile, guildId } = view
    const editable = user.id === session.userId && !preview
    const roleIds = useSessionStore(membersStore, state =>
        guildId ? state.members[guildId]?.[user.id]?.roles : undefined,
    )
    return (
        <View style={styles.content}>
            <View style={styles.identity}>
                <ProfileIdentity view={view} />
                {/* Nothing is mutual with yourself. */}
                {user.id !== session.userId && (
                    <ProfileMutuals userId={user.id} guildId={guildId} />
                )}
            </View>
            {(editable || afterIdentity) && (
                <View style={styles.buttons}>
                    {editable && <ProfileEditButtons guildId={guildId} />}
                    {afterIdentity}
                </View>
            )}
            {/* UserProfileContent: the request comes before the remediation notice. */}
            {user.id !== session.userId && (
                <IncomingRequestNotice user={user} />
            )}
            <RemediatedNotice userId={user.id} />
            {profile?.private ? <PrivateNotice username={view.name} /> : null}
            <ProfileActions user={user} />
            {/* UserProfileActivity: the voice card comes before the activities. */}
            <ProfileVoiceSettings userId={user.id} />
            <ProfileActivity userId={user.id} />
            {loading && <BioSkeleton />}
            {view.bio ? (
                <ProfileSection title={t('userProfile.bio')}>
                    <ProfileBio
                        bio={view.bio}
                        guildId={guildId}
                        onLink={closeSheet}
                    />
                </ProfileSection>
            ) : null}
            <ProfileMemberSince
                userId={user.id}
                guildId={guildId}
                joinedAt={profile?.guild_member?.joined_at}
            />
            {guildId && (
                <ProfileRoles
                    guildId={guildId}
                    roleIds={profile?.guild_member?.roles ?? roleIds ?? []}
                />
            )}
            {/* A webhook or the system user is not a member to moderate. */}
            {guildId && !isNonUserBot(user) && (
                <ProfileModeration
                    guildId={guildId}
                    userId={user.id}
                    name={view.name}
                    roles={profile?.guild_member?.roles ?? roleIds ?? []}
                    // The guild profile fetch omits guild_member once they left.
                    isMember={!profile || !!profile.guild_member}
                />
            )}
            <ProfileConnections accounts={profile?.connected_accounts ?? []} />
            {!isNonUserBot(user) && <ProfileNote userId={user.id} />}
        </View>
    )
}

/**
 * UserProfilePrimaryInfo: the display name, then the username, pronouns, tags and badges.
 * Isocord's own: a friend nickname comes first, with the display name after it in brackets.
 */
export function ProfileIdentity({ view }: { view: ProfileView }) {
    const { user, profile, guildId } = view
    return (
        <View>
            <View style={styles.nameLine}>
                <Text
                    variant="heading-xl/semibold"
                    color="MOBILE_TEXT_HEADING_PRIMARY"
                >
                    {view.friendNickname ?? view.name}
                    {view.friendNickname !== undefined && (
                        <Text variant="heading-xl/semibold" color="TEXT_SUBTLE">
                            {` (${view.name})`}
                        </Text>
                    )}
                </Text>
            </View>
            <View style={styles.usernameLine}>
                <Text variant="body-md/medium" color="TEXT_DEFAULT">
                    {view.pronouns
                        ? `${user.username} • ${view.pronouns}`
                        : user.username}
                </Text>
                {user.bot && <BotTag />}
                <ProfileGuildTag user={user} />
                <ProfileBadges
                    badges={[
                        ...(profile?.badges ?? []),
                        ...(guildId ? (profile?.guild_badges ?? []) : []),
                    ]}
                />
            </View>
        </View>
    )
}

function BioSkeleton() {
    return (
        <SkeletonPulse style={styles.skeleton}>
            {Array.from({ length: LOADING_BIO_LINES }, (_, line) => (
                <Skeleton
                    // biome-ignore lint/suspicious/noArrayIndexKey: fixed placeholder lines
                    key={line}
                    width={line === 0 ? '90%' : '60%'}
                    height={16}
                />
            ))}
        </SkeletonPulse>
    )
}

const styles = StyleSheet.create(theme => ({
    content: {
        paddingHorizontal: theme.space.PX_16,
        paddingBottom: theme.space.PX_24,
        // UserProfileSection: 12 above and 8 below each section.
        gap: theme.space.PX_24,
    },
    skeleton: { gap: theme.space.PX_8 },
    buttons: { gap: theme.space.PX_8 },
    identity: { paddingTop: theme.space.PX_48, gap: theme.space.PX_8 },
    // The gap above the name, not between the name and the rest.
    nameLine: { paddingTop: theme.space.PX_4 },
    usernameLine: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: theme.space.PX_8,
    },
}))
