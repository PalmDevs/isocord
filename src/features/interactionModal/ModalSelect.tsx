import { StyleSheet } from 'react-native-unistyles'
import { useSession } from '../../core/react'
import { RipplePressable } from '../../design/components/buttons/RipplePressable'
import { InputFieldContainer } from '../../design/components/inputs/InputFieldContainer'
import { Text } from '../../design/components/Text'
import { Icon } from '../../design/icons/Icon'
import { t } from '../../i18n'
import { openSelectSheet } from '../chat/messageComponents/SelectSheet'
import type { ApiComponent } from '../chat/messageComponents/apiComponent'
import type { SelectOption } from '../chat/messageComponents/selectOptions'

/**
 * StringSelectActionComponent and SearchableSelectActionComponent in a modal: a field with the picks or the
 * placeholder, which opens the select's sheet. What the sheet picks fills the field, and nothing is sent.
 */
export function ModalSelect({
    sheetKey,
    channelId,
    component,
    picked,
    invalid,
    onPick,
}: {
    sheetKey: string
    channelId: string
    component: ApiComponent
    picked: SelectOption[]
    invalid: boolean
    onPick: (picked: SelectOption[]) => void
}) {
    const session = useSession()
    const open = () =>
        openSelectSheet({
            session,
            sheetKey,
            channelId,
            component,
            initial: picked,
            // canSelectBeEmpty in a modal: when it is not required.
            allowEmpty: !component.required,
            onSubmit: onPick,
        })
    const label =
        picked.length > 0
            ? picked.map(pick => pick.label).join(', ')
            : (component.placeholder ?? t('chat.components.selectPlaceholder'))
    // The pressable sits inside the field, so the field's error ring outside it is not clipped.
    return (
        <InputFieldContainer
            status={invalid ? 'error' : 'default'}
            disabled={component.disabled}
        >
            <RipplePressable
                accessibilityRole="button"
                accessibilityLabel={label}
                disabled={component.disabled}
                onPress={open}
                style={styles.press}
            >
                <Text
                    variant="text-md/medium"
                    color={picked.length > 0 ? 'TEXT_DEFAULT' : 'TEXT_MUTED'}
                    lineClamp={1}
                    style={styles.label}
                >
                    {label}
                </Text>
                <Icon
                    name="ChevronSmallDownIcon"
                    size="sm"
                    color="ICON_MUTED"
                />
            </RipplePressable>
        </InputFieldContainer>
    )
}

const styles = StyleSheet.create(theme => ({
    press: {
        flex: 1,
        alignSelf: 'stretch',
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.space.PX_8,
        paddingHorizontal: theme.space.PX_12,
        borderRadius: theme.modules.mobile.INPUT_FIELD_RADIUS_LG,
    },
    label: { flex: 1 },
}))
