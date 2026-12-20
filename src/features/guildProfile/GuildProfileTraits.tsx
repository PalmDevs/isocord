import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { MAX_GUILD_PROFILE_TRAITS } from '../../core/discord/guildProfile'
import { Emoji } from '../../design/components/Emoji'
import { Text } from '../../design/components/Text'
import {
    getUnicodeEmojiByName,
    getUnicodeEmojiBySurrogates,
    getUnicodeEmojis,
    loadUnicodeEmojis,
} from '../expressions/data/unicode'
import type {
    GuildProfile,
    GuildProfileTrait,
} from '../../core/discord/guildProfile'

/** TraitEmoji: the emoji is 16 square. */
const EMOJI_SIZE = 16

/** TraitEmoji: a custom emoji by id, a Unicode one by its name (buildGuildProfileTraitsFromServer's getEmoji). */
function TraitEmoji({ trait }: { trait: GuildProfileTrait }) {
    if (trait.emoji_id)
        return (
            <Emoji
                emoji={{
                    id: trait.emoji_id,
                    name: trait.emoji_name,
                    animated: trait.emoji_animated ?? false,
                }}
                size={EMOJI_SIZE}
            />
        )
    // A name ("fire"), or the emoji itself.
    const unicode = trait.emoji_name
        ? (getUnicodeEmojiByName(trait.emoji_name) ??
          getUnicodeEmojiBySurrogates(trait.emoji_name))
        : undefined
    return unicode ? (
        <Emoji emoji={unicode.surrogates} size={EMOJI_SIZE} />
    ) : null
}

/** GuildProfileTraits: the server's traits in their positions, as bordered pills. */
export function GuildProfileTraits({ profile }: { profile: GuildProfile }) {
    // The Unicode names load lazily; the emojis fill in when they arrive.
    const [unicodeReady, setUnicodeReady] = useState(
        getUnicodeEmojis() !== undefined,
    )
    useEffect(() => {
        if (!unicodeReady) loadUnicodeEmojis().then(() => setUnicodeReady(true))
    }, [unicodeReady])
    const traits = (profile.traits ?? [])
        .filter(
            trait =>
                trait.label &&
                (trait.position ?? 0) >= 0 &&
                (trait.position ?? 0) < MAX_GUILD_PROFILE_TRAITS,
        )
        .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
    if (traits.length === 0) return null
    return (
        <View style={styles.container}>
            {traits.map(trait => (
                <View key={trait.position} style={styles.trait}>
                    <TraitEmoji trait={trait} />
                    <Text variant="text-sm/medium" color="TEXT_DEFAULT">
                        {trait.label}
                    </Text>
                </View>
            ))}
        </View>
    )
}

const styles = StyleSheet.create(theme => ({
    container: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: theme.space.PX_8,
    },
    trait: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.space.PX_4,
        paddingHorizontal: theme.space.PX_8,
        paddingVertical: theme.space.PX_4,
        borderRadius: theme.radii.lg,
        borderWidth: 1,
        borderColor: theme.colors.BORDER_SUBTLE,
    },
}))
