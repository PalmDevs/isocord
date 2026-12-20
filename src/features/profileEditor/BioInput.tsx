import { useSession } from '../../core/react'
import { relationshipsStore } from '../../stores/relationships'
import { usersStore } from '../../stores/users'
import {
    RichTextField,
    useRichText,
} from '../chat/composer/input/RichTextField'
import { serializeMessage } from '../chat/composer/parsing/parse'
import { useComposerSlots } from '../chat/composer/parsing/slots'
import { emojiSuggestion } from '../chat/composer/suggestions/search'
import { connectCheck } from '../chat/rows/buildRows'
import { friendNicknamesStore } from '../names/friendNicknames'
import type { Session } from '../../core/session'
import type { ParseContext } from '../chat/composer/parsing/parse'
import type { Suggestion } from '../chat/composer/suggestions/search'

/** What parsing a bio needs: no channel or server, so only users and emoji resolve. */
export function bioParseContext(session: Session): ParseContext {
    const slots = useComposerSlots.getState()
    return {
        guild: undefined,
        channel: undefined,
        users: session.get(usersStore).getState().users,
        members: undefined,
        relationships: session.get(relationshipsStore).getState().byId,
        friendNicknamesInServers: friendNicknamesStore.getState().inServers,
        channels: {},
        guildChannelIds: [],
        canMentionEveryone: false,
        canConnect: connectCheck(session),
        // A custom emoji picked from the suggestions is `:name:` until saved, as in a message.
        resolveEmoji: slots.resolveEmoji
            ? name => slots.resolveEmoji?.(undefined, name)
            : undefined,
        unicodeEmoji: slots.unicodeEmoji,
    }
}

/** The `:name` emoji autocomplete for the text before `cursor`: the emojis usable outside a server. */
function bioSuggestion(
    session: Session,
    text: string,
    cursor: number,
): Suggestion | null {
    const found = emojiSuggestion(session, null, text, cursor, false)
    return found && found.items.length > 0 ? found : null
}

/**
 * The bio field (UserProfileEditForm's Bio). It is the composer's native input, so markdown, mentions and emoji
 * show styled as they are typed, and `:name` suggests emojis. Isocord's own: the reference uses a plain text area.
 */
export function BioInput({
    label,
    description,
    errorMessage,
    initialValue,
    placeholder,
    maxLength,
    editable,
    onChange,
}: {
    label: string
    description?: string
    errorMessage?: string
    initialValue: string
    placeholder?: string
    maxLength: number
    editable: boolean
    onChange: (text: string) => void
}) {
    const session = useSession()
    const field = useRichText(
        initialValue,
        () => bioParseContext(session),
        onChange,
    )
    const suggestion =
        field.caret !== null
            ? bioSuggestion(session, field.text, field.caret)
            : null
    // The server counts the bio as sent: `@name` becomes `<@id>`.
    const remaining =
        maxLength -
        serializeMessage(field.text, bioParseContext(session)).content.length
    return (
        <RichTextField
            field={field}
            suggestion={suggestion}
            label={label}
            description={description}
            errorMessage={errorMessage}
            placeholder={placeholder}
            maxLength={maxLength}
            remaining={remaining}
            editable={editable}
        />
    )
}
