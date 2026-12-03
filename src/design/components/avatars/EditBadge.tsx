import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { Icon } from '../../icons/Icon'

/** The pencil badge and the gap round it. */
const BADGE_SIZE = 24
const BADGE_GAP = 3

/** The radius of the hole a CutoutView cuts for the badge. */
export const EDIT_BADGE_HOLE = BADGE_SIZE / 2 + BADGE_GAP

/** Returns how far in from the top left a corner of `radius` meets its 45 degree line, where the badge sits. */
export const editBadgeCentre = (radius: number) => radius * (1 - Math.SQRT1_2)

/** The pencil badge of an editable avatar or icon, centred on `centre` from the top left. */
export function EditBadge({ centre }: { centre: number }) {
    return (
        <View pointerEvents="none" style={styles.badge(centre)}>
            <Icon
                name="PencilIcon"
                size="xxs"
                color="INTERACTIVE_TEXT_ACTIVE"
            />
        </View>
    )
}

const styles = StyleSheet.create(theme => ({
    badge: (centre: number) => ({
        position: 'absolute',
        left: centre - BADGE_SIZE / 2,
        top: centre - BADGE_SIZE / 2,
        width: BADGE_SIZE,
        height: BADGE_SIZE,
        borderRadius: theme.radii.round,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.colors.BACKGROUND_SURFACE_HIGHEST,
    }),
}))
