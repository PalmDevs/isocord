import { useState } from 'react'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'
import { useSession, useSessionStore } from '../../core/react'
import SpanTextView from '../../native/SpanTextViewNativeComponent'
import { channelsStore } from '../../stores/channels/channels'
import { guildsStore } from '../../stores/guilds'
import { membersStore } from '../../stores/members'
import { usersStore } from '../../stores/users'
import { handleChatLink } from './links/links'
import { openFromChat } from './links/openChannel'
import { connectCheck, mentionResolver } from './rows/buildRows'
import { parseMarkdown, toSpans } from './rows/markdown'
import { useChatTheme } from './rows/rowEncoder'
import type { Session } from '../../core/session'
import type { User } from '../../stores/users'

/**
 * Markdown outside a message in the chat's native text, as ChannelTopic draws a topic: a bio, a server's rules.
 * Mentions resolve in the server, in a selector that returns a string.
 */
export function MarkdownText({
    content,
    guildId,
    onLeave,
}: {
    content: string
    guildId: string | undefined
    /** A link that leaves what the text is in. */
    onLeave: () => void
}) {
    const session = useSession()
    const { theme } = useUnistyles()
    const chatTheme = useChatTheme('transparent')
    const [height, setHeight] = useState(0)
    const nodes = parseMarkdown(content)
    const spans = useSessionStore(usersStore, ({ users }) =>
        resolve(session, nodes, users, guildId),
    )
    const variant = theme.text['body-md/normal']
    return (
        <SpanTextView
            markdown
            spans={spans}
            theme={chatTheme}
            color={theme.colors.TEXT_DEFAULT}
            fontSize={variant.fontSize}
            lineHeight={variant.lineHeight}
            lineClamp={0}
            onContentHeight={event => setHeight(event.nativeEvent.height)}
            onLinkPress={event =>
                handleChatLink(event.nativeEvent.url, {
                    session,
                    openChannel: (id, messageId) => {
                        onLeave()
                        openFromChat(id, messageId)
                    },
                })
            }
            style={styles.text(height)}
        />
    )
}

function resolve(
    session: Session,
    nodes: ReturnType<typeof parseMarkdown>,
    users: Record<string, User>,
    guildId: string | undefined,
): string {
    const guild = guildId
        ? session.get(guildsStore).getState().guilds[guildId]
        : undefined
    const members = guildId
        ? session.get(membersStore).getState().members[guildId]
        : undefined
    const { channels } = session.get(channelsStore).getState()
    return JSON.stringify(
        toSpans(
            nodes,
            mentionResolver({
                guild,
                members,
                users,
                channels,
                canConnect: connectCheck(session),
            }),
        ),
    )
}

const styles = StyleSheet.create({
    text: (height: number) => ({ height }),
})
