import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { VerificationCriteria } from '../../../../core/discord/guildVerification'
import {
    HelpdeskArticle,
    helpArticleUrl,
} from '../../../../core/discord/helpdesk'
import { openLink } from '../../../../core/openLink'
import { useSession, useSessionStore } from '../../../../core/react'
import { Button } from '../../../../design/components/buttons/Button'
import { ButtonGroup } from '../../../../design/components/buttons/ButtonGroup'
import { IconButton } from '../../../../design/components/buttons/IconButton'
import { Text } from '../../../../design/components/Text'
import {
    TableRow,
    TableRowIcon,
} from '../../../../design/components/table/TableRow'
import { t } from '../../../../i18n'
import { channelsStore } from '../../../../stores/channels/channels'
import { guildsStore } from '../../../../stores/guilds'
import { unblockUser } from '../../../../stores/relationships'
import { openFollowChannel } from '../../../channelFollowing'
import { hasPendingRules } from '../../../onboarding/steps'
import { joinPreviewedGuild } from '../../links/inviteActions'
import {
    closePanels,
    openChannel,
    openOnboardingSteps,
    openThreadCreation,
} from '../../links/openChannel'
import { toast } from '../toast'
import { CountDown } from './CountDown'
import { useExploreChannel } from './useExploreChannel'
import type { ReactNode } from 'react'
import type { IconName } from '../../../../design/icons/Icon'
import type { Guard } from './guardOf'

/** ChatInputGuard's `simple-action`: a row with an icon, and the action or the countdown after it. */
function ActionGuard({
    icon,
    message,
    subtext,
    deadline,
    action,
}: {
    icon?: IconName
    message: string
    subtext?: ReactNode
    deadline?: number
    action?: { label: string; onPress: () => void }
}) {
    return (
        <View style={styles.row}>
            <TableRow
                start
                end
                icon={icon && <TableRowIcon name={icon} />}
                label={<Text variant="body-sm/semibold">{message}</Text>}
                subLabel={subtext}
                onPress={action?.onPress}
                trailing={
                    action ? (
                        <IconButton
                            icon="ArrowSmallRightIcon"
                            size="sm"
                            accessibilityLabel={action.label}
                            onPress={action.onPress}
                        />
                    ) : deadline !== undefined ? (
                        <CountDown deadline={deadline} />
                    ) : undefined
                }
            />
        </View>
    )
}

interface GuardButton {
    text: string
    onPress: () => void
    loading?: boolean
}

/** ChatInputGuard's `button-action`: a centred message over a button, or two side by side (TwinButtons). */
function ButtonGuard({
    message,
    button,
    onPress,
    loading,
    secondary,
}: {
    message: string
    button: string
    onPress: () => void
    loading?: boolean
    secondary?: GuardButton
}) {
    const primary = (
        <Button
            size="sm"
            grow
            text={button}
            loading={loading}
            onPress={onPress}
        />
    )
    return (
        <View style={styles.card}>
            <Text variant="body-sm/semibold" style={styles.message}>
                {message}
            </Text>
            <ButtonGroup>
                {secondary ? (
                    <View style={styles.twin}>
                        <View style={styles.twinButton}>{primary}</View>
                        <View style={styles.twinButton}>
                            <Button
                                size="sm"
                                grow
                                variant="secondary"
                                text={secondary.text}
                                loading={secondary.loading}
                                onPress={secondary.onPress}
                            />
                        </View>
                    </View>
                ) : (
                    primary
                )}
            </ButtonGroup>
        </View>
    )
}

/** CommunicationDisabledNoticeForGuild's text, whose link opens the help article. */
function TimeoutInfo() {
    const url = helpArticleUrl(HelpdeskArticle.DISABLE_GUILD_COMMUNICATION)
    return (
        <Text variant="body-xs/medium" color="TEXT_SUBTLE">
            {t('composer.guard.timedOutInfo')}{' '}
            <Text
                variant="body-xs/medium"
                color="TEXT_LINK"
                accessibilityRole="link"
                onPress={() => void openLink(url)}
            >
                {t('composer.guard.learnMore')}
            </Text>
        </Text>
    )
}

/** ChatInputGuardReadonly: leads to the channel written in last that the user can send in, or to the channel list. */
function ReadonlyGuard({ channelId }: { channelId: string }) {
    const target = useExploreChannel(channelId)
    return (
        <ActionGuard
            message={
                target
                    ? t('composer.guard.readonly', { channelName: target.name })
                    : t('composer.guard.readonlyList')
            }
            action={{
                label: t('composer.guard.explore'),
                onPress: () =>
                    target ? openChannel(target.id) : closePanels(),
            }}
        />
    )
}

/** ChatInputGuardGuildMemberVerification. A server that reviews applications has no action: there is no form for them. */
function PendingMemberGuard({ channelId }: { channelId: string }) {
    const guildId = useSessionStore(
        channelsStore,
        state => state.channels[channelId]?.guild_id ?? '',
    )
    const completable = useSessionStore(guildsStore, state => {
        const guild = state.guilds[guildId]
        return guild !== undefined && hasPendingRules(guild)
    })
    return (
        <ActionGuard
            icon="ChatXIcon"
            message={t('composer.guard.pendingMember')}
            action={
                completable
                    ? {
                          label: t('composer.guard.complete'),
                          onPress: () => openOnboardingSteps(guildId),
                      }
                    : undefined
            }
        />
    )
}

