import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { snowflakeTimestamp } from '../../../../core/discord/snowflake'
import { Avatar } from '../../../../design/components/avatars/Avatar'
import { Card } from '../../../../design/components/layout/Card'
import { Text } from '../../../../design/components/Text'
import { Icon } from '../../../../design/icons/Icon'
import { systemSpans } from '../../../chat/system/format'
import { calendarTimestamp } from '../../../chat/timestamp'
import { useNameOf } from '../../../names/names'
import { AuditLogChanges } from './AuditLogChanges'
import { actionIcon, actionKind } from './auditLogActions'
import { auditLogTitle } from './auditLogText'
import type { IconName } from '../../../../design/icons/Icon'
import type { SemanticColor } from '../../../../design/tokens'
import type { AuditLogEntry } from '../../../../stores/auditLog'
import type { User } from '../../../../stores/users'
import type { AuditLogKind } from './auditLogActions'
import type { AuditDetail } from './changes/details'

const AVATAR_SIZE = 32
/** AuditLogActionIcon's corner badge of each kind, in place of its PNGs. */
const KIND_BADGES: Record<
    AuditLogKind,
    { icon: IconName; color: SemanticColor }
> = {
    create: { icon: 'PlusSmallIcon', color: 'ICON_FEEDBACK_POSITIVE' },
    update: { icon: 'PencilIcon', color: 'ICON_FEEDBACK_WARNING' },
    delete: { icon: 'XSmallIcon', color: 'ICON_FEEDBACK_CRITICAL' },
}

/** AuditLogActionIcon: the target type's icon, with a badge of whether it was made, changed or removed. */
function ActionIcon({ action }: { action: number }) {
    const badge = KIND_BADGES[actionKind(action)]
    return (
        <View style={styles.icon}>
            <Icon name={actionIcon(action)} color="INTERACTIVE_TEXT_DEFAULT" />
            <View style={styles.badge}>
                <Icon name={badge.icon} size="xxs" color={badge.color} />
            </View>
        </View>
    )
}

/**
 * AuditLog: one entry as a card of its action icon, who did it, the sentence and when. One with a reason or
 * changes opens them under it, its arrow turning down.
 */
export function AuditLogRow({
    guildId,
    entry,
    actor,
    target,
    channel,
    details,
    expanded,
    onToggle,
}: {
    guildId: string
    entry: AuditLogEntry
    actor: User | undefined
    target: string
    /** The channel the entry happened in, for messages, stages and voice statuses. */
    channel: string
    /** The entry's changes in words. */
    details: AuditDetail[]
    expanded: boolean
    onToggle: () => void
}) {
    const expandable = details.length > 0
    const nameOf = useNameOf(guildId)
    const title = auditLogTitle(entry)
    const spans = systemSpans({
        key: title.key,
        values: {
            user: nameOf(actor),
            target,
            channel,
            count: title.count ?? 0,
        },
    })
    return (
        <Card
            variant={expanded ? 'primary' : 'secondary'}
            border={expanded ? 'strong' : 'none'}
            // The same border width open or closed, so opening doesn't shift the content.
            style={!expanded && styles.idleBorder}
            onPress={expandable ? onToggle : undefined}
            accessibilityState={{ expanded }}
        >
            <View style={styles.row}>
                <ActionIcon action={entry.action_type} />
                {actor && <Avatar user={actor} size={AVATAR_SIZE} />}
                <View style={styles.title}>
                    <Text variant="body-md/medium" color="TEXT_DEFAULT">
                        {spans.map((span, index) =>
                            span.bold ? (
                                // biome-ignore lint/suspicious/noArrayIndexKey: the spans of a fixed message
                                <Text key={index} variant="body-md/semibold">
                                    {span.text}
                                </Text>
                            ) : (
                                span.text
                            ),
                        )}
                    </Text>
                    <Text variant="body-xs/medium" color="TEXT_MUTED">
                        {calendarTimestamp(
                            new Date(snowflakeTimestamp(entry.id)),
                        )}
                    </Text>
                </View>
                {expandable && (
                    <Icon
                        name="ChevronSmallRightIcon"
                        size="sm"
                        color="INTERACTIVE_TEXT_DEFAULT"
                        style={expanded && styles.turned}
                    />
                )}
            </View>
            {expanded && (
                <AuditLogChanges
                    details={details}
                    color={KIND_BADGES[actionKind(entry.action_type)].color}
                />
            )}
        </Card>
    )
}

const styles = StyleSheet.create(theme => ({
    idleBorder: { borderWidth: 1, borderColor: 'transparent' },
    row: { flexDirection: 'row', alignItems: 'center', gap: theme.space.PX_8 },
    icon: { width: 24, height: 24 },
    badge: {
        position: 'absolute',
        right: -2,
        bottom: -2,
        borderRadius: theme.radii.round,
        backgroundColor: theme.colors.BACKGROUND_SURFACE_HIGH,
    },
    title: { flex: 1, gap: theme.space.PX_4 },
    turned: { transform: [{ rotate: '90deg' }] },
}))
