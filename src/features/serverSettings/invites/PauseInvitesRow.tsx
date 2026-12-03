import { GuildFeature } from '../../../core/discord/guild'
import { HelpdeskArticle, helpArticleUrl } from '../../../core/discord/helpdesk'
import { openLink } from '../../../core/openLink'
import { openActionSheet } from '../../../design/components/sheets/sheetStore'
import { Text } from '../../../design/components/Text'
import { TableCheckboxRow } from '../../../design/components/table/TableControlRows'
import { TableRowGroup } from '../../../design/components/table/TableRowGroup'
import { t } from '../../../i18n'
import { systemSpans } from '../../chat/system/format'
import { isPaused } from './incidents'
import { SecurityActionsSheet } from './SecurityActionsSheet'
import type { Guild } from '../../../stores/guilds'

const ARTICLE_URL = helpArticleUrl(HelpdeskArticle.INVITE_DISABLED)

/** The hint under the row: paused, or what pausing does with its Learn More link. */
function PauseHint({ paused }: { paused: boolean }) {
    if (paused)
        return (
            <Text variant="text-xs/medium" color="TEXT_SUBTLE">
                {t('serverSettings.invites.paused')}
            </Text>
        )
    const spans = systemSpans({
        key: 'serverSettings.invites.pauseHint',
        values: { helpArticleUrl: { url: ARTICLE_URL } },
    })
    return (
        <Text variant="text-xs/medium" color="TEXT_SUBTLE">
            {spans.map(span =>
                span.link ? (
                    <Text
                        key={span.text}
                        variant="text-xs/medium"
                        color="TEXT_LINK"
                        onPress={() => void openLink(ARTICLE_URL)}
                    >
                        {span.text}
                    </Text>
                ) : (
                    span.text
                ),
            )}
        </Text>
    )
}

/**
 * InvitesDisabledRow: whether invites are paused, for good (INVITES_DISABLED) or until a time. A tap opens the
 * security actions to change it.
 */
export function PauseInvitesRow({ guild }: { guild: Guild }) {
    const paused =
        (guild.features?.includes(GuildFeature.INVITES_DISABLED) ?? false) ||
        isPaused(guild.incidentsData?.invites_disabled_until)
    return (
        <TableRowGroup>
            <TableCheckboxRow
                label={t('serverSettings.invites.pause')}
                subLabel={<PauseHint paused={paused} />}
                checked={paused}
                onPress={() =>
                    openActionSheet(
                        'server-settings-security-actions',
                        <SecurityActionsSheet guild={guild} />,
                    )
                }
            />
        </TableRowGroup>
    )
}
