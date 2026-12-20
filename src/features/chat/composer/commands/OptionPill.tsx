import { useRef } from 'react'
import { TextInput, View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'
import { CommandOptionType } from '../../../../core/discord/commands'
import { useSession, useSessionStore } from '../../../../core/react'
import { Avatar } from '../../../../design/components/avatars/Avatar'
import { RipplePressable } from '../../../../design/components/buttons/RipplePressable'
import { Text } from '../../../../design/components/Text'
import { t } from '../../../../i18n'
import { usersStore } from '../../../../stores/users'
import { hexColor } from '../../color'
import { textInputField } from './commandField'
import { setFocus, setOptionText } from './commandStore'
import { useCommandFile } from './files'
import { NativeOptionField } from './NativeOptionField'
import { parsesAsMessage } from './values'
import type { ReturnKeyTypeOptions } from 'react-native'
import type { CommandOption } from '../../../../stores/commandIndex'
import type { CommandField } from './commandField'
import type { OptionDraft, PickedValue } from './commandStore'

const PICKED_AVATAR_SIZE = 16

/** The options typed in the composer's native field: free text, and mentions, which it styles as it does in messages. */
const NATIVE_TYPES: ReadonlySet<number> = new Set([
    CommandOptionType.USER,
    CommandOptionType.ROLE,
    CommandOptionType.CHANNEL,
    CommandOptionType.MENTIONABLE,
])
const nativeField = (option: CommandOption) =>
    parsesAsMessage(option) || NATIVE_TYPES.has(option.type)

/** A picked person, role or channel as the composer writes mentions; a choice as its name. */
function PickedContent({ picked }: { picked: PickedValue }) {
    const user = useSessionStore(usersStore, state =>
        picked.kind === 'user' ? state.users[picked.id] : undefined,
    )
    switch (picked.kind) {
        case 'user':
            return (
                <View style={styles.mention}>
                    {user && <Avatar user={user} size={PICKED_AVATAR_SIZE} />}
                    <Text
                        variant="body-md/medium"
                        color="MENTION_FOREGROUND"
                        lineClamp={1}
                    >
                        @{picked.name}
                    </Text>
                </View>
            )
        case 'role':
            return (
                <View style={styles.mention}>
                    <Text
                        variant="body-md/medium"
                        color="MENTION_FOREGROUND"
                        lineClamp={1}
                        style={
                            picked.color
                                ? { color: hexColor(picked.color) }
                                : null
                        }
                    >
                        @{picked.name}
                    </Text>
                </View>
            )
        case 'channel':
            return (
                <View style={styles.mention}>
                    <Text
                        variant="body-md/medium"
                        color="MENTION_FOREGROUND"
                        lineClamp={1}
                    >
                        #{picked.name}
                    </Text>
                </View>
            )
        case 'choice':
            return (
                <Text variant="body-md/medium" lineClamp={1}>
                    {picked.name}
                </Text>
            )
    }
}

/** An attachment option's value: the file picked, or the prompt to pick one. Focused while its panel shows. */
function FileValue({
    channelId,
    option,
    focused,
}: {
    channelId: string
    option: string
    focused: boolean
}) {
    const file = useCommandFile(channelId, option)
    return (
        <View style={styles.value(focused)}>
            <Text
                variant="body-md/medium"
                color={file ? 'TEXT_DEFAULT' : 'TEXT_MUTED'}
                lineClamp={1}
            >
                {file?.filename ?? t('commands.chooseFile')}
            </Text>
        </View>
    )
}

export interface OptionPillProps {
    channelId: string
    option: CommandOption
    value: OptionDraft | undefined
    /** The caret in the focused option's text (CommandDraft.cursor). */
    cursor: number | null
    focused: boolean
    invalid: boolean
    inputRef: (field: CommandField | null) => void
    /** The field's `nativeID`, which hardware keys are heard by (useEdgeKeys). */
    nativeID: string
    returnKeyType: ReturnKeyTypeOptions
    onSubmit: () => void
    /** Backspace in the empty field. */
    onBackspace: () => void
}

/**
 * An option of the command being filled in: its name, then its value. The value is typed in the pill's own field,
 * or is what was picked from the suggestions. The field stays mounted beside a picked value, so moving between
 * pills keeps the keyboard up. While the pill is focused it searches the suggestions, and only a new pick replaces
 * the value.
 */
export function OptionPill({
    channelId,
    option,
    value,
    cursor,
    focused,
    invalid,
    inputRef,
    nativeID,
    returnKeyType,
    onSubmit,
    onBackspace,
}: OptionPillProps) {
    const session = useSession()
    const { theme } = useUnistyles()
    const { name } = option
    const picked = value?.picked
    const field = useRef<CommandField | null>(null)
    const register = (handle: CommandField | null) => {
        field.current = handle
        inputRef(handle)
    }
    const attachment = option.type === CommandOptionType.ATTACHMENT
    // The whole pill takes the tap. An attachment's focus shows its file panel.
    const press = () => {
        if (attachment) return setFocus(session, channelId, name)
        field.current?.focus()
    }
    return (
        <RipplePressable
            accessibilityRole="button"
            accessibilityLabel={`${name}, ${option.description}`}
            onPress={press}
            style={styles.pill(invalid)}
        >
            <Text
                variant="body-sm/medium"
                color="TEXT_MUTED"
                style={styles.label}
            >
                {name}
            </Text>
            {attachment ? (
                <FileValue
                    channelId={channelId}
                    option={name}
                    focused={focused}
                />
            ) : nativeField(option) ? (
                <View style={styles.value(focused)}>
                    <NativeOptionField
                        channelId={channelId}
                        option={option}
                        value={value}
                        cursor={focused ? cursor : null}
                        nativeID={nativeID}
                        submitKeyType={
                            returnKeyType === 'send' ? 'send' : 'next'
                        }
                        fieldRef={register}
                        onSubmit={onSubmit}
                        onBackspace={onBackspace}
                    />
                </View>
            ) : (
                <View style={styles.value(focused)}>
                    {/* Typed after a picked value, the text searches for another; a new pick replaces it. */}
                    {picked && <PickedContent picked={picked} />}
                    <TextInput
                        ref={input => register(input && textInputField(input))}
                        nativeID={nativeID}
                        value={value?.text ?? ''}
                        accessibilityLabel={`${name}, ${option.description}`}
                        autoCorrect={option.type === CommandOptionType.STRING}
                        keyboardType={
                            option.type === CommandOptionType.INTEGER ||
                            option.type === CommandOptionType.NUMBER
                                ? 'numbers-and-punctuation'
                                : 'default'
                        }
                        returnKeyType={returnKeyType}
                        submitBehavior="submit"
                        selectionColor={theme.colors.TEXT_BRAND}
                        onChangeText={text =>
                            setOptionText(session, channelId, name, text)
                        }
                        onFocus={() => setFocus(session, channelId, name)}
                        onKeyPress={event => {
                            if (
                                event.nativeEvent.key === 'Backspace' &&
                                !value?.text
                            )
                                onBackspace()
                        }}
                        onSubmitEditing={onSubmit}
                        style={styles.input(!!picked)}
                    />
                </View>
            )}
        </RipplePressable>
    )
}

const styles = StyleSheet.create(theme => ({
    // A problem outlines the whole pill. The border is always there, so it does not move the pill's content.
    pill: (invalid: boolean) => ({
        flexDirection: 'row',
        alignItems: 'center',
        maxWidth: '100%',
        overflow: 'hidden',
        borderRadius: theme.radii.xs,
        borderWidth: 1,
        borderColor: invalid
            ? theme.colors.INPUT_BORDER_ERROR_DEFAULT
            : 'transparent',
        backgroundColor: theme.colors.BACKGROUND_MOD_SUBTLE,
    }),
    label: { paddingHorizontal: theme.space.PX_8 },
    value: (focused: boolean) => ({
        flexShrink: 1,
        flexDirection: 'row',
        alignItems: 'center',
        minWidth: theme.space.PX_48,
        justifyContent: 'center',
        minHeight: theme.space.PX_32,
        paddingHorizontal: theme.space.PX_8,
        borderRadius: theme.radii.xs,
        borderWidth: 1,
        borderColor: focused
            ? theme.colors.INPUT_BORDER_ACTIVE
            : theme.colors.BORDER_SUBTLE,
        backgroundColor: theme.colors.BACKGROUND_BASE_LOWER,
    }),
    mention: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.space.PX_4,
        paddingHorizontal: theme.space.PX_4,
        borderRadius: theme.radii.xs,
        backgroundColor: theme.colors.MENTION_BACKGROUND,
    },
    // Sized by what is typed, focused or not, so focusing a pill never wraps the row. Alone, as wide as an empty
    // value box. After a picked value, a sliver, so a tap can focus it (a field without width may not take focus).
    input: (picked: boolean) => ({
        ...theme.text['body-md/medium'],
        lineHeight: undefined,
        padding: 0,
        color: theme.colors.TEXT_DEFAULT,
        flexShrink: 1,
        minWidth: picked ? theme.space.PX_4 : theme.space.PX_32,
        marginLeft: picked ? theme.space.PX_4 : 0,
    }),
}))
