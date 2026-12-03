import { useRoute } from '@react-navigation/native'
import { computePermissions, Permission } from '../../core/discord/permissions'
import { useSession } from '../../core/react'
import {
    HeaderSubmit,
    SettingsScaffold,
} from '../../design/components/layout/SettingsScaffold'
import { t } from '../../i18n'
import {
    AccessPicker,
    isAdmin,
    useTickedAccess,
} from './permissions/AddAccessSheet'
import { newPrivateOverwrites } from './permissions/overwrites'
import { useCreateChannel, useManageableGuild } from './useCreateChannel'
import type { Guild } from '../../stores/guilds'
import type { CreateChannelMembersParams } from './routes'

/** This step and the one before it. */
const FLOW_SCREENS = 2

function AddMembersStep({
    guild,
    draft,
}: {
    guild: Guild
    draft: CreateChannelMembersParams
}) {
    const session = useSession()
    const { roleIds, userIds, ticked, onPress } = useTickedAccess()
    const { submitting, create } = useCreateChannel(guild.id)
    const none = roleIds.length === 0 && userIds.length === 0
    // AddMembers' onPress: the user gets access of their own, unless an administrator or the owner.
    const submit = () => {
        const admin =
            (computePermissions(guild, undefined, session.userId) &
                Permission.ADMINISTRATOR) !==
            0n
        return create(
            draft,
            newPrivateOverwrites(
                guild.id,
                draft.type,
                roleIds,
                admin ? userIds : [...userIds, session.userId],
            ),
            FLOW_SCREENS,
        )
    }
    return (
        <SettingsScaffold
            title={t('channelPermissions.addMembersOrRoles')}
            trailing={
                <HeaderSubmit
                    label={t(
                        none
                            ? 'createChannel.skip'
                            : 'channelActions.duplicateCreate',
                    )}
                    enabled
                    submitting={submitting}
                    onPress={submit}
                />
            }
        >
            <AccessPicker
                guild={guild}
                picker={{
                    skipRole: isAdmin,
                    // The owner always has access, and the user is added on submit.
                    skipMember: id =>
                        id === guild.ownerId || id === session.userId,
                    ticked,
                    onPress,
                }}
            />
        </SettingsScaffold>
    )
}

/** CreateChannelModal's ADD_MEMBERS step: who can see the private channel, then creates it. Skippable. */
export function CreateChannelMembersScreen() {
    const draft = useRoute().params as CreateChannelMembersParams
    const guild = useManageableGuild(draft.guildId)
    if (!guild) return null
    return <AddMembersStep guild={guild} draft={draft} />
}
