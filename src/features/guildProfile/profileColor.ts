import { useEffect, useState } from 'react'
import {
    guildProfileBrandColor,
    guildProfileIconColorUrl,
} from '../../core/discord/guildProfile'
import { logger } from '../../core/log'
import IsocordImageColor from '../../native/IsocordImageColor'
import { hexColor } from '../chat/color'
import type { GuildProfile } from '../../core/discord/guildProfile'

const log = logger('GuildProfile')

/** useProfilePrimaryColor: the server's brand colour, else its icon's. Undefined until the icon's is read. */
export function useProfilePrimaryColor(
    guildId: string,
    profile: GuildProfile,
): string | undefined {
    const brand = guildProfileBrandColor(profile)
    const iconUrl =
        !brand && profile.icon_hash
            ? guildProfileIconColorUrl(guildId, profile.icon_hash)
            : undefined
    const [icon, setIcon] = useState<{ url: string; color: string }>()
    useEffect(() => {
        if (!iconUrl) return
        let live = true
        IsocordImageColor.iconColor(iconUrl)
            .then(color => {
                if (live && color !== undefined)
                    setIcon({ url: iconUrl, color: hexColor(color) })
            })
            .catch(error =>
                log.warn(
                    `Reading a server icon's colour failed: ${String(error)}`,
                ),
            )
        return () => {
            live = false
        }
    }, [iconUrl])
    return brand ?? (icon?.url === iconUrl ? icon?.color : undefined)
}
