import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { useSession } from '../../../core/react'
import {
    AlertActionButton,
    AlertActions,
    AlertModal,
} from '../../../design/components/modals/AlertModal'
import { openAlert } from '../../../design/components/modals/alertStore'
import {
    TableRadioGroup,
    TableRadioRow,
} from '../../../design/components/table/TableControlRows'
import { TableRowIcon } from '../../../design/components/table/TableRow'
import { t } from '../../../i18n'
import { chosenStatus } from '../../../stores/selfPresence'
import { setOnlineStatus } from '../../../stores/settings/settingsActions'
import { UNSET_FIXED64 } from '../../../stores/settings/settingsProto'
import { settingsStore } from '../../../stores/settings/settingsStore'
import { formatNumericDateTime } from '../../chat/timestamp'
import { ClearAtRow } from '../customStatus/ClearAfterSheet'
import { expiresAtMsOf, initialClearAfter } from '../customStatus/clearAfter'
import type { ImageSourcePropType } from 'react-native'
import type { SettableStatus } from '../../../core/discord/status'
import type { TableRowIconVariant } from '../../../design/components/table/TableRow'
import type { MessageKey } from '../../../i18n'

const ALERT_KEY = 'online-status'

/** useStatusRadioRowProps: each status's icon, tint and label, in the reference's order. */
const STATUS_ROWS: readonly {
    value: SettableStatus
    source: ImageSourcePropType
    variant: TableRowIconVariant
    label: MessageKey
}[] = [
    {
        value: 'online',
        source: require('./images/status-online.png'),
        variant: 'text-status-online',
        label: 'messages.status.online',
    },
    {
        value: 'idle',
        source: require('./images/status-idle.png'),
        variant: 'text-status-idle',
        label: 'messages.status.idle',
    },
    {
        value: 'dnd',
        source: require('./images/status-dnd.png'),
        variant: 'text-status-dnd',
        label: 'messages.status.dnd',
    },
    {
        value: 'invisible',
        source: require('./images/status-offline.png'),
        variant: 'text-status-offline',
        label: 'messages.status.invisible',
    },
]

/**
 * Opens the online status picker, like YouStatusRadioGroup, as an alert in the flow of the custom status one.
 * The "Clear at" row is our own. The reference only shows a saved expiry.
 */
export function openOnlineStatusAlert(): void {
    openAlert(ALERT_KEY, <OnlineStatusAlert />)
}

function OnlineStatusAlert() {
    const session = useSession()
    const [saved] = useState(() => session.get(settingsStore).getState())
    const [status, setStatus] = useState(() => chosenStatus(saved.status))
    const [clearAfter, setClearAfter] = useState(() =>
        initialClearAfter(saved.statusExpiresAtMs ?? UNSET_FIXED64),
    )
    const save = () =>
        setOnlineStatus(
            session,
            status,
            // Online is the status an expiry returns to, so it never expires.
            status === 'online' ? UNSET_FIXED64 : expiresAtMsOf(clearAfter),
        )
    return (
        <AlertModal
            title={t('userProfile.setOnlineStatus')}
            extraContent={
                <View style={styles.content}>
                    <StatusRadioGroup
                        value={status}
                        onChange={setStatus}
                        savedStatus={chosenStatus(saved.status)}
                        savedExpiresAtMs={saved.statusExpiresAtMs}
                    />
                    {status !== 'online' && (
                        <ClearAtRow
                            value={clearAfter}
                            onChange={setClearAfter}
                        />
                    )}
                </View>
            }
            actions={
                <AlertActions>
                    <AlertActionButton
                        text={t('userProfile.save')}
                        onPress={save}
                    />
                    <AlertActionButton
                        variant="secondary"
                        text={t('common.cancel')}
                    />
                </AlertActions>
            }
        />
    )
}

/** YouStatusRadioGroup: the saved status's row says when it ends. */
function StatusRadioGroup({
    value,
    onChange,
    savedStatus,
    savedExpiresAtMs,
}: {
    value: SettableStatus
    onChange: (value: SettableStatus) => void
    savedStatus: SettableStatus
    savedExpiresAtMs: string | undefined
}) {
    const expires = Number(savedExpiresAtMs ?? UNSET_FIXED64)
    const until =
        expires > 0
            ? t('userProfile.statusUntil', {
                  endTime: formatNumericDateTime(new Date(expires)),
              })
            : undefined
    return (
        <TableRadioGroup
            accessibilityLabel={t('userProfile.onlineStatus')}
            value={value}
            onChange={next => onChange(next as SettableStatus)}
            hasIcons
        >
            {STATUS_ROWS.map(row => (
                <TableRadioRow
                    key={row.value}
                    value={row.value}
                    label={t(row.label)}
                    subLabel={row.value === savedStatus ? until : undefined}
                    icon={
                        <TableRowIcon
                            source={row.source}
                            variant={row.variant}
                        />
                    }
                />
            ))}
        </TableRadioGroup>
    )
}

const styles = StyleSheet.create(theme => ({
    content: { gap: theme.space.PX_16 },
}))