/** ChatInputGuardLurking: joins the previewed server. An announcement channel offers to follow it first. */
function LurkingGuard({
    channelId,
    announcement,
}: {
    channelId: string
    announcement: boolean
}) {
    const session = useSession()
    const guildId = useSessionStore(
        channelsStore,
        state => state.channels[channelId]?.guild_id ?? '',
    )
    const [joining, setJoining] = useState(false)
    // The gateway's GUILD_CREATE then lifts the guard.
    const join = () => {
        setJoining(true)
        void joinPreviewedGuild(session, guildId).finally(() =>
            setJoining(false),
        )
    }
    return announcement ? (
        <ButtonGuard
            message={t('followChannel.guard')}
            button={t('followChannel.follow')}
            onPress={() => openFollowChannel(channelId)}
            secondary={{
                text: t('composer.guard.join'),
                onPress: join,
                loading: joining,
            }}
        />
    ) : (
        <ButtonGuard
            message={t('composer.guard.lurking')}
            button={t('composer.guard.joinServer')}
            loading={joining}
            onPress={join}
        />
    )
}

function BlockedGuard({ userId }: { userId: string }) {
    const session = useSession()
    return (
        <ButtonGuard
            message={t('composer.guard.blocked')}
            button={t('userProfile.unblock')}
            onPress={() =>
                void unblockUser(session, userId).catch(() =>
                    toast(t('chat.actions.failed')),
                )
            }
        />
    )
}

/**
 * ChatInputGuardWrapper's notices, in the chat input's place. The reference's buttons that verify
 * the phone or email and update the profile are left out: those screens are missing.
 */
export function ChatInputGuard({
    channelId,
    guard,
}: {
    channelId: string
    guard: Guard
}) {
    switch (guard.kind) {
        case 'systemDm':
            return (
                <ActionGuard
                    icon="CircleInformationIcon"
                    message={t('composer.guard.systemDm')}
                    subtext={t('composer.guard.systemDmInfo')}
                />
            )
        case 'blocked':
            return <BlockedGuard userId={guard.userId} />
        case 'lurking':
            return (
                <LurkingGuard
                    channelId={channelId}
                    announcement={guard.announcement}
                />
            )
        case 'timedOut':
            return (
                <ActionGuard
                    icon="ClockWarningIcon"
                    message={t('composer.guard.timedOut')}
                    subtext={<TimeoutInfo />}
                    deadline={guard.deadline}
                />
            )
        case 'quarantined':
            return (
                <ActionGuard
                    icon="ChatXIcon"
                    message={t(
                        guard.tag
                            ? 'composer.guard.quarantinedTag'
                            : 'composer.guard.quarantinedProfile',
                    )}
                />
            )
        case 'newMember':
            return (
                <ActionGuard
                    icon="CalendarIcon"
                    message={t('composer.guard.newMember', {
                        min: VerificationCriteria.MEMBER_AGE,
                    })}
                    deadline={guard.deadline}
                />
            )
        case 'newAccount':
            return (
                <ActionGuard
                    icon="CalendarIcon"
                    message={t('composer.guard.newAccount', {
                        min: VerificationCriteria.ACCOUNT_AGE,
                    })}
                    deadline={guard.deadline}
                />
            )
        case 'threadsOnly':
            return (
                <ButtonGuard
                    message={t('composer.guard.threadsOnly')}
                    button={t('threads.create')}
                    onPress={() => openThreadCreation(channelId)}
                />
            )
        case 'pendingMember':
            return <PendingMemberGuard channelId={channelId} />
        case 'readonly':
            return <ReadonlyGuard channelId={channelId} />
        case 'followAnnouncement':
            // ChatInputGuardLurking for a member: no Join button.
            return (
                <ButtonGuard
                    message={t('followChannel.guard')}
                    button={t('followChannel.follow')}
                    onPress={() => openFollowChannel(channelId)}
                />
            )
        default:
            return (
                <ActionGuard
                    icon="ChatXIcon"
                    message={t(`composer.guard.${guard.kind}`)}
                />
            )
    }
}

const styles = StyleSheet.create(theme => ({
    row: {
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: theme.colors.BORDER_MUTED,
        borderRadius: theme.modules.mobile.TABLE_ROW_BORDER_RADIUS,
        backgroundColor: theme.colors.BACKGROUND_SURFACE_HIGH,
    },
    card: {
        borderWidth: 1,
        borderColor: theme.colors.BORDER_MUTED,
        borderRadius: theme.radii.lg,
        paddingHorizontal: theme.space.PX_12,
        paddingTop: theme.space.PX_16,
        backgroundColor: theme.colors.BACKGROUND_SURFACE_HIGH,
    },
    message: { textAlign: 'center' },
    twin: { flexDirection: 'row', gap: theme.space.PX_12 },
    twinButton: { flex: 1 },
}))
