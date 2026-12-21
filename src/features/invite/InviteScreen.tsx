import { useNavigation, useRoute } from '@react-navigation/native'
import { useEffect, useState } from 'react'
import { InviteErrorCode } from '../../core/discord/invite'
import { openLink } from '../../core/openLink'
import { useSession, useSessionStore } from '../../core/react'
import { ActivityIndicator } from '../../design/components/ActivityIndicator'
import { Button } from '../../design/components/buttons/Button'
import { PageScaffold } from '../../design/components/layout/PageScaffold'
import { t } from '../../i18n'
import { waitForGuild } from '../../stores/guildActions'
import { guildsStore } from '../../stores/guilds'
import { acceptInvite, invitesStore, resolveInvite } from '../../stores/invites'
import { usersStore } from '../../stores/users'
import { previewInvite } from '../chat/links/inviteActions'
import { openChannel } from '../chat/links/openChannel'
import { describeInviteError } from '../chat/rows/inviteEmbed'
import { PremiumType } from '../expressions/data/availability'
import { openOnboarding } from '../onboarding/flow'
import { hasIncompleteOnboarding, hasPendingRules } from '../onboarding/steps'
import { showServer } from '../servers/showServer'
import { showToast } from '../toasts'
import { InviteCard } from './InviteCard'
import type { InviteFailure } from '../../stores/invites'

/** InviteError's line under a join the server refused. */
function failureText(
    failure: InviteFailure | undefined,
    premium: boolean,
): string {
    if (failure?.code === InviteErrorCode.INVITES_DISABLED)
        return t('chat.invite.pausedTitle')
    const described = describeInviteError(failure?.code, () => premium)
    if (described) return `${described.title} ${described.description}`
    return failure?.message ?? t('invite.somethingWrong')
}

/** InviteError: an invite that leads nowhere, or one of a server that banned the user. */
function DeadInvite({ banned }: { banned: boolean }) {
    const navigation = useNavigation()
    return (
        <PageScaffold
            centered
            title={t('invite.expired')}
            description={t(banned ? 'invite.banned' : 'invite.tryAnother')}
            footer={
                <Button
                    size="lg"
                    grow
                    text={t('invite.gotIt')}
                    onPress={() => navigation.goBack()}
                />
            }
        />
    )
}

/** AcceptInvite: joins the server and shows it. Its onboarding opens over it, or its rules when it only has those. */
function useAccept(code: string) {
    const session = useSession()
    const navigation = useNavigation()
    return async () => {
        const accepted = await acceptInvite(session, code)
        const guild = accepted?.guild
        if (!guild) return
        // A server that can't be previewed sends nothing until its rules are accepted.
        if (
            !accepted.show_verification_form ||
            session.get(guildsStore).getState().guilds[guild.id]
        )
            await waitForGuild(session, guild.id)
        const joined = session.get(guildsStore).getState().guilds[guild.id]
        // Left meanwhile: the server is joined, but its screen must not come back up.
        if (!navigation.isFocused()) return
        if (joined) {
            showServer(session, navigation, guild.id)
            // The Servers tab opens the onboarding, which ends on the rules.
            if (hasPendingRules(joined) && !hasIncompleteOnboarding(joined))
                void openOnboarding(session, guild.id)
        } else if (accepted.show_verification_form) {
            navigation.goBack()
            const opened = await openOnboarding(session, guild.id, {
                name: guild.name,
                icon: guild.icon ?? null,
            })
            if (!opened)
                showToast({ content: t('composer.guard.pendingMember') })
        } else navigation.goBack()
    }
}

/** Ours: previews the server as a lurker (lurkGuildFromRoute) and opens the invite's channel. */
function usePreview(code: string) {
    const session = useSession()
    const navigation = useNavigation()
    const [previewing, setPreviewing] = useState(false)
    const [failed, setFailed] = useState(false)
    const preview = async () => {
        setPreviewing(true)
        setFailed(false)
        const target = await previewInvite(session, code)
        setPreviewing(false)
        if (!target) setFailed(true)
        // Left meanwhile: the server is previewed, but its channel must not come up.
        else if (navigation.isFocused()) openChannel(target.channelId)
    }
    return { preview, previewing, failed }
}

/** The page of an invite link. Invites to group DMs and friends have no card yet and open in the browser. */
export function InviteScreen() {
    const session = useSession()
    const navigation = useNavigation()
    const { code, url } = useRoute().params as { code: string; url: string }
    const entry = useSessionStore(invitesStore, state => state.invites[code])
    const guild = entry?.invite?.guild
    const held = useSessionStore(guildsStore, state =>
        guild ? state.guilds[guild.id] : undefined,
    )
    const premium = useSessionStore(
        usersStore,
        state =>
            (state.users[session.userId]?.premium_type ?? PremiumType.NONE) !==
            PremiumType.NONE,
    )
    const accept = useAccept(code)
    const { preview, previewing, failed } = usePreview(code)
    useEffect(() => void resolveInvite(session, code, true), [session, code])

    if (!entry || entry.state === 'resolving')
        return (
            <PageScaffold centered>
                <ActivityIndicator />
            </PageScaffold>
        )
    const { invite } = entry
    if (!invite) return <DeadInvite banned={entry.state === 'banned'} />
    if (!guild)
        return (
            <PageScaffold
                centered
                title={code}
                footer={
                    <Button
                        size="lg"
                        grow
                        text={t('chat.linkOptions.openLink')}
                        onPress={() => void openLink(url)}
                    />
                }
            />
        )
    // A lurker is not a member: the card still offers to join.
    const member =
        held !== undefined &&
        !held.lurking &&
        !invite.roles?.some(role => !held.myRoles.includes(role.id))
    return (
        <PageScaffold centered>
            <InviteCard
                invite={invite}
                guild={guild}
                member={member}
                accepting={entry.state === 'accepting' || previewing}
                error={
                    entry.state === 'error'
                        ? failureText(entry.error, premium)
                        : failed
                          ? t('invite.somethingWrong')
                          : undefined
                }
                onAccept={lurk => {
                    if (member) showServer(session, navigation, guild.id)
                    else if (lurk) void preview()
                    else void accept()
                }}
                onDecline={() => navigation.goBack()}
            />
        </PageScaffold>
    )
}
