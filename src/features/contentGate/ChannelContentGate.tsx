import { View } from 'react-native'
import { useSharedValue } from 'react-native-reanimated'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'
import { HelpdeskArticle, helpArticleUrl } from '../../core/discord/helpdesk'
import { openLink } from '../../core/openLink'
import { useSession, useSessionStore } from '../../core/react'
import { Button } from '../../design/components/buttons/Button'
import { ButtonGroup } from '../../design/components/buttons/ButtonGroup'
import { Stack } from '../../design/components/layout/Stack'
import { Text } from '../../design/components/Text'
import { Icon } from '../../design/icons/Icon'
import { t } from '../../i18n'
import { channelsStore } from '../../stores/channels/channels'
import { agreeNsfw, agreeSpoiler, isGuildNsfw } from '../../stores/contentGates'
import { guildsStore } from '../../stores/guilds'
import { usersStore } from '../../stores/users'
import { ChannelTopic } from '../chat/details/ChannelTopic'
import { useChannelName } from '../names/names'
import { useChannelIcon } from '../servers/useChannelIcon'
import type { ReactNode } from 'react'
import type { ButtonVariant } from '../../design/components/buttons/buttonVariants'
import type { MessageKey } from '../../i18n'
import type { ContentGate } from '../../stores/contentGates'

/** Ours: the topic shows more lines than the details' before it is tapped. The reference cuts it at 3 with "See More". */
const SPOILER_TOPIC_LINE_CLAMP = 8
/** GatedContent BUTTON_GROUP_MAX_WIDTH. */
const BUTTON_GROUP_MAX_WIDTH = 400
/** The `{link}` placeholder of the underage descriptions, which holds the help article's link. */
const LINK_PLACEHOLDER = '{link}'

/** GatedContent: a title, an optional subtitle, a description, then the agree and disagree buttons, centred. */
function GatedContent({
    title,
    subtitle,
    description,
    agreement,
    onAgree,
    disagreementVariant = 'secondary',
    onDisagree,
}: {
    title: ReactNode
    subtitle?: ReactNode
    description: ReactNode
    /** Left out for a gate that can't be passed. */
    agreement?: string
    onAgree?: () => void
    disagreementVariant?: ButtonVariant
    onDisagree: () => void
}) {
    const { theme } = useUnistyles()
    const agree = agreement && onAgree && (
        <Button key="agree" grow text={agreement} onPress={onAgree} />
    )
    const disagree = (
        <Button
            key="disagree"
            grow
            variant={disagreementVariant}
            text={t('contentGate.goBack')}
            onPress={onDisagree}
        />
    )
    return (
        <Stack
            spacing={theme.space.PX_16}
            align="center"
            justify="center"
            style={styles.container}
        >
            <Stack align="center" style={styles.text}>
                {typeof title === 'string' ? (
                    <Text
                        variant="heading-xxl/semibold"
                        color="MOBILE_TEXT_HEADING_PRIMARY"
                        maxFontSizeMultiplier={2}
                        style={styles.centered}
                    >
                        {title}
                    </Text>
                ) : (
                    title
                )}
                {subtitle}
                <Text
                    variant="body-md/medium"
                    color="TEXT_MUTED"
                    maxFontSizeMultiplier={2}
                    style={styles.centered}
                >
                    {description}
                </Text>
            </Stack>
            <ButtonGroup style={styles.buttons}>
                {disagreementVariant === 'primary'
                    ? [disagree, agree]
                    : [agree, disagree]}
            </ButtonGroup>
        </Stack>
    )
}

/** An underage description: the text, with the help article's link in place of `{link}`. */
function UnderageDescription({
    text,
    link,
}: {
    text: MessageKey
    link: MessageKey
}) {
    const [before, after] = t(text).split(LINK_PLACEHOLDER)
    return (
        <>
            {before}
            <Text
                variant="body-md/medium"
                color="TEXT_LINK"
                accessibilityRole="link"
                onPress={() =>
                    void openLink(
                        helpArticleUrl(HelpdeskArticle.NSFW_AGE_GATING),
                    )
                }
            >
                {t(link)}
            </Text>
            {after}
        </>
    )
}

/**
 * GuildNSFW with useAgeGateVerifyContentForGuild, without age verification: Continue agrees for the whole server.
 * An account too young to see it (`nsfw_allowed` false) only gets Go Back.
 */
