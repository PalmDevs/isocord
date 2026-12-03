import { useEffect, useState } from 'react'
import { Endpoint } from '../../../core/api/paths'
import {
    ANALYTICS_INTERVAL_WEEKLY,
    ANALYTICS_RANGE_DAYS,
    AnalyticsMetric,
} from '../../../core/discord/guildCommunity'
import { logger } from '../../../core/log'
import { useSession } from '../../../core/react'

const log = logger('ServerSettings')
const MS_PER_DAY = 86_400_000

/** One week of a metric, with the change against the week before in percent (GuildSettingsAnalyticsStore). */
export interface Insight {
    value: number
    change: number | undefined
}

export type Insights = Partial<Record<string, Insight>>

type Interval = Record<string, number>

/** The latest two intervals of a response, where `metric` is set. */
function insightOf(intervals: Interval[], metric: string): Insight | undefined {
    const [latest, previous] = intervals.filter(
        interval => interval[metric] != null,
    )
    const value = latest?.[metric]
    if (value === undefined) return undefined
    const before = previous?.[metric]
    return {
        value,
        change: before ? (100 * (value - before)) / before : undefined,
    }
}

/** GuildSettingsAnalyticsActionCreators: loads the engagement, growth and retention overviews of the server. */
export function useInsights(guildId: string) {
    const session = useSession()
    const [insights, setInsights] = useState<Insights>()
    const [failed, setFailed] = useState(false)
    useEffect(() => {
        const end = new Date()
        const query = {
            start: new Date(
                end.getTime() - ANALYTICS_RANGE_DAYS * MS_PER_DAY,
            ).toISOString(),
            end: end.toISOString(),
            interval: ANALYTICS_INTERVAL_WEEKLY,
        }
        const get = (path: string) =>
            session.rest.get<Interval[]>(path, { query })
        Promise.all([
            get(Endpoint.guildAnalyticsEngagement(guildId)),
            get(Endpoint.guildAnalyticsGrowth(guildId)),
            get(Endpoint.guildAnalyticsRetention(guildId)),
        ])
            .then(responses => {
                const intervals = responses.flat()
                setInsights(
                    Object.fromEntries(
                        Object.values(AnalyticsMetric).map(metric => [
                            metric,
                            insightOf(intervals, metric),
                        ]),
                    ),
                )
            })
            .catch(error => {
                log.warn('Could not load the server insights', error)
                setFailed(true)
            })
    }, [session, guildId])
    return { insights, failed }
}
