import { Image } from 'expo-image'
import { useState } from 'react'
import { useWindowDimensions, View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { canPreviewGuild } from '../../core/discord/guild'
import { inviteBannerUrl } from '../../core/discord/invite'
import { cdnSize } from '../../design/components/avatars/avatarUrl'
import { GuildIcon } from '../../design/components/avatars/GuildIcon'
import { Button } from '../../design/components/buttons/Button'
import { ErrorText } from '../../design/components/ErrorText'
import { Checkbox } from '../../design/components/inputs/Checkbox'
import { Card } from '../../design/components/layout/Card'
import { Text } from '../../design/components/Text'
import { t } from '../../i18n'
import { MemberCount } from '../servers/guildActions/header/GuildHeaderMeta'
import type { Invite, InviteGuild } from '../../core/discord/invite'

const ICON_SIZE = 56
const BANNER_RATIO = 5 / 2
/** AcceptInvite's background of a server without one (images/native/invite-bg). */
const DEFAULT_BANNER = require('./images/invite-bg.png')
/** The part of the tall image with the potion and the gem. */
const DEFAULT_BANNER_POSITION = { top: '14%', left: '50%' } as const
/** Wide windows keep the card readable. */
const MAX_WIDTH = 480

/**
 * InviteDetails, our own layout: the invitation, the server's identity, then the buttons, under the banner. Ours: a
 * server that can be previewed offers to join it as a lurker instead.
 */
export function InviteCard({
    invite,
    guild,
    member,
    accepting,
    error,
    onAccept,
    onDecline,
}: {
    invite: Invite
    guild: InviteGuild
    /** The user is in the server and lacks none of the invite's roles. */
    member: boolean
    accepting: boolean
    error: string | undefined
    /** `preview`: the user only wants to preview the server. */
    onAccept: (preview: boolean) => void
    onDecline: () => void
}) {
    const { width } = useWindowDimensions()
    const [previewOnly, setPreviewOnly] = useState(false)
    const previewable = !member && canPreviewGuild(guild)
    const preview = previewable && previewOnly
    const banner = inviteBannerUrl(invite, cdnSize(Math.min(width, MAX_WIDTH)))
    const online = invite.approximate_presence_count
    const members = invite.approximate_member_count
    return (
        <Card variant="surface-high" border="subtle" style={styles.card}>
            <Image
                source={banner ?? DEFAULT_BANNER}
                contentFit="cover"
                contentPosition={banner ? 'center' : DEFAULT_BANNER_POSITION}
                cachePolicy="memory-disk"
                style={styles.banner}
            />
            <View style={styles.content}>
                <Text variant="body-sm/medium" color="TEXT_SUBTLE">
                    {t(member ? 'invite.alreadyMember' : 'invite.invited')}
                </Text>
                <View style={styles.identity}>
                    <GuildIcon
                        guild={{
                            id: guild.id,
                            name: guild.name,
                            icon: guild.icon ?? null,
                        }}
                        size={ICON_SIZE}
                    />
                    <View style={styles.names}>
                        <Text
                            accessibilityRole="header"
                            variant="heading-lg/semibold"
                            color="MOBILE_TEXT_HEADING_PRIMARY"
                            lineClamp={2}
                        >
                            {guild.name}
                        </Text>
                        <View style={styles.counts}>
                            {online != null && (
                                <MemberCount online count={online} />
                            )}
                            {members != null && (
                                <MemberCount online={false} count={members} />
                            )}
                        </View>
                    </View>
                </View>
                {error !== undefined && <ErrorText>{error}</ErrorText>}
                {previewable && (
                    <Checkbox
                        checked={previewOnly}
                        onToggle={setPreviewOnly}
                        label={t('invite.previewOnly')}
                    />
                )}
                <View style={styles.buttons}>
                    <Button
                        size="lg"
                        grow
                        text={t(
                            member
                                ? 'chat.invite.goToServer'
                                : preview
                                  ? 'chat.invite.preview'
                                  : 'invite.acceptInvite',
                        )}
                        loading={accepting}
                        onPress={() => onAccept(preview)}
                    />
                    <Button
                        size="lg"
                        grow
                        variant="secondary"
                        text={t(member ? 'invite.dismiss' : 'invite.noThanks')}
                        disabled={accepting}
                        onPress={onDecline}
                    />
                </View>
            </View>
        </Card>
    )
}

const styles = StyleSheet.create(theme => ({
    card: {
        width: '100%',
        maxWidth: MAX_WIDTH,
        alignSelf: 'center',
        padding: 0,
        overflow: 'hidden',
    },
    banner: {
        width: '100%',
        aspectRatio: BANNER_RATIO,
        backgroundColor: theme.colors.BACKGROUND_MOD_SUBTLE,
    },
    content: { gap: theme.space.PX_16, padding: theme.space.PX_16 },
    identity: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.space.PX_12,
    },
    names: { flex: 1, gap: theme.space.PX_4 },
    counts: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        columnGap: theme.space.PX_12,
    },
    buttons: { gap: theme.space.PX_8 },
}))
