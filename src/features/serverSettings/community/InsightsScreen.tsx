import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import {
    AnalyticsMetric,
    guildInsightsUrl,
} from '../../../core/discord/guildCommunity'
import { Permission } from '../../../core/discord/permissions'
import { openLink } from '../../../core/openLink'
import { ActivityIndicator } from '../../../design/components/ActivityIndicator'
import { SettingsScaffold } from '../../../design/components/layout/SettingsScaffold'
import { Text } from '../../../design/components/Text'
import { TableRow } from '../../../design/components/table/TableRow'
import { TableRowGroup } from '../../../design/components/table/TableRowGroup'
import { t } from '../../../i18n'
import { useSettingsGuild } from '../shared/useSettingsGuild'
import { useInsights } from './useInsights'
import type { MessageKey } from '../../../i18n'
import type { Insight } from './useInsights'

const CARDS: {
    metric: string
    title: MessageKey
    help?: MessageKey
    percent?: boolean
}[] = [
    {
        metric: AnalyticsMetric.VISITORS,
        title: 'serverSettings.community.visitors',
        help: 'serverSettings.community.visitorsHelp',
    },
    {
        metric: AnalyticsMetric.COMMUNICATORS,
        title: 'serverSettings.community.communicators',
        help: 'serverSettings.community.communicatorsHelp',
    },
    {
        metric: AnalyticsMetric.NEW_MEMBERS,
        title: 'serverSettings.community.newMembers',
    },
    {
        metric: AnalyticsMetric.PCT_RETAINED,
        title: 'serverSettings.community.retention',
        help: 'serverSettings.community.retentionHelp',
        percent: true,
    },
]

const formatChange = (change: number) =>
    `${change > 0 ? '+' : ''}${change.toFixed(1)}%`

/** GuildSettingsAnalyticsCard: a metric's latest week and its change against the week before. */
function InsightCard({
    title,
    help,
    insight,
    percent,
}: {
    title: string
    help?: string
    insight: Insight
    percent?: boolean
}) {
    return (
        <View style={styles.card}>
            <Text variant="text-sm/medium" color="TEXT_MUTED">
                {title}
            </Text>
            <Text variant="heading-xl/semibold" color="TEXT_STRONG">
                {`${Math.round(insight.value)}${percent ? '%' : ''}`}
            </Text>
            {insight.change !== undefined && (
                <Text
                    variant="text-sm/medium"
                    color={
                        insight.change < 0
                            ? 'TEXT_FEEDBACK_CRITICAL'
                            : 'TEXT_FEEDBACK_POSITIVE'
                    }
                >
                    {formatChange(insight.change)}
                </Text>
            )}
            {help && (
                <Text variant="text-xs/normal" color="TEXT_SUBTLE">
                    {help}
                </Text>
            )}
        </View>
    )
}

/**
 * GuildSettingsModalAnalytics: the weekly stat cards and a link to the web insights. Ours: the link is a plain
 * row, the reference's goes through a login handoff token.
 */
function Insights({ guildId }: { guildId: string }) {
    const { insights, failed } = useInsights(guildId)
    return (
        <SettingsScaffold title={t('serverSettings.community.insights')}>
            <Text variant="text-sm/medium" color="TEXT_MUTED">
                {t('serverSettings.community.insightsHosted')}
            </Text>
            <TableRowGroup>
                <TableRow
                    label={t('serverSettings.community.insightsWeb')}
                    arrow
                    onPress={() => openLink(guildInsightsUrl(guildId))}
                />
            </TableRowGroup>
            {failed ? (
                <Text variant="text-md/medium" color="TEXT_FEEDBACK_CRITICAL">
                    {t('serverSettings.saveError')}
                </Text>
            ) : insights ? (
                CARDS.map(({ metric, title, help, percent }) => {
                    const insight = insights[metric]
                    return (
                        insight && (
                            <InsightCard
                                key={metric}
                                title={t(title)}
                                help={help && t(help)}
                                insight={insight}
                                percent={percent}
                            />
                        )
                    )
                })
            ) : (
                <ActivityIndicator />
            )}
        </SettingsScaffold>
    )
}

export function InsightsScreen() {
    const guild = useSettingsGuild(Permission.VIEW_GUILD_ANALYTICS)
    return guild && <Insights guildId={guild.id} />
}

const styles = StyleSheet.create(theme => ({
    card: {
        padding: theme.space.PX_16,
        gap: theme.space.PX_4,
        borderRadius: theme.radii.md,
        backgroundColor: theme.colors.BACKGROUND_MOD_SUBTLE,
    },
}))
