import { useEffect, useRef, useState } from 'react'
import { View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'
import { useSession } from '../../../../core/react'
import { Input } from '../../../../design/components/inputs/Input'
import { InputFieldContainer } from '../../../../design/components/inputs/InputFieldContainer'
import { counterColor } from '../../../../design/components/inputs/TextAreaField'
import { caretColors } from '../../../../design/components/inputs/TextInput'
import { TEXT_AREA_HEIGHT } from '../../../../design/components/inputs/textAreaHeight'
import { Text } from '../../../../design/components/Text'
import { t } from '../../../../i18n'
import ChatInputNative, {
    Commands,
} from '../../../../native/ChatInputNativeComponent'
import { recordEmojiUsage } from '../../../expressions'
import { styleBlocks } from '../parsing/parse'
import { FieldSuggestions } from '../suggestions/FieldSuggestions'
import { replacementText } from '../suggestions/SuggestionList'
import type { ComponentRef } from 'react'
import type { StyleProp, ViewStyle } from 'react-native'
import type { ParseContext } from '../parsing/parse'
import type { CaretLine } from '../suggestions/FieldSuggestions'
import type { Item, Suggestion } from '../suggestions/search'

/** The field grows with its text up to this, then scrolls. */
const MAX_HEIGHT = 240
/** The native field's padding above and below the text. */
const VERTICAL_INSET = 10

type NativeInput = ComponentRef<typeof ChatInputNative>

/**
 * Keeps a native rich field's text styled with `context` and reported through `onChange`. `caret` is null while
 * text is selected or the field is not focused. `caretLine` is where the cursor's line is in the field.
 */
export function useRichText(
    initialValue: string,
    context: () => ParseContext,
    onChange: (text: string) => void,
) {
    const session = useSession()
    const { theme } = useUnistyles()
    const native = useRef<NativeInput | null>(null)
    // The edit the field last reported. A pick made for older text is dropped by it.
    const editId = useRef(-1)
    const [text, setText] = useState(initialValue)
    const [focused, setFocused] = useState(false)
    const [cursor, setCursor] = useState<number | null>(null)
    const [caretLine, setCaretLine] = useState<CaretLine | null>(null)
    const styled = (text: string) =>
        JSON.stringify(styleBlocks(text, context(), theme.colors))
    const restyle = (text: string, editId: number) => {
        if (native.current)
            Commands.updateTextBlocks(native.current, styled(text), editId)
    }
    /** Puts `item` in place of what was typed for `suggestion`, counting an emoji's use. */
    const pick = (suggestion: Suggestion, item: Item) => {
        if (!native.current) return
        if (item.kind === 'emoji') recordEmojiUsage(session, item.emoji)
        const { start, end } = suggestion
        const insert = replacementText(item)
        const next = text.slice(0, start) + insert + text.slice(end)
        Commands.replaceRange(
            native.current,
            start,
            end - start,
            insert,
            styled(next),
            false,
            editId.current,
        )
    }
    const onSelectionOrTextChange = (event: {
        nativeEvent: {
            text: string
            start: number
            end: number
            editId: number
            caretTop: number
            caretBottom: number
        }
    }) => {
        const {
            text: next,
            start,
            end,
            caretTop,
            caretBottom,
        } = event.nativeEvent
        editId.current = event.nativeEvent.editId
        setCursor(start === end ? start : null)
        if (caretTop !== caretLine?.top || caretBottom !== caretLine?.bottom)
            setCaretLine({ top: caretTop, bottom: caretBottom })
        // A move of the cursor alone.
        if (next === text) return
        setText(next)
        onChange(next)
        restyle(next, editId.current)
    }
    // The field starts with the saved text. Later text comes from the field itself.
    // biome-ignore lint/correctness/useExhaustiveDependencies: once, when the field mounts
    useEffect(() => {
        if (!native.current) return
        Commands.setText(native.current, initialValue)
        // -1 applies whatever edit the field is on.
        restyle(initialValue, -1)
    }, [])
    return {
        native,
        text,
        caret: focused ? cursor : null,
        caretLine,
        focused,
        setFocused,
        pick,
        onSelectionOrTextChange,
    }
}

export type RichText = ReturnType<typeof useRichText>

/**
 * The bare native field of `field`, styled as it is typed. Grows with its text up to `maxHeight`, reporting each
 * height through `onContentHeight`.
 */
export function RichTextInput({
    field,
    placeholder,
    editable = true,
    maxHeight,
    verticalInset = VERTICAL_INSET,
    style,
    onContentHeight,
}: {
    field: RichText
    placeholder?: string
    editable?: boolean
    /** Space above and below the text. */
    verticalInset?: number
    /** Unset: the field never scrolls, as in a page that scrolls instead. */
    maxHeight?: number
    style?: StyleProp<ViewStyle>
    onContentHeight: (height: number) => void
}) {
    const { theme } = useUnistyles()
    return (
        <ChatInputNative
            ref={field.native}
            style={style}
            textColor={theme.colors.TEXT_DEFAULT}
            placeholder={placeholder}
            placeholderColor={theme.colors.INPUT_PLACEHOLDER_TEXT_DEFAULT}
            // The design TextInput's caret, as these fields sit among them.
            {...caretColors(theme.colors.TEXT_BRAND)}
            keyboardAppearance={theme.isDark ? 'dark' : 'light'}
            keyboardType="default"
            editable={editable}
            shouldShowCursor
            setNoExtractUI
            showFormatMenu
            markAsSpoilerTitle={t('composer.spoiler')}
            maxHeight={maxHeight}
            verticalInset={verticalInset}
            // Claims the tap, as TextInput does through usePressability. Unclaimed, a "handled" ScrollView takes it
            // and blurs the TextInput focused before, which hides the keyboard this field just opened.
            onStartShouldSetResponder={() => true}
            onChangeContentSize={event =>
                onContentHeight(event.nativeEvent.height)
            }
            onBeginFocus={() => field.setFocused(true)}
            onEndBlur={() => field.setFocused(false)}
            onSelectionOrTextChange={field.onSelectionOrTextChange}
        />
    )
}

/**
 * A text area that is the composer's native input, so markdown, mentions and emoji show styled as they are typed,
 * with `suggestion` floating by it. `remaining` is what is left of `maxLength` as the text is sent.
 * Isocord's own: the reference's text areas are plain.
 */
export function RichTextField({
    field,
    suggestion,
    label,
    description,
    errorMessage,
    placeholder,
    maxLength,
    remaining,
    editable = true,
}: {
    field: RichText
    suggestion: Suggestion | null
    label: string
    description?: string
    errorMessage?: string
    placeholder?: string
    maxLength: number
    remaining: number
    editable?: boolean
}) {
    const [height, setHeight] = useState(TEXT_AREA_HEIGHT)
    return (
        <FieldSuggestions
            suggestion={suggestion}
            text={field.text}
            onPick={item => suggestion && field.pick(suggestion, item)}
            focused={field.focused}
        >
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
                    isFocused={field.focused}
                    disabled={!editable}
                >
                    <View style={styles.field}>
                        <RichTextInput
                            field={field}
                            placeholder={placeholder}
                            editable={editable}
                            maxHeight={MAX_HEIGHT}
                            style={styles.input}
                            onContentHeight={contentHeight =>
                                setHeight(
                                    Math.max(TEXT_AREA_HEIGHT, contentHeight),
                                )
                            }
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
        </FieldSuggestions>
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
