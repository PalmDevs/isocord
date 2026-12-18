import { useEffect, useRef, useState } from 'react'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'
import { useSession } from '../../../../core/react'
import ChatInputNative, {
    Commands,
} from '../../../../native/ChatInputNativeComponent'
import { nodeType } from '../../../../native/IsocordConstants'
import { rgbInt } from '../../color'
import { styleBlocks } from '../parsing/parse'
import { parseContext } from '../parsing/parseContext'
import { clearPicked, setCursor, setFocus, setOptionText } from './commandStore'
import type { ComponentRef } from 'react'
import type { CommandOption } from '../../../../stores/commandIndex'
import type { PinnedMention } from '../parsing/parse'
import type { CommandField } from './commandField'
import type { OptionDraft, PickedValue } from './commandStore'

type NativeInput = ComponentRef<typeof ChatInputNative>

/** No padding above or below the text: the pill's value box pads it. */
const NO_INSET = 0
/** A replaced range's length that covers the whole text: the field clamps it to the text's length. */
const WHOLE_TEXT = 2 ** 31 - 1

/** A picked person, role or channel as the composer writes it, which the field styles as a mention. */
export function mentionText(picked: PickedValue | undefined): string {
    if (!picked || picked.kind === 'choice') return ''
    return `${picked.kind === 'channel' ? '#' : '@'}${picked.name}`
}

/** Returns the picked mention leading the text, drawn by its id. Another of the same name must not stand in. */
function pinnedMention(
    picked: PickedValue | undefined,
): PinnedMention | undefined {
    if (!picked || picked.kind === 'choice') return undefined
    const end = mentionText(picked).length
    switch (picked.kind) {
        case 'user':
            return {
                end,
                type: nodeType.USER_HIGHLIGHT,
                replacement: `<@${picked.id}>`,
            }
        case 'role':
            return {
                end,
                type: nodeType.ROLE_HIGHLIGHT,
                replacement: `<@&${picked.id}>`,
                color: rgbInt(picked.color),
            }
        case 'channel':
            return {
                end,
                type: nodeType.CHANNEL_HIGHLIGHT,
                replacement: `<#${picked.id}>`,
            }
    }
}

/**
 * A pill's field as the composer's native input, like the bio's (BioInput): mentions and custom emoji show as they
 * do in the message field while typed. A picked mention leads the text, and deleting it takes the pick off.
 */
export function NativeOptionField({
    channelId,
    option,
    value,
    cursor,
    nativeID,
    submitKeyType,
    fieldRef,
    onSubmit,
    onBackspace,
}: {
    channelId: string
    option: CommandOption
    value: OptionDraft | undefined
    /** The caret in the typed text while this field is focused, null otherwise. */
    cursor: number | null
    nativeID: string
    submitKeyType: 'next' | 'send'
    fieldRef: (field: CommandField | null) => void
    onSubmit: () => void
    onBackspace: () => void
}) {
    const session = useSession()
    const { theme } = useUnistyles()
    const { name } = option
    const native = useRef<NativeInput | null>(null)
    const focused = useRef(false)
    // What the native field holds, as it last reported it or was given it.
    const shown = useRef<string | null>(null)
    const [size, setSize] = useState<{ width: number; height: number }>()
    const prefix = mentionText(value?.picked)
    const content = prefix + (value?.text ?? '')
    const styled = (text: string) =>
        JSON.stringify(
            styleBlocks(
                text,
                parseContext(session, channelId),
                theme.colors,
                text.startsWith(prefix)
                    ? pinnedMention(value?.picked)
                    : undefined,
            ),
        )
    const restyle = (text: string, editId: number) => {
        if (native.current)
            Commands.updateTextBlocks(native.current, styled(text), editId)
    }
    // A pick, an inserted emoji or a Backspace carried in changed the value: the field shows it.
    // biome-ignore lint/correctness/useExhaustiveDependencies: only a value the field does not hold yet is sent
    useEffect(() => {
        if (!native.current || content === shown.current) return
        shown.current = content
        // Replaced in place: setText restarts the keyboard's input. That can drop the keyboard as Backspace moves in.
        // -1 applies whatever edit the field is on.
        Commands.replaceRange(
            native.current,
            0,
            WHOLE_TEXT,
            content,
            styled(content),
            false,
            -1,
        )
        // Text inserted at the caret (an emoji) leaves it after what went in.
        if (cursor !== null)
            Commands.setSelectedRange(native.current, prefix.length + cursor, 0)
    }, [content])
    const handle: CommandField = {
        focus: () => native.current && Commands.focus(native.current),
        isFocused: () => focused.current,
        setSelection: (start, end) =>
            native.current &&
            Commands.setSelectedRange(
                native.current,
                prefix.length + start,
                end - start,
            ),
        hideKeyboard: () =>
            native.current && Commands.openCustomKeyboard(native.current),
        blur: () => native.current && Commands.blur(native.current),
        // A native field does not blur itself as it unmounts.
        release: () => {},
    }
    const onText = (text: string, editId: number) => {
        shown.current = text
        restyle(text, editId)
        // Deleting the mention, which goes as a whole, takes the pick off.
        if (value?.picked && !text.startsWith(prefix)) {
            clearPicked(session, channelId, name)
            setOptionText(session, channelId, name, text)
            return
        }
        setOptionText(session, channelId, name, text.slice(prefix.length))
    }
    return (
        <ChatInputNative
            ref={view => {
                native.current = view
                fieldRef(view ? handle : null)
            }}
            nativeID={nativeID}
            accessibilityLabel={`${name}, ${option.description}`}
            style={styles.input(size)}
            textColor={theme.colors.TEXT_DEFAULT}
            selectionColor={theme.colors.TEXT_BRAND}
            keyboardAppearance={theme.isDark ? 'dark' : 'light'}
            keyboardType="default"
            submitKeyType={submitKeyType}
            shouldShowCursor
            setNoExtractUI
            verticalInset={NO_INSET}
            onChangeContentSize={event => setSize(event.nativeEvent)}
            onBeginFocus={() => {
                focused.current = true
                setFocus(session, channelId, name)
            }}
            onEndBlur={() => {
                focused.current = false
            }}
            onSelectionOrTextChange={event => {
                const { text, start, editId } = event.nativeEvent
                if (text !== shown.current) onText(text, editId)
                if (focused.current)
                    setCursor(
                        session,
                        channelId,
                        Math.max(0, start - mentionText(value?.picked).length),
                    )
            }}
            onBackspaceEmpty={onBackspace}
            onRequestSend={onSubmit}
        />
    )
}

const styles = StyleSheet.create(theme => ({
    // As wide as its text, so a focused pill does not grow. Alone, as wide as an empty value box.
    input: (size: { width: number; height: number } | undefined) => ({
        width: Math.max(size?.width ?? 0, theme.space.PX_32),
        height: size?.height ?? theme.text['text-md/medium'].lineHeight,
        flexShrink: 1,
    }),
}))
