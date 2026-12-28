import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { useStore } from 'zustand'
import { createStore } from 'zustand/vanilla'
import { accountsStore, switchAccount } from '../../core/accounts'
import { useSession } from '../../core/react'
import { Avatar } from '../../design/components/avatars/Avatar'
import {
    ActionSheet,
    BottomSheetTitleHeader,
} from '../../design/components/sheets/Sheet'
import {
    hideActionSheet,
    openActionSheet,
} from '../../design/components/sheets/sheetStore'
import { Text } from '../../design/components/Text'
import { TableRow } from '../../design/components/table/TableRow'
import { TableRowGroup } from '../../design/components/table/TableRowGroup'
import { Icon } from '../../design/icons/Icon'
import { t } from '../../i18n'
import {
    accountNotificationPrefs,
    enabledAccountCount,
    enabledGatewayCount,
    NOTIFICATION_GATEWAY_WARNING_THRESHOLD,
    pushAvailable,
    systemNotificationsStore,
} from '../systemNotifications'

const ACCOUNT_SHEET_KEY = 'NotificationAccountSheet'

/** Selected account in Notification settings; null falls back to the active session. */
export const notificationAccountStore = createStore<{
    accountId: string | null
}>(() => ({ accountId: null }))

export function setNotificationAccount(accountId: string | null): void {
    notificationAccountStore.setState({ accountId })
}

/** Resolves the selected notification account id, defaulting to `activeUserId`. */
export function useNotificationAccountId(): string {
    const session = useSession()
    const pickedId = useStore(
        notificationAccountStore,
        state => state.accountId,
    )
    const exists = useStore(accountsStore, state =>
        pickedId ? state.accounts.some(a => a.id === pickedId) : false,
    )
    return pickedId && exists ? pickedId : session.userId
}

const SEPARATOR = ' • '

/** Sublabel showing active session status and whether background notifications are enabled. */
function accountSubLabel(
    isActive: boolean,
    notificationsOn: boolean,
): string | undefined {
    const parts: string[] = []
    if (isActive) parts.push(t('accounts.active'))
    if (notificationsOn) parts.push(t('settings.systemNotifications.accountOn'))
    return parts.length > 0 ? parts.join(SEPARATOR) : undefined
}

function NotificationAccountSheet() {
    const { accounts, currentId } = useStore(accountsStore)
    const selectedId = useNotificationAccountId()
    const notificationsState = useStore(systemNotificationsStore)

    return (
        <ActionSheet
            header={
                <BottomSheetTitleHeader
                    title={t('settings.notifications.account')}
                />
            }
        >
            <TableRowGroup hasIcons accessibilityRole="radiogroup">
                {accounts.map(account => {
                    const selected = account.id === selectedId
                    const prefs = accountNotificationPrefs(
                        notificationsState,
                        account.id,
                    )
                    return (
                        <TableRow
                            key={account.id}
                            accessibilityRole="radio"
                            accessibilityState={{ selected }}
                            icon={<Avatar user={account} size={32} />}
                            label={account.username}
                            labelLineClamp={1}
                            subLabel={accountSubLabel(
                                account.id === currentId,
                                prefs.enabled,
                            )}
                            trailing={
                                selected ? (
                                    <Icon
                                        name="CircleCheckIcon"
                                        color="TEXT_BRAND"
                                    />
                                ) : undefined
                            }
                            onPress={() => {
                                setNotificationAccount(account.id)
                                hideActionSheet(ACCOUNT_SHEET_KEY)
                            }}
                        />
                    )
                })}
            </TableRowGroup>
        </ActionSheet>
    )
}

function Warning({ children }: { children: string }) {
    return (
        <View style={styles.warning}>
            <Icon name="CircleErrorIcon" color="TEXT_FEEDBACK_WARNING" />
            <Text
                variant="body-sm/medium"
                color="INTERACTIVE_TEXT_ACTIVE"
                style={styles.warningText}
            >
                {children}
            </Text>
        </View>
    )
}

/** Account picker, >3-connection battery/data warning and account link warning for Notification settings. */
export function NotificationAccountHeader() {
    const session = useSession()
    const selectedId = useNotificationAccountId()
    const accounts = useStore(accountsStore, state => state.accounts)
    const notificationsState = useStore(systemNotificationsStore)
    const selectedAccount =
        accounts.find(account => account.id === selectedId) ??
        accounts.find(account => account.id === session.userId)
    const enabledCount = enabledGatewayCount(notificationsState)

    if (!selectedAccount) return null
    const prefs = accountNotificationPrefs(
        notificationsState,
        selectedAccount.id,
    )
    const isActive = selectedAccount.id === session.userId
    const subText = accountSubLabel(isActive, prefs.enabled)

    return (
        <View style={styles.container}>
            <TableRowGroup title={t('settings.notifications.account')} hasIcons>
                <TableRow
                    icon={<Avatar user={selectedAccount} size={32} />}
                    label={selectedAccount.username}
                    labelLineClamp={1}
                    subLabel={
                        subText || !isActive ? (
                            <Text variant="body-xs/medium" color="TEXT_SUBTLE">
                                {subText}
                                {!isActive && subText && SEPARATOR}
                                {!isActive && (
                                    // Nested Text link: a View inside Text sits off the baseline.
                                    <Text
                                        variant="body-xs/medium"
                                        color="TEXT_LINK"
                                        accessibilityRole="button"
                                        onPress={() =>
                                            switchAccount(selectedAccount.id)
                                        }
                                    >
                                        {t(
                                            'settings.notifications.switchToAccount',
                                        )}
                                    </Text>
                                )}
                            </Text>
                        ) : undefined
                    }
                    arrow
                    onPress={() =>
                        openActionSheet(
                            ACCOUNT_SHEET_KEY,
                            <NotificationAccountSheet />,
                        )
                    }
                />
            </TableRowGroup>
            {enabledCount > NOTIFICATION_GATEWAY_WARNING_THRESHOLD && (
                <Warning>
                    {t('settings.systemNotifications.batteryDataWarning', {
                        count: enabledCount,
                    })}
                </Warning>
            )}
            {pushAvailable && enabledAccountCount(notificationsState) > 1 && (
                <Warning>
                    {t(
                        notificationsState.usesPush
                            ? 'settings.pushNotifications.linked'
                            : 'settings.pushNotifications.wouldLink',
                    )}
                </Warning>
            )}
        </View>
    )
}

const styles = StyleSheet.create(theme => ({
    container: { gap: theme.space.PX_12 },
    warning: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.space.PX_8,
        padding: theme.space.PX_12,
        borderRadius: theme.modules.mobile.CARD_DEFAULT_RADIUS,
        borderColor: theme.colors.ICON_FEEDBACK_WARNING,
        borderWidth: 1,
        backgroundColor: theme.colors.BACKGROUND_FEEDBACK_MOD_WARNING,
    },
    warningText: { flex: 1 },
}))
