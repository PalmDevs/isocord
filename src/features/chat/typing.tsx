import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { useShallow } from 'zustand/react/shallow'
import { TypingSuggestion } from '../../core/discord/typingIndicatorStyle'
import { useSession, useSessionStore } from '../../core/react'
import { RipplePressable } from '../../design/components/buttons/RipplePressable'
import { Text } from '../../design/components/Text'
import { t } from '../../i18n'
import { channelsStore } from '../../stores/channels/channels'
import { guildsStore } from '../../stores/guilds'
import { membersStore } from '../../stores/members'
import { friendNickname, relationshipsStore } from '../../stores/relationships'
import { displayName, usersStore } from '../../stores/users'
import { useFriendNicknamesInServers } from '../names/friendNicknames'
import { authorStyle } from './author'
import { hexColor } from './color'
import { openUserProfile } from './headerActions'
import type { SemanticColor, TextVariant } from '../../design/tokens'
import type { MessageKey } from '../../i18n'
import type { Guild } from '../../stores/guilds'
import type { Member } from '../../stores/members'

/** getCustomTypingIndicatorSuggestionWithNameMessage: a lone typer's verb. Others say "is typing...". */
const SUGGESTION_KEYS: Partial<Record<number, MessageKey>> = {
    [TypingSuggestion.YAPPING]: 'typing.suggestion.yapping',
    [TypingSuggestion.VENTING]: 'typing.suggestion.venting',
    [TypingSuggestion.OVERSHARING]: 'typing.suggestion.oversharing',
    [TypingSuggestion.BARKING]: 'typing.suggestion.barking',
    [TypingSuggestion.BABBLING]: 'typing.suggestion.babbling',
    [TypingSuggestion.DAYDREAMING]: 'typing.suggestion.daydreaming',
    [TypingSuggestion.MEOWING]: 'typing.suggestion.meowing',
    [TypingSuggestion.PURRING]: 'typing.suggestion.purring',
    [TypingSuggestion.CHIRPING]: 'typing.suggestion.chirping',
    [TypingSuggestion.KEYSMASHING]: 'typing.suggestion.keysmashing',
    [TypingSuggestion.THINKING]: 'typing.suggestion.thinking',
    [TypingSuggestion.SQUEAKING]: 'typing.suggestion.squeaking',
}

/** The placeholders of the typing messages, one per named typer. */
const PLACEHOLDERS = ['a', 'b', 'c']

interface Typer {
    id: string
    name: string
    member: Member | undefined
}

interface TextStyle {
    variant: TextVariant
    color: SemanticColor
    maxFontSizeMultiplier?: number
}

/**
 * useTypingText: "<a> is typing...", up to three names, then "Several people are typing...". Names are the
 * server nickname, the friend nickname or the display name (NicknameUtils.getName), in bold like the reference's
 * `$b`, and in their role colour. Users the client doesn't know are left out, as useTypingUserIds does.
 * A lone typer's `suggestion` (their typing indicator style's verb) replaces "is typing".
 * Each part is its own text, so a name can take a gradient and, when `pressable`, open the profile.
 */
export function TypingText({
    channelId,
    userIds,
    variant,
    boldVariant,
    color,
    suggestion,
    maxFontSizeMultiplier,
    pressable = false,
}: TextStyle & {
    channelId: string
    userIds: readonly string[]
    boldVariant: TextVariant
    suggestion?: number
    /** Names open the user's profile. */
    pressable?: boolean
}) {
    const guildId = useSessionStore(
        channelsStore,
        state => state.channels[channelId]?.guild_id,
    )
    const guild = useSessionStore(guildsStore, state =>
        guildId ? state.guilds[guildId] : undefined,
    )
    // Arrays of strings and records, per typer: a user or member elsewhere changing re-renders nothing.
    const displayNames = useSessionStore(
        usersStore,
        useShallow(state =>
            userIds.map(id => {
                const user = state.users[id]
                return user ? displayName(user) : undefined
            }),
        ),
    )
    const members = useSessionStore(
        membersStore,
        useShallow(state =>
            userIds.map(id =>
                guildId ? state.members[guildId]?.[id] : undefined,
            ),
        ),
    )
    const inServers = useFriendNicknamesInServers()
    const friendNicks = useSessionStore(
        relationshipsStore,
        useShallow(state =>
            userIds.map(id =>
                friendNickname(state.byId, id, guildId, inServers),
            ),
        ),
    )
    const typers = displayNames.flatMap((name, index): Typer[] => {
        const id = userIds[index]
        if (name === undefined || id === undefined) return []
        const member = members[index]
        return [
            { id, name: member?.nick ?? friendNicks[index] ?? name, member },
        ]
    })
    const [a, b, c, d] = typers
    if (a === undefined) return null
    const key =
        b === undefined
            ? (SUGGESTION_KEYS[suggestion ?? TypingSuggestion.UNSPECIFIED] ??
              'typing.one')
            : c === undefined
              ? 'typing.two'
              : d === undefined
                ? 'typing.three'
                : 'typing.several'
    const parts = t(key).split(/\{(\w+)\}/)
    const text = { variant, color, maxFontSizeMultiplier }

    return (
        <View style={styles.row}>
            {parts.map((part, index) => {
                // Odd parts are the placeholders the split captured.
                if (index % 2 === 1) {
                    const typer = typers[PLACEHOLDERS.indexOf(part)]
                    return (
                        typer && (
                            <TypingName
                                key={typer.id}
                                typer={typer}
                                guild={guild}
                                channelId={channelId}
                                pressable={pressable}
                                {...text}
                                variant={boldVariant}
                            />
                        )
                    )
                }
                return part === '' ? null : (
                    <Text
                        // biome-ignore lint/suspicious/noArrayIndexKey: the parts of a fixed message
                        key={index}
                        {...text}
                        lineClamp={1}
                        // Only "Several people are typing..." has no name to give way.
                        style={parts.length === 1 && styles.shrink}
                    >
                        {part}
                    </Text>
                )
            })}
        </View>
    )
}

/** A typer's name in their role colour or gradient. The part of the line that shrinks. */
function TypingName({
    typer,
    guild,
    channelId,
    pressable,
    variant,
    color,
    maxFontSizeMultiplier,
}: TextStyle & {
    typer: Typer
    guild: Guild | undefined
    channelId: string
    pressable: boolean
}) {
    const session = useSession()
    const role = authorStyle(guild, typer.member)
    const name = (
        <Text
            variant={variant}
            color={color}
            maxFontSizeMultiplier={maxFontSizeMultiplier}
            lineClamp={1}
            gradientColors={role.colors}
            style={[
                styles.shrink,
                role.color !== undefined && { color: hexColor(role.color) },
            ]}
        >
            {typer.name}
        </Text>
    )
    if (!pressable) return name
    return (
        <RipplePressable
            accessibilityRole="button"
            onPress={() =>
                openUserProfile(session, typer.id, guild?.id, channelId)
            }
            style={styles.shrink}
        >
            {name}
        </RipplePressable>
    )
}

const styles = StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', flexShrink: 1 },
    shrink: { flexShrink: 1 },
})
