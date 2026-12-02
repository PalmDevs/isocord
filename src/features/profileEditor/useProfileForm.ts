import { useEffect, useState } from 'react'
import { fieldErrors } from '../../core/api/auth'
import { useSession, useSessionStore } from '../../core/react'
import { t } from '../../i18n'
import { membersStore } from '../../stores/members'
import { saveGuildProfile, saveMainProfile } from '../../stores/profileEdits'
import { fetchUserProfile, useUserProfile } from '../../stores/userProfiles'
import { usersStore } from '../../stores/users'
import {
    serializeMessage,
    unparseMessage,
} from '../chat/composer/parsing/parse'
import { showToast } from '../toasts'
import { bioParseContext } from './BioInput'
import { changesOf, savedFields } from './pending'
import type { PendingProfile } from './pending'

/** The errors the API gave for the fields shown. */
export interface FormErrors {
    name?: string
    pronouns?: string
    bio?: string
}

/**
 * useUserProfileEditForm and useGuildProfileEditForm: the pending changes of one profile over what is saved, and
 * their save. The profile is fetched again on open, so the form starts from the server's values.
 */
export function useProfileForm(guildId: string | undefined) {
    const session = useSession()
    const user = useSessionStore(
        usersStore,
        state => state.users[session.userId],
    )
    const profile = useUserProfile(session.userId, guildId)
    const memberNick = useSessionStore(membersStore, state =>
        guildId ? state.members[guildId]?.[session.userId]?.nick : undefined,
    )
    // The fetched member is current after a save. The store may not hold the member at all.
    const nick = profile?.guild_member?.nick ?? memberNick
    const [pending, setPending] = useState<PendingProfile>({})
    const [submitting, setSubmitting] = useState(false)
    const [errors, setErrors] = useState<FormErrors>({})
    const [loadFailed, setLoadFailed] = useState(false)
    const [attempt, setAttempt] = useState(0)
    // Another server's profile starts clean.
    const [formGuildId, setFormGuildId] = useState(guildId)
    if (formGuildId !== guildId) {
        setFormGuildId(guildId)
        setPending({})
        setErrors({})
    }
    // biome-ignore lint/correctness/useExhaustiveDependencies: a retry is a new attempt
    useEffect(() => {
        setLoadFailed(false)
        // fetchUserProfile logs its own failure. A cached profile still shows.
        fetchUserProfile(session, session.userId, guildId).catch(() =>
            setLoadFailed(true),
        )
    }, [session, guildId, attempt])

    const raw = user && savedFields(user, profile, nick, guildId)
    // The bio is edited as typed: `<@id>` shows as `@name`.
    const saved = raw && {
        ...raw,
        bio: unparseMessage(raw.bio, bioParseContext(session)),
    }
    const changes = saved
        ? changesOf(
              pending,
              saved,
              // UserProfileActionCreators.saveProfileChanges parses the bio as a message.
              text => serializeMessage(text, bioParseContext(session)).content,
          )
        : {}

    /** Saves the changes. Returns whether it worked. */
    const save = async () => {
        setSubmitting(true)
        setErrors({})
        try {
            if (guildId) await saveGuildProfile(session, guildId, changes)
            else await saveMainProfile(session, changes)
            setPending({})
            return true
        } catch (error) {
            const {
                global_name,
                nick: nickError,
                pronouns,
                bio,
                ...other
            } = fieldErrors(error)
            setErrors({ name: global_name ?? nickError, pronouns, bio })
            showToast({
                key: 'profile-save-error',
                variant: 'critical',
                content:
                    Object.values(other)[0] ??
                    t(
                        guildId
                            ? 'profileEditor.guildSaveError'
                            : 'profileEditor.saveError',
                    ),
            })
            return false
        } finally {
            setSubmitting(false)
        }
    }

    return {
        user,
        profile,
        saved,
        pending,
        update: (fields: PendingProfile) =>
            setPending(current => ({ ...current, ...fields })),
        hasChanges: Object.keys(changes).length > 0,
        save,
        submitting,
        errors,
        loadFailed,
        retryLoad: () => setAttempt(count => count + 1),
    }
}

export type ProfileForm = ReturnType<typeof useProfileForm>
