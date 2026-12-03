import {
    ExplicitContentFilter,
    VerificationLevel,
} from '../../../core/discord/guild'
import { VerificationCriteria } from '../../../core/discord/guildVerification'
import { rawColors } from '../../../design/tokens/generated/rawColors'
import type { Option } from '../shared/OptionsGroup'

/** generateVerificationLevelOptions, with its colour per level. */
export const VERIFICATION_OPTIONS: Option[] = [
    {
        value: VerificationLevel.NONE,
        label: 'serverSettings.overview.verificationNone',
        description: 'serverSettings.overview.verificationNoneHint',
        notForCommunity: true,
    },
    {
        value: VerificationLevel.LOW,
        color: rawColors.GREEN_360,
        label: 'serverSettings.overview.verificationLow',
        description: 'serverSettings.overview.verificationLowHint',
    },
    {
        value: VerificationLevel.MEDIUM,
        color: rawColors.YELLOW_360,
        label: 'serverSettings.overview.verificationMedium',
        description: 'serverSettings.overview.verificationMediumHint',
        params: { min: VerificationCriteria.ACCOUNT_AGE },
    },
    {
        value: VerificationLevel.HIGH,
        color: rawColors.ORANGE_345,
        label: 'serverSettings.overview.verificationHigh',
        description: 'serverSettings.overview.verificationHighHint',
        params: { min: VerificationCriteria.MEMBER_AGE },
    },
    {
        value: VerificationLevel.VERY_HIGH,
        color: rawColors.RED_400,
        label: 'serverSettings.overview.verificationHighest',
        description: 'serverSettings.overview.verificationHighestHint',
    },
]

/** generateContentFilterOptions. */
export const FILTER_OPTIONS: Option[] = [
    {
        value: ExplicitContentFilter.ALL_MEMBERS,
        label: 'serverSettings.overview.filterAll',
        description: 'serverSettings.overview.filterAllHint',
    },
    {
        value: ExplicitContentFilter.MEMBERS_WITHOUT_ROLES,
        label: 'serverSettings.overview.filterNoRoles',
        description: 'serverSettings.overview.filterNoRolesHint',
        notForCommunity: true,
    },
    {
        value: ExplicitContentFilter.DISABLED,
        label: 'serverSettings.overview.filterNone',
        description: 'serverSettings.overview.filterNoneHint',
        notForCommunity: true,
    },
]
