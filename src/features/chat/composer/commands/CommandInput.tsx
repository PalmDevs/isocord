import { useEffect, useLayoutEffect, useRef } from 'react'
import { ScrollView, TextInput, View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'
import { CommandOptionType } from '../../../../core/discord/commands'
import { useSession } from '../../../../core/react'
import { RipplePressable } from '../../../../design/components/buttons/RipplePressable'
import { Text } from '../../../../design/components/Text'
import { t } from '../../../../i18n'
import { MAX_INPUT_HEIGHT } from '../ChatInput'
import { useComposer, useComposerState } from '../state/useComposer'
import { textInputField } from './commandField'
import {
    clearPicked,
    commandDraftStore,
    endCommand,
    hasValue,
    nextFocus,
    removeOption,
    setFocus,
    setOptionText,
    setQuery,
} from './commandStore'
import { hasCommandFile, removeCommandFile } from './files'
import { OptionPill } from './OptionPill'
import { useCommandDraft } from './useCommandDraft'
import { useCommandReady, useOptionErrors } from './useCommandReady'
import { fieldId, useEdgeKeys } from './useEdgeKeys'
import type { CommandField } from './commandField'
import type { CommandDraft } from './commandStore'

/** Backspace in the pills' fields, as TagListInput takes it: from the field after them, it goes into the last pill. */
function useBackspace(
    channelId: string,
    draft: CommandDraft,
    fields: Map<string | null, CommandField>,
) {
    const session = useSession()
    const composer = useComposer()
    const optionOf = (name: string) =>
        draft.command.options.find(option => option.name === name)
    // Straight to the field, not through the focus effect, so the keyboard stays on it.
    const focus = (name: string) => {
        setFocus(session, channelId, name)
        fields.get(name)?.focus()
    }
    // Nothing filled in: back to the typed command, as text.
    const toText = () => {
        if (Object.values(draft.values).some(hasValue)) return
        endCommand(session, channelId)
        composer.replaceRange(
            { location: 0, length: composer.getText().length },
            `/${draft.command.name}`,
        )
        composer.focus()
    }
    /** Backspace carried past a pill: into the one before, or with none, back to the text. */
    const before = (name: string) => {
        const previous = draft.shown[draft.shown.indexOf(name) - 1]
        if (previous) into(previous)
        else toText()
    }
    /**
     * Backspace carried into an attachment's pill, which has no field: its file comes off, then an optional pill
     * goes, else it carries on to the one before. The keyboard stays where it is.
     */
    const intoFile = (name: string) => {
        if (hasCommandFile(session, channelId, name))
            return removeCommandFile(session, channelId, name)
        if (!optionOf(name)?.required)
            return removeOption(session, channelId, name)
        before(name)
    }
    /** Backspace carried into a pill: it gets the keyboard, and loses its last character or its picked value. */
    const into = (name: string) => {
        if (optionOf(name)?.type === CommandOptionType.ATTACHMENT)
            return intoFile(name)
        focus(name)
        const value = draft.values[name]
        if (value?.text)
            setOptionText(session, channelId, name, value.text.slice(0, -1))
        else if (value?.picked) clearPicked(session, channelId, name)
    }
    /**
     * Removes the focused optional pill. The field that takes over (the pill with a field before it, else the one
     * after the pills, as removeOption picks) gets the keyboard first, while the removed field still holds it.
     * A removed TextInput is released: React Native still counts it as focused when a native field took over, and
     * its unmount blur would hide the keyboard (TextInput's layout effect cleanup, clearFocusFromJS).
     */
    const removeFocused = (name: string) => {
        const before = draft.shown
            .slice(0, Math.max(draft.shown.indexOf(name), 0))
            .reverse()
            .find(
                other => optionOf(other)?.type !== CommandOptionType.ATTACHMENT,
            )
        fields.get(before ?? null)?.focus()
        fields.get(name)?.release()
        removeOption(session, channelId, name)
    }
    /** In a pill's empty field: its picked value comes off, then an optional pill goes, else it goes into the one before. */
    const fromPill = (name: string) => {
        if (draft.values[name]?.picked)
            return clearPicked(session, channelId, name)
        if (!optionOf(name)?.required) return removeFocused(name)
        before(name)
    }
    /** In the empty field after the pills: it goes into the last pill. */
    const fromQuery = () => {
        const last = draft.shown[draft.shown.length - 1]
        if (last === undefined) return toText()
        into(last)
    }
    return { fromPill, fromQuery }
}

/**
 * Gives the focused field the keyboard as the focus moves. On mount it takes the keyboard from the text field under
 * the pills, which still has it. Without a keyboard up, that field lets go of the focus instead.
 */
function useFocusFollows(
    draft: CommandDraft,
    fields: Map<string | null, CommandField>,
) {
    const composer = useComposer()
    const keyboardOpen = useComposerState(state => state.keyboardOpen)
    const mounted = useRef(false)
    // biome-ignore lint/correctness/useExhaustiveDependencies: only a moved focus moves the keyboard
    useEffect(() => {
        const first = !mounted.current
        mounted.current = true
        if (first && !keyboardOpen) {
            composer.blur()
            return
        }
        fields.get(draft.focus)?.focus()
    }, [draft.focus, draft.refocus])
}

/** The emoji panel coming up takes the system keyboard from the focused field, which stays its target. */
function useKeyboardYields(
    draft: CommandDraft,
    fields: Map<string | null, CommandField>,
) {
    const panel = useComposerState(state => state.panel)
    // biome-ignore lint/correctness/useExhaustiveDependencies: only the panel opening moves the keyboard
    useEffect(() => {
        if (panel !== null) fields.get(draft.focus)?.hideKeyboard()
    }, [panel])
}

/** An attachment option taking the focus, for its file panel, takes it and the keyboard from the field that had it. */
function useFileFocusBlurs(
    draft: CommandDraft,
    fields: Map<string | null, CommandField>,
) {
    const file =
        draft.command.options.find(option => option.name === draft.focus)
            ?.type === CommandOptionType.ATTACHMENT
    // biome-ignore lint/correctness/useExhaustiveDependencies: only a moved focus moves the keyboard
    useEffect(() => {
        if (!file) return
        for (const field of fields.values()) if (field.isFocused()) field.blur()
    }, [draft.focus])
}

/**
 * Keeps the keyboard up as the command ends: the text field under the pills takes the focus before their fields go,
 * and a TextInput does not hide the keyboard as it unmounts. Not when the composer itself goes, with the command
 * still drafted.
 */
function useReleaseOnEnd(
    channelId: string,
    fields: Map<string | null, CommandField>,
) {
    const session = useSession()
    const composer = useComposer()
    // biome-ignore lint/correctness/useExhaustiveDependencies: runs as the pills unmount, before their fields do
    useLayoutEffect(
        () => () => {
            if (session.get(commandDraftStore).getState().drafts[channelId])
                return
            const typing = [...fields.values()].some(field => field.isFocused())
            for (const field of fields.values()) field.release()
            if (typing) composer.focus()
        },
        [],
    )
}

/**
 * The slash command being filled in, in the text field's place: `/name`, a pill for each option shown, a field to
 * search the options to add, and how many optional ones are left. Departs from the reference, which writes the
 * options inline as text in the native input.
 */
export function CommandInput({ channelId }: { channelId: string }) {
    const draft = useCommandDraft(channelId)
    if (!draft) return null
    return <Pills channelId={channelId} draft={draft} />
}

function Pills({
    channelId,
    draft,
}: {
    channelId: string
    draft: CommandDraft
}) {
    const session = useSession()
    const composer = useComposer()
    const { theme } = useUnistyles()
    const ready = useCommandReady(channelId)
    const errors = useOptionErrors(channelId, draft)
    // The fields by option name, null for the one after the pills. Not state: refs.
    const fields = useRef(new Map<string | null, CommandField>()).current
    const backspace = useBackspace(channelId, draft, fields)
    useEdgeKeys(draft, fields, {
        backspace: name =>
            name === null ? backspace.fromQuery() : backspace.fromPill(name),
    })
    useFocusFollows(draft, fields)
    useKeyboardYields(draft, fields)
    useFileFocusBlurs(draft, fields)
    useReleaseOnEnd(channelId, fields)
    const register = (name: string | null) => (field: CommandField | null) => {
        if (field) fields.set(name, field)
        else fields.delete(name)
    }
    // Enter moves to the next empty required option, then sends, which shows any problem left.
    const submit = () => {
        const next = nextFocus(draft)
        if (ready || next === null) return composer.send()
        setFocus(session, channelId, next)
    }
    const more = draft.command.options.filter(
        option => !option.required && !draft.shown.includes(option.name),
    ).length
    const returnKeyType = ready ? 'send' : 'next'
    return (
        <ScrollView
            keyboardShouldPersistTaps="always"
            style={styles.scroll}
            contentContainerStyle={styles.content}
        >
            <Text variant="text-md/semibold" style={styles.name}>
                /{draft.command.name}
            </Text>
            {draft.shown.map(name => {
                const option = draft.command.options.find(
                    other => other.name === name,
                )
                if (!option) return null
                return (
                    <OptionPill
                        key={name}
                        channelId={channelId}
                        option={option}
                        value={draft.values[name]}
                        cursor={draft.cursor}
                        focused={draft.focus === name}
                        invalid={draft.focus !== name && name in errors}
                        inputRef={register(name)}
                        nativeID={fieldId(name)}
                        returnKeyType={returnKeyType}
                        onSubmit={submit}
                        onBackspace={() => backspace.fromPill(name)}
                    />
                )
            })}
            <View style={styles.queryWrap}>
                <TextInput
                    ref={input =>
                        register(null)(input && textInputField(input))
                    }
                    nativeID={fieldId(null)}
                    value={draft.query}
                    accessibilityLabel={t('commands.options')}
                    autoCorrect={false}
                    autoCapitalize="none"
                    returnKeyType={returnKeyType}
                    submitBehavior="submit"
                    selectionColor={theme.colors.TEXT_BRAND}
                    onChangeText={text => setQuery(session, channelId, text)}
                    onFocus={() => setFocus(session, channelId, null)}
                    onKeyPress={event => {
                        if (
                            event.nativeEvent.key === 'Backspace' &&
                            !draft.query
                        )
                            backspace.fromQuery()
                    }}
                    onSubmitEditing={submit}
                    style={styles.query}
                />
            </View>
            {more > 0 && (
                <RipplePressable
                    accessibilityRole="button"
                    onPress={() => fields.get(null)?.focus()}
                    style={styles.more}
                >
                    <Text variant="text-sm/medium" color="TEXT_MUTED">
                        {t('commands.more', { count: more })}
                    </Text>
                </RipplePressable>
            )}
        </ScrollView>
    )
}

const styles = StyleSheet.create(theme => ({
    // The text field's cap: the pills scroll past it.
    scroll: { maxHeight: MAX_INPUT_HEIGHT, flexGrow: 0 },
    content: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: theme.space.PX_8,
        paddingVertical: theme.space.PX_4,
    },
    name: { paddingHorizontal: theme.space.PX_4 },
    queryWrap: { flexGrow: 1, minWidth: theme.space.PX_48 },
    query: {
        ...theme.text['text-md/medium'],
        lineHeight: undefined,
        minHeight: theme.space.PX_32,
        padding: 0,
        color: theme.colors.TEXT_DEFAULT,
    },
    more: {
        paddingHorizontal: theme.space.PX_4,
        paddingVertical: theme.space.PX_4,
        borderRadius: theme.radii.xs,
    },
}))
