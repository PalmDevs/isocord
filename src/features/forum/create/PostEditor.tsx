import { useState } from 'react'
import { TextInput, View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'
import { MAX_CHANNEL_NAME_LENGTH } from '../../../core/discord/channelLimits'
import { useSession, useSessionStore } from '../../../core/react'
import { Avatar } from '../../../design/components/avatars/Avatar'
import { ErrorText } from '../../../design/components/ErrorText'
import { caretColors } from '../../../design/components/inputs/TextInput'
import { Text } from '../../../design/components/Text'
import { t } from '../../../i18n'
import { Commands } from '../../../native/ChatInputNativeComponent'
import { membersStore } from '../../../stores/members'
import { displayName, usersStore } from '../../../stores/users'
import { RichTextInput } from '../../chat/composer/input/RichTextField'
import { FieldSuggestions } from '../../chat/composer/suggestions/FieldSuggestions'
import { useFieldSuggestion } from '../../chat/composer/suggestions/useSuggestion'
import type { RefObject } from 'react'
import type { TextInputRef } from '../../../design/components/inputs/TextInput'
import type { Channel } from '../../../stores/channels/channels'
import type { RichText } from '../../chat/composer/input/RichTextField'

/** ForumComposer's editorBody is at least 200 tall, the author line included. */
const MIN_MESSAGE_HEIGHT = 160
const AVATAR_SIZE = 40
/** Space above and below the message text: ForumComposer's contentInput has none, a little keeps the caret clear. */
const MESSAGE_INSET = 4

/** ForumComposer's "{name} to #{channelName}" line, with the member's nick. */
function AuthorLine({ forum }: { forum: Channel }) {
    const session = useSession()
    const user = useSessionStore(
        usersStore,
        state => state.users[session.userId],
    )
    const nick = useSessionStore(membersStore, state =>
        forum.guild_id
            ? state.members[forum.guild_id]?.[session.userId]?.nick
            : undefined,
    )
    return (
        <View style={styles.author}>
            <Text
                variant="text-md/semibold"
                color="MOBILE_TEXT_HEADING_PRIMARY"
                lineClamp={1}
                style={styles.name}
            >
                {displayName(user, nick)}
            </Text>
            <Text variant="text-xs/medium" color="TEXT_DEFAULT" lineClamp={1}>
                {t('forum.create.toChannel', { channelName: forum.name ?? '' })}
            </Text>
        </View>
    )
}

/** ForumComposer's message field: rich text with `@`, `#` and `:name` suggestions floating by the caret. */
function MessageField({
    channelId,
    field,
}: {
    channelId: string
    field: RichText
}) {
    const [height, setHeight] = useState(MIN_MESSAGE_HEIGHT)
    // Mentions of who may see the forum, as the message field's.
    const suggestion = useFieldSuggestion(
        channelId,
        field.text,
        field.caret,
        false,
    )
    return (
        <FieldSuggestions
            suggestion={suggestion}
            text={field.text}
            onPick={item => suggestion && field.pick(suggestion, item)}
            caretLine={field.caretLine}
            focused={field.focused}
        >
            <RichTextInput
                field={field}
                placeholder={t('forum.create.messagePlaceholder')}
                verticalInset={MESSAGE_INSET}
                style={styles.message(height)}
                onContentHeight={contentHeight =>
                    setHeight(Math.max(MIN_MESSAGE_HEIGHT, contentHeight))
                }
            />
        </FieldSuggestions>
    )
}

/**
 * ForumComposer's scrolling part: the title, then the author's avatar beside the author line and the message.
 * Enter in the title moves to the message.
 */
export function PostEditor({
    forum,
    title,
    onChangeTitle,
    field,
    errors,
    autoFocus,
    titleRef,
}: {
    forum: Channel
    title: string
    onChangeTitle: (title: string) => void
    field: RichText
    errors: { title?: string; message?: string }
    autoFocus: boolean
    titleRef: RefObject<TextInputRef | null>
}) {
    const session = useSession()
    const { theme } = useUnistyles()
    const user = useSessionStore(
        usersStore,
        state => state.users[session.userId],
    )
    return (
        <View>
            <TextInput
                ref={titleRef}
                value={title}
                onChangeText={onChangeTitle}
                placeholder={t('forum.create.titlePlaceholder')}
                placeholderTextColor={
                    theme.colors.INPUT_PLACEHOLDER_TEXT_DEFAULT
                }
                {...caretColors(theme.colors.TEXT_BRAND)}
                maxLength={MAX_CHANNEL_NAME_LENGTH}
                multiline
                submitBehavior="submit"
                returnKeyType="next"
                onSubmitEditing={() =>
                    field.native.current && Commands.focus(field.native.current)
                }
                autoFocus={autoFocus}
                style={styles.title}
            />
            {errors.title && (
                <ErrorText style={styles.titleError}>{errors.title}</ErrorText>
            )}
            <View style={styles.editor}>
                {user && <Avatar user={user} size={AVATAR_SIZE} />}
                <View style={styles.body}>
                    <AuthorLine forum={forum} />
                    {errors.message && (
                        <ErrorText style={styles.messageError}>
                            {errors.message}
                        </ErrorText>
                    )}
                    <MessageField channelId={forum.id} field={field} />
                </View>
            </View>
        </View>
    )
}

const styles = StyleSheet.create(theme => ({
    // ForumComposer's titleInput: the display font, padded 8 around.
    title: {
        ...theme.text['heading-xl/medium'],
        color: theme.colors.MOBILE_TEXT_HEADING_PRIMARY,
        minHeight: theme.space.PX_40,
        marginHorizontal: theme.space.PX_8,
        paddingVertical: theme.space.PX_16,
        paddingHorizontal: theme.space.PX_8,
    },
    titleError: {
        marginHorizontal: theme.space.PX_16,
        marginBottom: theme.space.PX_16,
    },
    editor: {
        flexDirection: 'row',
        gap: theme.space.PX_12,
        paddingHorizontal: theme.space.PX_12,
        paddingTop: theme.space.PX_8,
    },
    body: { flex: 1 },
    // The name and the channel share a baseline, not a bottom edge.
    author: {
        flexDirection: 'row',
        alignItems: 'baseline',
        gap: theme.space.PX_4,
    },
    name: { flexShrink: 1 },
    messageError: { marginTop: theme.space.PX_8 },
    message: (height: number) => ({ height }),
}))
