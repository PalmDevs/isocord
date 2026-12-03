import { JoinSourceType } from '../../../../core/discord/memberSearch'
import { t } from '../../../../i18n'
import type { IconName } from '../../../../design/icons/Icon'
import type { MessageKey } from '../../../../i18n'

/** MemberSafetySupplementalUtils.getJoinSourceTypeLabel, by JoinSourceType. */
const JOIN_SOURCE_LABELS: Partial<Record<number, MessageKey>> = {
    [JoinSourceType.BOT]: 'serverSettings.members.joinBot',
    [JoinSourceType.INTEGRATION]: 'serverSettings.members.joinIntegration',
    [JoinSourceType.DISCOVERY]: 'serverSettings.members.joinDiscovery',
    [JoinSourceType.HUB]: 'serverSettings.members.joinHub',
    [JoinSourceType.INVITE]: 'serverSettings.members.joinInvite',
    [JoinSourceType.VANITY_URL]: 'serverSettings.members.joinVanity',
    [JoinSourceType.MANUAL_MEMBER_VERIFICATION]:
        'serverSettings.members.joinManual',
    [JoinSourceType.SOCIAL_LAYER_INTEGRATION_LINKED_CHANNEL]:
        'serverSettings.members.joinLinkedChannel',
}

/** The Other Join Methods of the filter: every way but an invite, which is picked by its code. */
export const OTHER_JOIN_SOURCES = [
    JoinSourceType.DISCOVERY,
    JoinSourceType.VANITY_URL,
    JoinSourceType.BOT,
    JoinSourceType.HUB,
    JoinSourceType.MANUAL_MEMBER_VERIFICATION,
    JoinSourceType.SOCIAL_LAYER_INTEGRATION_LINKED_CHANNEL,
    JoinSourceType.INTEGRATION,
]

/** getJoinSourceTypeLabel: the name of a join method, Unknown when there is none. */
export const joinSourceLabel = (source?: number | null) =>
    t(
        (source != null && JOIN_SOURCE_LABELS[source]) ||
            'serverSettings.members.joinUnknown',
    )

/** The icon of each join method's row. */
export const JOIN_SOURCE_ICONS: Partial<Record<number, IconName>> = {
    [JoinSourceType.BOT]: 'RobotIcon',
    [JoinSourceType.INTEGRATION]: 'PuzzlePieceIcon',
    [JoinSourceType.DISCOVERY]: 'CompassIcon',
    [JoinSourceType.HUB]: 'HubIcon',
    [JoinSourceType.INVITE]: 'LinkIcon',
    [JoinSourceType.VANITY_URL]: 'GlobeEarthIcon',
    [JoinSourceType.MANUAL_MEMBER_VERIFICATION]: 'UserCheckIcon',
    [JoinSourceType.SOCIAL_LAYER_INTEGRATION_LINKED_CHANNEL]: 'LinkPlusIcon',
}
