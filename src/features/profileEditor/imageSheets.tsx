import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { BANNER_ASPECT } from '../../core/discord/profile'
import { showColorPicker } from '../../design/components/colorPicker/ColorPickerSheet'
import {
    ActionSheet,
    ActionSheetRow,
    ActionSheetRowGroup,
    BottomSheetTitleHeader,
} from '../../design/components/sheets/Sheet'
import { useCloseSheet } from '../../design/components/sheets/sheetContext'
import { openActionSheet } from '../../design/components/sheets/sheetStore'
import { Text } from '../../design/components/Text'
import { t } from '../../i18n'
import { pickGroupIcon, pickImage } from '../channelSettings/pickGroupIcon'
import { hexColor, hexToRgb } from '../chat/color'
import type { PickedIcon } from '../channelSettings/pickGroupIcon'

const AVATAR_SHEET_KEY = 'edit-profile-avatar'
const BANNER_SHEET_KEY = 'edit-profile-banner'

/** ChangeAvatarActionSheet: upload an image, or remove the one set. */
export function showAvatarSheet(options: {
    hasAvatar: boolean
    onChange: (avatar: PickedIcon | null) => void
}) {
    openActionSheet(AVATAR_SHEET_KEY, <AvatarSheet {...options} />)
}

function AvatarSheet({
    hasAvatar,
    onChange,
}: {
    hasAvatar: boolean
    onChange: (avatar: PickedIcon | null) => void
}) {
    const close = useCloseSheet()
    return (
        <ActionSheet
            header={
                <BottomSheetTitleHeader title={t('profileEditor.avatar')} />
            }
        >
            <ActionSheetRowGroup>
                <ActionSheetRow
                    label={t('profileEditor.uploadImage')}
                    subLabel={t('profileEditor.uploadImageHint')}
                    onPress={async () => {
                        close()
                        const avatar = await pickGroupIcon()
                        if (avatar) onChange(avatar)
                    }}
                />
                {hasAvatar && (
                    <ActionSheetRow
                        label={t('profileEditor.removeAvatar')}
                        variant="danger"
                        onPress={() => {
                            close()
                            onChange(null)
                        }}
                    />
                )}
            </ActionSheetRowGroup>
        </ActionSheet>
    )
}

export interface BannerSheetOptions {
    hasBanner: boolean
    /** Whether a banner image can be set (canUsePremiumProfileCustomization). */
    canUpload: boolean
    /** The banner colour, main profile only. A server profile has none. */
    accentColor?: number
    /** A server's banner is reset to the main one rather than removed. */
    guild: boolean
    onBanner: (banner: PickedIcon | null) => void
    onAccentColor: (color: number) => void
}

/** ChangeBannerActionSheet: the banner colour, then a new banner and its removal. */
export function showBannerSheet(options: BannerSheetOptions) {
    openActionSheet(BANNER_SHEET_KEY, <BannerSheet {...options} />)
}

function BannerSheet({
    hasBanner,
    canUpload,
    accentColor,
    guild,
    onBanner,
    onAccentColor,
}: BannerSheetOptions) {
    const close = useCloseSheet()
    return (
        <ActionSheet
            header={
                <BottomSheetTitleHeader title={t('profileEditor.banner')} />
            }
        >
            <ActionSheetRowGroup>
                {accentColor !== undefined && (
                    <BannerColorRow
                        color={accentColor}
                        onChange={onAccentColor}
                    />
                )}
                {canUpload && (
                    <ActionSheetRow
                        label={t(
                            hasBanner
                                ? 'profileEditor.changeBanner'
                                : 'profileEditor.addBanner',
                        )}
                        onPress={async () => {
                            close()
                            const banner = await pickImage(BANNER_ASPECT)
                            if (banner) onBanner(banner)
                        }}
                    />
                )}
                {hasBanner && (
                    <ActionSheetRow
                        label={t(
                            guild
                                ? 'profileEditor.resetBanner'
                                : 'profileEditor.removeBanner',
                        )}
                        variant="danger"
                        onPress={() => {
                            close()
                            onBanner(null)
                        }}
                    />
                )}
            </ActionSheetRowGroup>
        </ActionSheet>
    )
}

/** BannerColorRow: the colour and its hex, opening the colour picker over the sheet. */
function BannerColorRow({
    color: initial,
    onChange,
}: {
    color: number
    onChange: (color: number) => void
}) {
    // The sheet was opened with the colour of then. A pick shows here too.
    const [color, setColor] = useState(initial)
    const hex = hexColor(color)
    return (
        <ActionSheetRow
            label={t('profileEditor.bannerColor')}
            arrow
            trailing={
                <View style={styles.color}>
                    <View style={[styles.swatch, { backgroundColor: hex }]} />
                    <Text
                        variant="text-md/medium"
                        color="INTERACTIVE_TEXT_DEFAULT"
                    >
                        {hex}
                    </Text>
                </View>
            }
            onPress={() =>
                showColorPicker({
                    color: hex,
                    onSelect: next => {
                        setColor(hexToRgb(next))
                        onChange(hexToRgb(next))
                    },
                })
            }
        />
    )
}

const styles = StyleSheet.create(theme => ({
    color: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.space.PX_8,
    },
    swatch: {
        width: theme.space.PX_24,
        height: theme.space.PX_24,
        borderRadius: theme.radii.xs,
    },
}))
