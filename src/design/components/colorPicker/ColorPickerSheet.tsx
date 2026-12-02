import { useRef, useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { t } from '../../../i18n'
import { colorHsv, hsvColor } from '../../colors'
import { Button } from '../buttons/Button'
import { Slider } from '../inputs/Slider'
import { TextInput } from '../inputs/TextInput'
import { BottomSheet, BottomSheetTitleHeader } from '../sheets/Sheet'
import { useCloseSheet } from '../sheets/sheetContext'
import { openActionSheet } from '../sheets/sheetStore'
import { SaturationValuePicker } from './SaturationValuePicker'

const SHEET_KEY = 'custom-color-picker'
const MAX_HUE = 360
/** `#` and six hex digits. */
const HEX_LENGTH = 7
const HEX = /^#[0-9a-f]{6}$/i
/** The hue track's stops, every 60 degrees round the wheel. */
const HUE_STOPS = [0, 60, 120, 180, 240, 300, 360]

type Hsv = [number, number, number]

/** CustomColorPickerActionSheet's props. Colours are `#rrggbb`. */
export interface ColorPickerProps {
    color: string
    /** Called on close, only when the colour changed. */
    onSelect: (color: string) => void
}

/** showCustomColorPickerActionSheet. */
export function showColorPicker(props: ColorPickerProps): void {
    openActionSheet(SHEET_KEY, <ColorPickerSheet {...props} />, {
        stackingBehavior: 'stack',
    })
}

/**
 * CustomColorPickerActionSheet: a hex field, then saturation and value over a hue slider. The colour is kept however
 * the sheet closes, as in the reference. The avatar's suggested colours are left out.
 */
function ColorPickerSheet({ color, onSelect }: ColorPickerProps) {
    const close = useCloseSheet()
    const [hsv, setHsv] = useState<Hsv>(() => colorHsv(color))
    const [hex, setHex] = useState(color)
    const current = hsvColor(...hsv)
    // The starting colour after the HSV round trip, which can round it.
    const [initial] = useState(current)
    // onDismiss reads the colour at close, not the one of its render.
    const latest = useRef(current)
    latest.current = current
    const setColor = (next: Hsv) => {
        setHsv(next)
        setHex(hsvColor(...next))
    }
    return (
        <BottomSheet
            startExpanded
            // useOpenThemeColorPickerActionSheet: an unchanged colour is no change.
            onDismiss={() => {
                if (latest.current !== initial) onSelect(latest.current)
            }}
            header={
                <BottomSheetTitleHeader
                    title={t('colorPicker.title')}
                    trailing={
                        <Button
                            variant="secondary"
                            size="sm"
                            text={t('colorPicker.select')}
                            onPress={close}
                        />
                    }
                />
            }
        >
            <View style={styles.content}>
                <TextInput
                    accessibilityLabel={t('colorPicker.selectedColor')}
                    value={hex}
                    maxLength={HEX_LENGTH}
                    autoCapitalize="none"
                    autoCorrect={false}
                    onChangeText={text => {
                        const next =
                            text && !text.startsWith('#') ? `#${text}` : text
                        setHex(next)
                        if (HEX.test(next)) setHsv(colorHsv(next))
                    }}
                />
                <SaturationValuePicker
                    hue={hsv[0]}
                    saturation={hsv[1]}
                    value={hsv[2]}
                    onChange={(saturation, value) =>
                        setColor([hsv[0], saturation, value])
                    }
                />
                <Slider
                    value={hsv[0]}
                    maximumValue={MAX_HUE}
                    onValueChange={hue => setColor([hue, hsv[1], hsv[2]])}
                    track={<View style={styles.hueTrack} />}
                />
            </View>
        </BottomSheet>
    )
}

const styles = StyleSheet.create(theme => ({
    content: {
        paddingHorizontal: theme.space.PX_16,
        paddingBottom: theme.space.PX_16,
        gap: theme.space.PX_16,
    },
    hueTrack: {
        position: 'absolute',
        left: 0,
        right: 0,
        height: theme.space.PX_8,
        borderRadius: theme.radii.round,
        // TODO: experimental_backgroundImage is experimental in RN 0.88
        experimental_backgroundImage: `linear-gradient(to right, ${HUE_STOPS.map(
            hue => hsvColor(hue, 1, 1),
        ).join(', ')})`,
    },
}))
