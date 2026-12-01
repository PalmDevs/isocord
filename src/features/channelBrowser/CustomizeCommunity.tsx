import { useEffect } from 'react'
import { ScrollView, View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { useSession, useSessionStore } from '../../core/react'
import { ActivityIndicator } from '../../design/components/ActivityIndicator'
import { Text } from '../../design/components/Text'
import { t } from '../../i18n'
import {
    enabledPrompts,
    guildOnboardingStore,
} from '../../stores/guildOnboarding'
import { fetchOnboarding, selectOption } from './onboarding'
import { PromptOptions, PromptTitle } from './PromptOptions'
import type { OnboardingPrompt } from '../../stores/guildOnboarding'
import type { Guild } from '../../stores/guilds'

/** emptyContainer's height, which centres the empty message. */
const EMPTY_HEIGHT = 400

/** A question of the Customize tab. A required one keeps its last answer. */
function Prompt({
    guild,
    prompt,
    responses,
}: {
    guild: Guild
    prompt: OnboardingPrompt
    responses: readonly string[]
}) {
    const session = useSession()
    const picked = prompt.options.filter(option =>
        responses.includes(option.id),
    )
    return (
        <PromptOptions
            title={<PromptTitle prompt={prompt} />}
            prompt={prompt}
            responses={responses}
            onAnswer={(option, selected) => {
                if (!selected && prompt.required && picked.length === 1) return
                selectOption(session, guild, prompt, option, selected)
            }}
        />
    )
}

/** EmptyCustomizeCommunity: no questions, and a link to the channel browser. */
function EmptyCustomize({ onBrowse }: { onBrowse: () => void }) {
    const [before, after] = t('channelsAndRoles.emptyBody').split('{link}')
    return (
        <View style={styles.empty}>
            <Text
                variant="heading-lg/semibold"
                color="MOBILE_TEXT_HEADING_PRIMARY"
                style={styles.emptyTitle}
            >
                {t('channelsAndRoles.empty')}
            </Text>
            <Text variant="text-sm/medium" color="TEXT_SUBTLE">
                {before}
                <Text
                    variant="text-sm/medium"
                    color="TEXT_LINK"
                    accessibilityRole="link"
                    onPress={onBrowse}
                >
                    {t('channelBrowser.title')}
                </Text>
                {after}
            </Text>
        </View>
    )
}

/**
 * CustomizeCommunity, the Customize tab of Channels & Roles: the server's onboarding questions. An answer gives its
 * channels and roles. The "new" badges and the connections prompt are not built.
 */
export function CustomizeCommunity({
    guild,
    onBrowse,
}: {
    guild: Guild
    onBrowse: () => void
}) {
    const session = useSession()
    const onboarding = useSessionStore(
        guildOnboardingStore,
        state => state.byGuild[guild.id],
    )
    useEffect(() => {
        void fetchOnboarding(session, guild.id)
    }, [session, guild.id])
    if (!onboarding)
        return (
            <View style={styles.loading}>
                <ActivityIndicator />
            </View>
        )
    const prompts = enabledPrompts(onboarding)
    return (
        <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.content}
        >
            {prompts.length === 0 ? (
                <EmptyCustomize onBrowse={onBrowse} />
            ) : (
                <>
                    <View>
                        <Text
                            variant="text-md/medium"
                            color="MOBILE_TEXT_HEADING_PRIMARY"
                        >
                            {t('channelsAndRoles.questions')}
                        </Text>
                        <Text variant="text-xs/medium" color="TEXT_MUTED">
                            {t('channelsAndRoles.questionsHelp')}
                        </Text>
                    </View>
                    {prompts.map(prompt => (
                        <Prompt
                            key={prompt.id}
                            guild={guild}
                            prompt={prompt}
                            responses={onboarding.responses}
                        />
                    ))}
                </>
            )}
        </ScrollView>
    )
}

const styles = StyleSheet.create((theme, runtime) => ({
    scroll: { flex: 1 },
    content: {
        gap: theme.space.PX_24,
        paddingTop: theme.space.PX_16,
        paddingHorizontal: theme.space.PX_16,
        paddingBottom: runtime.insets.bottom + theme.space.PX_16,
    },
    loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    empty: {
        minHeight: EMPTY_HEIGHT,
        alignItems: 'center',
        justifyContent: 'center',
    },
    emptyTitle: { marginBottom: theme.space.PX_4 },
}))
