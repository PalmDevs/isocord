import { useState } from 'react'
import { guildBannerUrl, guildSplashUrl } from '../../../core/discord/cdn'
import { GuildFeature } from '../../../core/discord/guild'
import { BoostLevel } from '../../../core/discord/guildCommunity'
import { Permission } from '../../../core/discord/permissions'
import {
    HeaderSubmit,
    SettingsScaffold,
} from '../../../design/components/layout/SettingsScaffold'
import { TableRow } from '../../../design/components/table/TableRow'
import { TableRowGroup } from '../../../design/components/table/TableRowGroup'
import { t } from '../../../i18n'
import { useSaveGuild } from '../shared/useSaveGuild'
import { useSettingsGuild } from '../shared/useSettingsGuild'
import { showUnavailable } from '../unavailable'
import { ImagePerk } from './ImagePerk'
import { VanityUrl } from './VanityUrl'
import type { GuildEdit } from '../../../stores/guildActions'
import type { Guild } from '../../../stores/guilds'
import type { ImageChange } from './ImagePerk'

const PREVIEW_SIZE = 600

/** The image field of the edit: a new image's data URI, or null to remove it. */
const dataOf = (change: ImageChange) =>
    typeof change === 'object' ? change.dataUri : null

function BoostPerks({ guild }: { guild: Guild }) {
    const [banner, setBanner] = useState<ImageChange>()
    const [splash, setSplash] = useState<ImageChange>()
    const edit: GuildEdit = {}
    if (banner) edit.banner = dataOf(banner)
    if (splash) edit.splash = dataOf(splash)
    const { save, submitting, hasChanges } = useSaveGuild(guild.id, edit)
    return (
        <SettingsScaffold
            title={t('serverSettings.boostPerks')}
            trailing={
                <HeaderSubmit
                    label={t('settings.save')}
                    enabled={hasChanges}
                    submitting={submitting}
                    onPress={save}
                />
            }
        >
            <TableRowGroup>
                <TableRow
                    label={t('guildActions.serverTag')}
                    arrow
                    onPress={showUnavailable}
                />
            </TableRowGroup>
            <ImagePerk
                label={t('serverSettings.community.banner')}
                level={BoostLevel.BANNER}
                unlocked={
                    guild.features?.includes(GuildFeature.BANNER) ?? false
                }
                currentUrl={
                    guild.banner
                        ? guildBannerUrl(guild.id, guild.banner, PREVIEW_SIZE)
                        : undefined
                }
                change={banner}
                onChange={setBanner}
            />
            <ImagePerk
                label={t('serverSettings.community.inviteBackground')}
                level={BoostLevel.INVITE_SPLASH}
                unlocked={
                    guild.features?.includes(GuildFeature.INVITE_SPLASH) ??
                    false
                }
                currentUrl={
                    guild.splash
                        ? guildSplashUrl(guild.id, guild.splash, PREVIEW_SIZE)
                        : undefined
                }
                change={splash}
                onChange={setSplash}
            />
            <VanityUrl
                guildId={guild.id}
                unlocked={
                    guild.features?.includes(GuildFeature.VANITY_URL) ?? false
                }
            />
        </SettingsScaffold>
    )
}

/** GuildSettingsModalBoostPerks: the banner, invite background and vanity URL. */
export function BoostPerksScreen() {
    const guild = useSettingsGuild(Permission.MANAGE_GUILD)
    return guild && <BoostPerks guild={guild} />
}
