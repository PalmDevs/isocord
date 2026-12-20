import { useEffect } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { GUILD_PROFILE_INVALID_ACCESS } from '../../core/discord/guildProfile'
import { useSession, useSessionStore } from '../../core/react'
import { ActivityIndicator } from '../../design/components/ActivityIndicator'
import { Button } from '../../design/components/buttons/Button'
import {
    ActionSheetFooter,
    ActionSheetHeaderBar,
    BottomSheet,
} from '../../design/components/sheets/Sheet'
import { useCloseSheet } from '../../design/components/sheets/sheetContext'
import { t } from '../../i18n'
import {
    fetchGuildProfile,
    guildProfilesStore,
} from '../../stores/guildProfile'
import { GuildProfileCTA } from './GuildProfileCTA'
import { GuildProfileUnavailable } from './GuildProfileUnavailable'
import { GuildProfileView } from './GuildProfileView'
import type { ReactNode } from 'react'
import type { ProfileInvite } from './GuildProfileCTA'

/**
 * GuildProfileActionSheet with GuildProfileSheetBody: a server's profile, fetched on open, and the button that joins
 * or goes to it. A profile that fails to load shows why, with a Close button.
 */
export function GuildProfileSheet({
    guildId,
    invite,
}: {
    guildId: string
    invite?: ProfileInvite
}) {
    const session = useSession()
    const close = useCloseSheet()
    const entry = useSessionStore(
        guildProfilesStore,
        state => state.profiles[guildId],
    )
    useEffect(() => {
        void fetchGuildProfile(session, guildId)
    }, [session, guildId])

    const profile = entry?.profile
    const restricted = entry?.errorCode === GUILD_PROFILE_INVALID_ACCESS
    let body: ReactNode
    let footer: ReactNode
    if (profile) {
        body = <GuildProfileView guildId={guildId} profile={profile} />
        footer = (
            <GuildProfileCTA
                guildId={guildId}
                profile={profile}
                invite={invite}
            />
        )
    } else if (!entry || entry.fetching) {
        body = (
            <View style={styles.loading}>
                <ActivityIndicator size="large" />
            </View>
        )
    } else {
        body = (
            <GuildProfileUnavailable
                restricted={restricted}
                onRetry={() => void fetchGuildProfile(session, guildId, true)}
            />
        )
        footer = (
            <Button size="lg" grow text={t('common.close')} onPress={close} />
        )
    }

    return (
        <BottomSheet
            scrollable
            handleDisabled
            footer={footer && <ActionSheetFooter>{footer}</ActionSheetFooter>}
        >
            <View>
                {body}
                <View style={styles.floatingHandle}>
                    <ActionSheetHeaderBar onPress={close} />
                </View>
            </View>
        </BottomSheet>
    )
}

const styles = StyleSheet.create(theme => ({
    loading: { paddingVertical: theme.space.PX_40 },
    floatingHandle: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        alignItems: 'center',
    },
}))
