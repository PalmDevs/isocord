import { useEffect, useRef, useState } from 'react'
import { View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'
import { useSession } from '../../core/react'
import { Input } from '../../design/components/inputs/Input'
import { InputFieldContainer } from '../../design/components/inputs/InputFieldContainer'
import { counterColor } from '../../design/components/inputs/TextAreaField'
import { TEXT_AREA_HEIGHT } from '../../design/components/inputs/textAreaHeight'
import { Text } from '../../design/components/Text'
import { t } from '../../i18n'
import ChatInputNative, {
    Commands,
} from '../../native/ChatInputNativeComponent'
import { usersStore } from '../../stores/users'
import { serializeMessage, styleBlocks } from '../chat/composer/parsing/parse'
import { useComposerSlots } from '../chat/composer/parsing/slots'
import type { ComponentRef } from 'react'
import type { Session } from '../../core/session'
import type { ParseContext } from '../chat/composer/parsing/parse'

/** The field grows with its text up to this, then scrolls. */
const MAX_HEIGHT = 240
/** The native field's padding above and below the text. */
const VERTICAL_INSET = 10

type NativeInput = ComponentRef<typeof ChatInputNative>

/** What parsing a bio needs: no channel or server, so only users and emoji resolve. */
export function bioParseContext(session: Session): ParseContext {
    return {
        guild: undefined,
        channel: undefined,
        users: session.get(usersStore).getState().users,
        members: undefined,
        channels: {},
        guildChannelIds: [],
        canMentionEveryone: false,
        unicodeEmoji: useComposerSlots.getState().unicodeEmoji,
    }
}

/**
 * The bio field (UserProfileEditForm's Bio). It is the composer's native input, so markdown, mentions and emoji
 * show styled as they are typed. Isocord's own: the reference uses a plain text area.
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
    const { theme } = useUnistyles()
    const native = useRef<NativeInput | null>(null)
    const [text, setText] = useState(initialValue)
    const [height, setHeight] = useState(TEXT_AREA_HEIGHT)
    const [focused, setFocused] = useState(false)
    const restyle = (text: string, editId: number) => {
        if (!native.current) return
        const blocks = styleBlocks(text, bioParseContext(session), theme.colors)
        Commands.updateTextBlocks(
            native.current,
            JSON.stringify(blocks),
            editId,
        )
    }
    // The field starts with the saved bio. Later text comes from the field itself.
    // biome-ignore lint/correctness/useExhaustiveDependencies: once, when the field mounts
    useEffect(() => {
        if (!native.current) return
        Commands.setText(native.current, initialValue)
        // -1 applies whatever edit the field is on.
        restyle(initialValue, -1)
    }, [])
    // The server counts the bio as sent: `@name` becomes `<@id>`.
    const remaining =
        maxLength -
        serializeMessage(text, bioParseContext(session)).content.length
    return (
        <Input
            label={label}
            description={description}
            errorMessage={errorMessage}
        >
            <InputFieldContainer
                height={height}
                status={
                    remaining < 0 || errorMessage !== undefined
                        ? 'error'
                        : 'default'
                }
                isFocused={focused}
                disabled={!editable}
            >
                <View style={styles.field}>
                    <ChatInputNative
                        ref={native}
                        style={styles.input}
                        textColor={theme.colors.TEXT_DEFAULT}
                        placeholder={placeholder}
                        placeholderColor={
                            theme.colors.INPUT_PLACEHOLDER_TEXT_DEFAULT
                        }
                        selectionColor={theme.colors.TEXT_LINK}
                        keyboardAppearance={theme.isDark ? 'dark' : 'light'}
                        keyboardType="default"
                        editable={editable}
                        shouldShowCursor
                        setNoExtractUI
                        showFormatMenu
                        markAsSpoilerTitle={t('composer.spoiler')}
                        maxHeight={MAX_HEIGHT}
                        verticalInset={VERTICAL_INSET}
                        onChangeContentSize={event =>
                            setHeight(
                                Math.max(
                                    TEXT_AREA_HEIGHT,
                                    event.nativeEvent.height,
                                ),
                            )
                        }
                        onBeginFocus={() => setFocused(true)}
                        onEndBlur={() => setFocused(false)}
                        onSelectionOrTextChange={event => {
                            const { text: next, editId } = event.nativeEvent
                            // A move of the cursor alone.
                            if (next === text) return
                            setText(next)
                            onChange(next)
                            restyle(next, editId)
                        }}
                    />
                </View>
                <View style={styles.counter} pointerEvents="none">
                    <Text
                        variant="text-xs/semibold"
                        color={counterColor(remaining, maxLength)}
                    >
                        {remaining}
                    </Text>
                </View>
            </InputFieldContainer>
        </Input>
    )
}

const styles = StyleSheet.create(theme => ({
    field: {
        flex: 1,
        alignSelf: 'stretch',
        paddingHorizontal: theme.space.PX_16,
    },
    input: { flex: 1 },
    counter: {
        position: 'absolute',
        bottom: theme.space.PX_4,
        right: theme.space.PX_16,
    },
}))
