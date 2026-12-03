import { SegmentedControl } from '../../../../design/components/inputs/SegmentedControl'
import { useSegmentedControlState } from '../../../../design/components/inputs/useSegmentedControlState'
import { t } from '../../../../i18n'
import { MatchMode } from './filters'
import type { MatchModeValue } from './filters'

const MODES = [MatchMode.ANY, MatchMode.ALL]

/** Match Some or Match All, as the forum's tag matching. */
export function MatchControl({
    value,
    onChange,
}: {
    value: MatchModeValue
    onChange: (mode: MatchModeValue) => void
}) {
    const state = useSegmentedControlState({
        items: [
            { id: MatchMode.ANY, label: t('forum.filter.matchSome') },
            { id: MatchMode.ALL, label: t('forum.filter.matchAll') },
        ],
        defaultIndex: MODES.indexOf(value),
        onSetActiveIndex: index => {
            const mode = MODES[index]
            if (mode) onChange(mode)
        },
    })
    return <SegmentedControl state={state} />
}
