import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { useSession, useSessionStore } from '../../core/react'
import {
    ActionSheet,
    BottomSheetTitleHeader,
} from '../../design/components/sheets/Sheet'
import { Text } from '../../design/components/Text'
import { t } from '../../i18n'
import { usersStore } from '../../stores/users'
import { QrCode } from './QrCode'

/** InstantInviteQRCodeActionSheet's QRCode size. */
const QR_SIZE = 240

/** InstantInviteQRCodeActionSheet of a friend invite. */
export function QrSheet({ url }: { url: string }) {
    const { userId } = useSession()
    const username = useSessionStore(
        usersStore,
        state => state.users[userId]?.username ?? '',
    )
    const description = t('friends.qrDescription', { name: username })
    return (
        <ActionSheet
            header={<BottomSheetTitleHeader title={t('friends.qrTitle')} />}
        >
            <View style={styles.container}>
                <QrCode
                    text={url}
                    size={QR_SIZE}
                    accessibilityLabel={description}
                />
                <Text variant="text-md/normal" style={styles.description}>
                    {description}
                </Text>
            </View>
        </ActionSheet>
    )
}

const styles = StyleSheet.create(theme => ({
    container: {
        alignItems: 'center',
        padding: theme.space.PX_12,
        gap: theme.space.PX_24,
    },
    description: { textAlign: 'center' },
}))
