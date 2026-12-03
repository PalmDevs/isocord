import { useNavigation, useRoute } from '@react-navigation/native'
import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import {
    SegmentedControl,
    SegmentedControlPages,
} from '../../../design/components/inputs/SegmentedControl'
import { useSegmentedControlState } from '../../../design/components/inputs/useSegmentedControlState'
import { NavigatorHeader } from '../../../design/components/layout/NavigatorHeader'
import { HeaderSubmit } from '../../../design/components/layout/SettingsScaffold'
import { t } from '../../../i18n'
import { AdvancedView } from './AdvancedView'
import { BasicView } from './BasicView'
import { useOverwriteChannel } from './useOverwriteChannel'
import type { ChannelRouteParams } from '../routes'
import type { GuildChannel } from './useOverwriteChannel'

/** The Advanced View's index among the tabs. */
const ADVANCED_TAB = 1

function PermissionTabs({ channel }: { channel: GuildChannel }) {
    const navigation = useNavigation()
    const [tab, setTab] = useState(0)
    const [editing, setEditing] = useState(false)
    const tabs = useSegmentedControlState({
        onSetActiveIndex: setTab,
        items: [
            {
                id: 'basic',
                label: t('channelPermissions.basicView'),
                page: <BasicView channel={channel} />,
            },
            {
                id: 'advanced',
                label: t('channelPermissions.advancedView'),
                page: <AdvancedView channel={channel} editing={editing} />,
            },
        ],
    })
    return (
        <View style={styles.container}>
            <NavigatorHeader
                title={t('channelPermissions.title')}
                onBack={() => navigation.goBack()}
                backgroundColor="MOBILE_ACTIONSHEET_BACKGROUND"
                trailing={
                    tab === ADVANCED_TAB && (
                        <HeaderSubmit
                            label={t(editing ? 'common.done' : 'common.edit')}
                            enabled
                            submitting={false}
                            onPress={() => setEditing(!editing)}
                        />
                    )
                }
            />
            <View style={styles.tabs}>
                <SegmentedControl state={tabs} />
            </View>
            <SegmentedControlPages state={tabs} />
        </View>
    )
}

/**
 * EasyChannelPermissionSettings: Basic View and Advanced View tabs. Ours swipes between them, and always opens on
 * Basic (the reference remembers the last). No Moderators tab for stages.
 */
export function ChannelPermissionsScreen() {
    const { channelId } = useRoute().params as ChannelRouteParams
    const channel = useOverwriteChannel(channelId)
    return channel ? <PermissionTabs channel={channel} /> : null
}

const styles = StyleSheet.create(theme => ({
    container: {
        flex: 1,
        // As SettingsScaffold's.
        backgroundColor: theme.background
            ? theme.colors.BACKGROUND_BASE_LOWEST
            : theme.colors.MOBILE_ACTIONSHEET_BACKGROUND,
    },
    tabs: {
        paddingHorizontal: theme.space.PX_16,
        paddingTop: theme.space.PX_8,
    },
}))
