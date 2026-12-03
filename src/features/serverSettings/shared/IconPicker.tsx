import { Image } from 'expo-image'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import {
    EDIT_BADGE_HOLE,
    EditBadge,
    editBadgeCentre,
} from '../../../design/components/avatars/EditBadge'
import { RipplePressable } from '../../../design/components/buttons/RipplePressable'
import { showSimpleActionSheet } from '../../../design/components/sheets/showSimpleActionSheet'
import CutoutView from '../../../native/CutoutViewNativeComponent'
import { pickGroupIcon } from '../../channelSettings/pickGroupIcon'
import type { ReactNode } from 'react'
import type { PickedIcon } from '../../channelSettings/pickGroupIcon'

/** The size of the icon. */
export const ICON_PICKER_SIZE = 96

/** The icon change: nothing, a new image or removal. */
export type IconChange = PickedIcon | 'cleared' | undefined

/** The sheet's labels. */
interface IconLabels {
    upload: string
    remove: string
}

/** Ours: one sheet to upload or remove. The reference opens its picker directly. */
function openIconSheet(
    labels: IconLabels,
    hasIcon: boolean,
    onChange: (icon: IconChange) => void,
) {
    showSimpleActionSheet({
        key: 'icon-picker',
        options: [
            {
                label: labels.upload,
                onPress: async () => {
                    const icon = await pickGroupIcon()
                    if (icon) onChange(icon)
                },
            },
            ...(hasIcon
                ? [
                      {
                          label: labels.remove,
                          isDestructive: true,
                          onPress: () => onChange('cleared'),
                      },
                  ]
                : []),
        ],
    })
}

/**
 * The server icon's picker, which the webhook avatar shares: the icon with the profile editor's pencil badge cut
 * out of its top left corner. A tap offers to upload or remove.
 */
export function IconPicker({
    change,
    held,
    radius,
    labels,
    renderIcon,
    onChange,
}: {
    change: IconChange
    /** Whether there is an icon before any change. */
    held: boolean
    radius: number
    labels: IconLabels
    /** The current icon, or the fallback once `cleared`. */
    renderIcon: (cleared: boolean) => ReactNode
    onChange: (icon: IconChange) => void
}) {
    const hasIcon = change === undefined ? held : change !== 'cleared'
    const centre = editBadgeCentre(radius)
    return (
        <View style={styles.box}>
            <CutoutView
                style={styles.box}
                statusSize={0}
                badgeX={centre}
                badgeY={centre}
                badgeRadius={EDIT_BADGE_HOLE}
            >
                <RipplePressable
                    style={styles.icon(radius)}
                    accessibilityRole="imagebutton"
                    accessibilityLabel={labels.upload}
                    onPress={() => openIconSheet(labels, hasIcon, onChange)}
                >
                    {typeof change === 'object' ? (
                        <Image source={change.uri} style={styles.picked} />
                    ) : (
                        renderIcon(change === 'cleared')
                    )}
                </RipplePressable>
            </CutoutView>
            <EditBadge centre={centre} />
        </View>
    )
}

const styles = StyleSheet.create(theme => ({
    box: {
        alignSelf: 'center',
        width: ICON_PICKER_SIZE,
        height: ICON_PICKER_SIZE,
    },
    icon: (radius: number) => ({
        borderRadius: radius,
        overflow: 'hidden',
        // Shown while the image loads.
        backgroundColor: theme.colors.BACKGROUND_MOD_NORMAL,
    }),
    picked: { width: ICON_PICKER_SIZE, height: ICON_PICKER_SIZE },
}))
