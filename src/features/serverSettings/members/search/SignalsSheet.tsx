import { TableCheckboxRow } from '../../../../design/components/table/TableControlRows'
import { TableRowIcon } from '../../../../design/components/table/TableRow'
import { TableRowGroup } from '../../../../design/components/table/TableRowGroup'
import { t } from '../../../../i18n'
import { FilterSheet, useFilters } from './FilterSheet'
import { Signal } from './filters'
import { MatchControl } from './MatchControl'
import type { IconName } from '../../../../design/icons/Icon'
import type { MessageKey } from '../../../../i18n'
import type { FilterStore } from './filterStore'
import type { SignalValue } from './filters'

const SIGNAL_ICONS: Record<SignalValue, IconName> = {
    [Signal.UNUSUAL_DMS]: 'ChatWarningIcon',
    [Signal.TIMED_OUT]: 'ClockWarningIcon',
    [Signal.UNUSUAL_ACCOUNT]: 'WarningIcon',
    [Signal.QUARANTINED]: 'ShieldIcon',
}

export const SIGNAL_LABELS: Record<SignalValue, MessageKey> = {
    [Signal.UNUSUAL_DMS]: 'serverSettings.members.signalUnusualDms',
    [Signal.TIMED_OUT]: 'serverSettings.members.signalTimedOut',
    [Signal.UNUSUAL_ACCOUNT]: 'serverSettings.members.signalUnusualAccount',
    [Signal.QUARANTINED]: 'serverSettings.members.signalQuarantined',
}

/** Signals: the safety signals to look for, any or all of them. */
export function SignalsSheet({ store }: { store: FilterStore }) {
    const { signals, signalsMatch } = useFilters(store)
    const { update } = store.getState()
    return (
        <FilterSheet
            title={t('serverSettings.members.signals')}
            onClear={signals.length ? () => update({ signals: [] }) : undefined}
        >
            <MatchControl
                value={signalsMatch}
                onChange={signalsMatch => update({ signalsMatch })}
            />
            <TableRowGroup hasIcons>
                {Object.values(Signal).map(signal => (
                    <TableCheckboxRow
                        key={signal}
                        label={t(SIGNAL_LABELS[signal])}
                        icon={<TableRowIcon name={SIGNAL_ICONS[signal]} />}
                        checked={signals.includes(signal)}
                        onPress={checked =>
                            update({
                                signals: checked
                                    ? [...signals, signal]
                                    : signals.filter(other => other !== signal),
                            })
                        }
                    />
                ))}
            </TableRowGroup>
        </FilterSheet>
    )
}