function NsfwGate({
    guildId,
    onBack,
}: {
    guildId: string
    onBack: () => void
}) {
    const session = useSession()
    const guildNsfw = useSessionStore(guildsStore, state =>
        isGuildNsfw(state.guilds[guildId]),
    )
    const underage = useSessionStore(
        usersStore,
        state => state.users[session.userId]?.nsfw_allowed === false,
    )
    if (underage)
        return (
            <GatedContent
                title={t(
                    guildNsfw
                        ? 'contentGate.underageServerTitle'
                        : 'contentGate.underageChannelTitle',
                )}
                description={
                    guildNsfw ? (
                        <UnderageDescription
                            text="contentGate.underageServerDescription"
                            link="contentGate.underageServerLink"
                        />
                    ) : (
                        <UnderageDescription
                            text="contentGate.underageChannelDescription"
                            link="contentGate.underageChannelLink"
                        />
                    )
                }
                disagreementVariant="primary"
                onDisagree={onBack}
            />
        )
    return (
        <GatedContent
            title={t(
                guildNsfw
                    ? 'contentGate.nsfwServerTitle'
                    : 'contentGate.nsfwChannelTitle',
            )}
            description={t(
                guildNsfw
                    ? 'contentGate.nsfwServerDescription'
                    : 'contentGate.nsfwChannelDescription',
            )}
            agreement={t('contentGate.continue')}
            onAgree={() => agreeNsfw(session, guildId)}
            onDisagree={onBack}
        />
    )
}

/** ChannelSpoiler's subtitle: the topic, as the channel details draw it, then a divider. */
function SpoilerTopic({
    channelId,
    topic,
    onBack,
}: {
    channelId: string
    topic: string
    onBack: () => void
}) {
    const height = useSharedValue<number | undefined>(undefined)
    return (
        <View style={styles.topic}>
            <ChannelTopic
                channelId={channelId}
                topic={topic}
                height={height}
                lineClamp={SPOILER_TOPIC_LINE_CLAMP}
                onReady={() => {}}
                onBack={onBack}
            />
            <View style={styles.divider} />
        </View>
    )
}

/** ChannelSpoiler: the spoiler channel's icon and name, its topic, and Continue to reveal it. */
function SpoilerGate({
    channelId,
    onBack,
}: {
    channelId: string
    onBack: () => void
}) {
    const session = useSession()
    const channel = useSessionStore(
        channelsStore,
        state => state.channels[channelId],
    )
    const name = useChannelName(channel)
    const icon = useChannelIcon(channel)
    const topic = channel?.topic?.trim() ? channel.topic : undefined
    return (
        <GatedContent
            title={
                channel ? (
                    <View style={styles.title}>
                        <Icon
                            name={icon}
                            size="lg"
                            color="MOBILE_TEXT_HEADING_PRIMARY"
                        />
                        <Text
                            variant="heading-xxl/semibold"
                            color="MOBILE_TEXT_HEADING_PRIMARY"
                            lineClamp={1}
                            maxFontSizeMultiplier={2}
                            style={styles.name}
                        >
                            {name}
                        </Text>
                    </View>
                ) : (
                    t('contentGate.spoilerTitle')
                )
            }
            subtitle={
                topic && (
                    <SpoilerTopic
                        channelId={channelId}
                        topic={topic}
                        onBack={onBack}
                    />
                )
            }
            description={t('contentGate.spoilerDescription')}
            agreement={t('contentGate.continue')}
            onAgree={() => agreeSpoiler(session, channelId)}
            onDisagree={onBack}
        />
    )
}

/**
 * renderChannelContentGate: what a gated channel shows instead of its messages. Go Back leaves the channel
 * (the reference's nsfwReturnToSafety picks a safe route instead).
 */
export function ChannelContentGate({
    gate,
    onBack,
}: {
    gate: ContentGate
    onBack: () => void
}) {
    return gate.kind === 'nsfw' ? (
        <NsfwGate guildId={gate.guildId} onBack={onBack} />
    ) : (
        <SpoilerGate
            key={gate.channelId}
            channelId={gate.channelId}
            onBack={onBack}
        />
    )
}

const styles = StyleSheet.create(theme => ({
    container: {
        flex: 1,
        padding: theme.space.PX_20,
        backgroundColor: theme.colors.BACKGROUND_BASE_LOW,
    },
    text: { alignSelf: 'stretch' },
    centered: { textAlign: 'center' },
    buttons: { width: '100%', maxWidth: BUTTON_GROUP_MAX_WIDTH },
    title: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.space.PX_4,
        flexShrink: 1,
    },
    name: { flexShrink: 1 },
    topic: { alignSelf: 'stretch' },
    divider: {
        height: 1,
        backgroundColor: theme.colors.BORDER_SUBTLE,
        marginVertical: theme.space.PX_16,
    },
}))
