import { useEffect } from 'react'
import { useSession, useSessionReady } from '../../core/react'
import { openOnboarding } from './flow'
import { hasIncompleteOnboarding } from './steps'
import type { Session } from '../../core/session'
import type { Guild } from '../../stores/guilds'

/** The servers whose onboarding was opened this launch: one that is closed again doesn't come back by itself. */
const offered = new WeakMap<Session, Set<string>>()

/** GuildOnboardingManager: opens a server's onboarding when the user comes to it without having finished it. */
export function useOnboardingOffer(
    guild: Guild | undefined,
    focused: boolean,
): void {
    const session = useSession()
    const ready = useSessionReady()
    const guildId =
        ready && focused && guild && hasIncompleteOnboarding(guild)
            ? guild.id
            : undefined
    useEffect(() => {
        if (!guildId) return
        let seen = offered.get(session)
        if (!seen) offered.set(session, (seen = new Set()))
        if (seen.has(guildId)) return
        let here = true
        void openOnboarding(session, guildId, undefined, () => here).then(
            opened => {
                if (opened) seen.add(guildId)
            },
        )
        return () => {
            here = false
        }
    }, [session, guildId])
}
