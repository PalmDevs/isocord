import { t } from '../../../i18n'

/** "{count} slots available", from the reference's plural. */
export function slotsLabel(left: number) {
    if (left <= 0) return t('serverSettings.expression.slots.zero')
    return t(
        left === 1
            ? 'serverSettings.expression.slots.one'
            : 'serverSettings.expression.slots.other',
        { count: left },
    )
}
