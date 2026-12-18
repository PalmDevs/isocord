import { ChannelType } from '../../../core/discord/channelType'
import { channelsStore } from '../../../stores/channels/channels'
import { guildsStore } from '../../../stores/guilds'
import { membersStore } from '../../../stores/members'
import { usersStore } from '../../../stores/users'
import {
    BOT,
    CHANNELS,
    ChannelId,
    GUILD,
    GUILD_ID,
    MEMBERS,
    USERS,
} from '../chatShowcase/fixtures'
import type { Session } from '../../../core/session'
import type { Channel } from '../../../stores/channels/channels'
import type { IndexApplication } from '../../../stores/commandIndex'

/*
 * The lab's fake server: the chat showcase's, with what commands need to be tried on. No id belongs to a real
 * account.
 */

/** The chat the lab's composer and list are in. */
export const LAB_CHANNEL_ID = ChannelId.GENERAL

/** A voice channel with the text channel's name: a channel option must keep the one picked. */
export const VOICE_GENERAL_ID = '910000000000000101'

export const LAB_CHANNELS: Channel[] = [
    ...CHANNELS,
    {
        id: VOICE_GENERAL_ID,
        type: ChannelType.GUILD_VOICE,
        name: 'general',
        guild_id: GUILD_ID,
    },
]

/** The lab's application, whose bot is the showcase's Helper Bot. */
export const LAB_APP: IndexApplication = {
    id: '940000000000000001',
    name: 'Lab App',
    icon: null,
    bot_id: BOT.id,
    bot: { id: BOT.id, avatar: null },
}

/** Fills the sandbox's stores with the server: its channels, roles, people and members. */
export function seedLabWorld(session: Session): void {
    session.get(channelsStore).setState({
        channels: Object.fromEntries(
            LAB_CHANNELS.map(channel => [channel.id, channel]),
        ),
        byGuild: {
            [GUILD_ID]: LAB_CHANNELS.filter(
                channel => channel.guild_id === GUILD_ID,
            ).map(channel => channel.id),
        },
    })
    session.get(guildsStore).setState({ guilds: { [GUILD_ID]: GUILD } })
    session.get(usersStore).setState({
        users: Object.fromEntries(USERS.map(user => [user.id, user])),
    })
    session.get(membersStore).setState({ members: { [GUILD_ID]: MEMBERS } })
}
