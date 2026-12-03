import { StackActions, useNavigation } from '@react-navigation/native'
import { useEffect, useState } from 'react'
import { fieldErrors } from '../../core/api/auth'
import { ChannelType } from '../../core/discord/channelType'
import { computePermissions, Permission } from '../../core/discord/permissions'
import { useSession, useSessionStore } from '../../core/react'
import { t } from '../../i18n'
import { createGuildChannel } from '../../stores/channels/channelActions'
import { guildsStore } from '../../stores/guilds'
import { openChannel } from '../chat/links/openChannel'
import { showToast } from '../toasts'
import type { PermissionOverwrite } from '../../core/discord/permissions'
import type { CreateChannelMembersParams } from './routes'

const OPENABLE_TYPES: ReadonlySet<number> = new Set([
    ChannelType.GUILD_TEXT,
    ChannelType.GUILD_ANNOUNCEMENT,
    ChannelType.GUILD_FORUM,
    ChannelType.GUILD_MEDIA,
])

/** Returns the server while the user may create channels there. Leaves the screen otherwise. */
export function useManageableGuild(guildId: string) {
    const navigation = useNavigation()
    const session = useSession()
    const guild = useSessionStore(guildsStore, state => state.guilds[guildId])
    const allowed =
        guild !== undefined &&
        (computePermissions(guild, undefined, session.userId) &
            Permission.MANAGE_CHANNELS) !==
            0n
    useEffect(() => {
        if (!allowed) navigation.goBack()
    }, [allowed, navigation])
    return allowed ? guild : undefined
}

/**
 * useCreateChannelSubmit: creates the channel, closes the `screens` of the flow and opens it. A failure toasts,
 * unless `onErrors` shows it.
 */
export function useCreateChannel(guildId: string) {
    const session = useSession()
    const navigation = useNavigation()
    const [submitting, setSubmitting] = useState(false)
    const create = async (
        { type, name, parentId }: CreateChannelMembersParams,
        overwrites: PermissionOverwrite[],
        screens: number,
        onErrors?: (errors: Record<string, string | undefined>) => boolean,
    ) => {
        setSubmitting(true)
        try {
            const created = await createGuildChannel(session, guildId, {
                type,
                name,
                permission_overwrites: overwrites,
                ...(parentId ? { parent_id: parentId } : {}),
            })
            navigation.dispatch(StackActions.pop(screens))
            if (OPENABLE_TYPES.has(created.type)) openChannel(created.id)
        } catch (failure) {
            const errors = fieldErrors(failure)
            if (!onErrors?.(errors))
                showToast({
                    key: 'channel-settings-error',
                    variant: 'critical',
                    content:
                        errors.name ??
                        errors._ ??
                        t('channelSettings.saveError'),
                })
        } finally {
            setSubmitting(false)
        }
    }
    return { submitting, create }
}
