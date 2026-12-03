import {
    ExplicitContentFilter,
    GuildFeature,
    VerificationLevel,
} from '../../../core/discord/guild'
import type { GuildEdit } from '../../../stores/guildActions'
import type { Guild } from '../../../stores/guilds'

/** The fields of Safety Setup that its Save sends. */
export interface SafetyForm {
    alerts: boolean
    pruneAdmins: boolean
    verification: number
    filter: number
}

/** Whether Activity Alerts are on: off by a feature for Community servers, on by another for the rest. */
const alertsOn = (features: string[], community: boolean) =>
    community
        ? !features.includes(GuildFeature.RAID_ALERTS_DISABLED)
        : features.includes(GuildFeature.NON_COMMUNITY_RAID_ALERTS)

export function safetyFormOf(guild: Guild): SafetyForm {
    const features = guild.features ?? []
    return {
        alerts: alertsOn(features, features.includes(GuildFeature.COMMUNITY)),
        pruneAdmins: features.includes(GuildFeature.PRUNE_REQUIRES_ADMIN),
        verification: guild.verificationLevel ?? VerificationLevel.NONE,
        filter: guild.explicitContentFilter ?? ExplicitContentFilter.DISABLED,
    }
}

/** Adds `feature` to `features` when `on`, else removes it. */
const toggled = (features: Set<string>, feature: string, on: boolean) =>
    on ? features.add(feature) : features.delete(feature)

/** The guild fields the form changes (GuildAntiRaidActionCreators' feature toggle for the alerts). */
export function safetyChanges(guild: Guild, form: SafetyForm): GuildEdit {
    const held = safetyFormOf(guild)
    const edit: GuildEdit = {}
    if (form.alerts !== held.alerts || form.pruneAdmins !== held.pruneAdmins) {
        const features = new Set(guild.features ?? [])
        if (features.has(GuildFeature.COMMUNITY))
            toggled(features, GuildFeature.RAID_ALERTS_DISABLED, !form.alerts)
        else
            toggled(
                features,
                GuildFeature.NON_COMMUNITY_RAID_ALERTS,
                form.alerts,
            )
        toggled(features, GuildFeature.PRUNE_REQUIRES_ADMIN, form.pruneAdmins)
        edit.features = [...features]
    }
    if (form.verification !== held.verification)
        edit.verification_level = form.verification
    if (form.filter !== held.filter) edit.explicit_content_filter = form.filter
    return edit
}
