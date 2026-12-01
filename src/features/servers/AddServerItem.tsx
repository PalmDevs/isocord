import { useNavigation } from '@react-navigation/native'
import { View } from 'react-native'
import { RipplePressable } from '../../design/components/buttons/RipplePressable'
import { Icon } from '../../design/icons/Icon'
import { t } from '../../i18n'
import { styles } from './guildsBarStyles'

/** GuildsBarCreateJoinButton: the last item of the servers. */
export function AddServerItem() {
    const navigation = useNavigation()
    return (
        <View style={styles.item}>
            <RipplePressable
                accessibilityRole="button"
                accessibilityLabel={t('servers.add')}
                onPress={() => navigation.navigate('joinServer')}
                style={styles.add}
            >
                <Icon
                    name="CirclePlusIcon"
                    color="MOBILE_GUILDBAR_ICON_DEFAULT"
                />
            </RipplePressable>
        </View>
    )
}
