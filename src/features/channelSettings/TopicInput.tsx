import { Permission } from '../../core/discord/permissions'
import { useSession } from '../../core/react'
import { canInGuild } from '../../stores/permissions'
import {
    RichTextField,
    useRichText,
} from '../chat/composer/input/RichTextField'
import {
    serializeOptionText,
    unparseMessage,
} from '../chat/composer/parsing/parse'
import { parseContext } from '../chat/composer/parsing/parseContext'
import { findSuggestion, MENTION } from '../chat/composer/suggestions/search'
import {
    useMemberQuery,
    useSearchScope,
} from '../chat/composer/suggestions/useSuggestion'
import type { Session } from '../../core/session'
import type { ParseContext } from '../chat/composer/parsing/parse'

/** What parsing a topic needs: the channel's server, where `@everyone` goes by the server's permissions. */
function topicParseContext(session: Session, channelId: string): ParseContext {
    const context = parseContext(session, channelId)
    return {
        ...context,
        canMentionEveryone:
            !!context.guild &&
            canInGuild(session, context.guild, Permission.MENTION_EVERYONE),
    }
}

/** The saved topic as it is edited: `<@id>` shows as `@name`. */
export const unparseTopic = (
    session: Session,
    channelId: string,
    topic: string,
) => unparseMessage(topic, topicParseContext(session, channelId))

/** The topic as it is saved: `@name` becomes `<@id>`. A leading `@silent` stays text. */
export const serializeTopic = (
    session: Session,
    channelId: string,
    text: string,
) => serializeOptionText(text, topicParseContext(session, channelId))

/**
 * The `@`, `#` and `:name` autocomplete for the text before `caret`. Mentions are of the whole server, not only of
 * who may see the channel. No recent authors are offered.
 */
function useTopicSuggestion(
    channelId: string,
    text: string,
    caret: number | null,
) {
    const found = useSearchScope(channelId)
    const scope = found && { ...found, messages: undefined }
    const mentionQuery =
        caret !== null
            ? MENTION.exec(text.slice(0, caret))?.[1]?.toLocaleLowerCase()
            : undefined
    useMemberQuery(scope, mentionQuery)
    if (caret === null || !scope) return null
    const suggestion = findSuggestion(scope, text, caret, false, true)
    return suggestion && suggestion.items.length > 0 ? suggestion : null
}

/**
 * The channel topic or post guidelines field (ChannelSettingsOverview's renderChannelInfo), with `@`, `#` and
 * `:name` suggestions. Isocord's own: the reference uses a plain text area.
 */
export function TopicInput({
    channelId,
    label,
    errorMessage,
    initialValue,
    maxLength,
    onChange,
}: {
    channelId: string
    label: string
    errorMessage?: string
    initialValue: string
    maxLength: number
    onChange: (text: string) => void
}) {
    const session = useSession()
    const field = useRichText(
        initialValue,
        () => topicParseContext(session, channelId),
        onChange,
    )
    const suggestion = useTopicSuggestion(channelId, field.text, field.caret)
    // The server counts the topic as sent: `@name` becomes `<@id>`.
    const remaining =
        maxLength - serializeTopic(session, channelId, field.text).length
    return (
        <RichTextField
            field={field}
            suggestion={suggestion}
            label={label}
            errorMessage={errorMessage}
            maxLength={maxLength}
            remaining={remaining}
        />
    )
}
