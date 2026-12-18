import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import {
    ComponentType,
    SELECT_COMPONENT_TYPES,
    TextInputStyle,
} from '../../core/discord/components'
import { Checkbox } from '../../design/components/inputs/Checkbox'
import { Input } from '../../design/components/inputs/Input'
import { TextAreaField } from '../../design/components/inputs/TextAreaField'
import { TextField } from '../../design/components/inputs/TextField'
import {
    TableCheckboxRow,
    TableRadioGroup,
    TableRadioRow,
} from '../../design/components/table/TableControlRows'
import { TableRow, TableRowIcon } from '../../design/components/table/TableRow'
import { TableRowGroup } from '../../design/components/table/TableRowGroup'
import { t } from '../../i18n'
import { MarkdownText } from '../chat/MarkdownText'
import { childPath } from '../chat/messageComponents/apiComponent'
import { isRequired } from './fields'
import { ModalColorPicker } from './ModalColorPicker'
import { ModalFileUpload } from './ModalFileUpload'
import { ModalSelect } from './ModalSelect'
import { modalFileKey } from './submit'
import type { ApiComponent } from '../chat/messageComponents/apiComponent'
import type { FieldValue, FieldValues } from './fields'
import type { InteractionModal } from './modal'

/** What the fields of a modal read and change. */
export interface ModalForm {
    modal: InteractionModal
    guildId: string | undefined
    values: FieldValues
    /** The fields' problems, shown once a field changed or a submit was tried. */
    errors: Record<string, string | null>
    /** useIsFirstTextInputInModal: the field that takes the keyboard as the modal opens. */
    firstInput: string | undefined
    setValue: (id: string, value: FieldValue) => void
    /** A file upload's files changed. */
    filesChanged: (id: string) => void
    /** A text display's link left the modal. */
    close: () => void
}

/** A label's name and description, which its field shows (LabelLayoutComponent). */
interface FieldLabel {
    label?: string
    description?: string | null
}

/** TextInputActionComponent: one line or a paragraph, with its label, or the label of the label around it. */
function ModalTextInput({
    id,
    component,
    form,
    named,
}: {
    id: string
    component: ApiComponent
    form: ModalForm
    named: FieldLabel
}) {
    const value = form.values[id]
    const props = {
        label: named.label ?? component.label,
        description: named.description ?? undefined,
        required: component.required,
        errorMessage: form.errors[id] ?? undefined,
        placeholder: component.placeholder,
        maxLength: component.max_length,
        editable: !component.disabled,
        defaultValue: value?.kind === 'text' ? value.text : '',
        autoFocus: form.firstInput === id,
        onChangeText: (text: string) =>
            form.setValue(id, { kind: 'text', text }),
    }
    return component.style === TextInputStyle.PARAGRAPH ? (
        <TextAreaField {...props} />
    ) : (
        <TextField {...props} clearable />
    )
}

/** RadioGroupActionComponent: one option of a list, and Clear selection for one that is not required. */
function ModalRadioGroup({
    id,
    component,
    form,
}: {
    id: string
    component: ApiComponent
    form: ModalForm
}) {
    const value = form.values[id]
    const selected = value?.kind === 'radio' ? value.value : null
    const pick = (next: string | null) =>
        form.setValue(id, { kind: 'radio', value: next })
    return (
        <View style={styles.group}>
            <TableRadioGroup value={selected} onChange={pick}>
                {(component.options ?? []).map(option => (
                    <TableRadioRow
                        key={option.value}
                        value={option.value}
                        label={option.label}
                        subLabel={option.description ?? undefined}
                    />
                ))}
            </TableRadioGroup>
            {!component.required && selected !== null && (
                <TableRow
                    icon={<TableRowIcon name="XSmallIcon" />}
                    label={t('modal.clearSelection')}
                    start
                    end
                    onPress={() => pick(null)}
                />
            )}
        </View>
    )
}

/** CheckboxGroupActionComponent: options checked up to max_values. */
function ModalCheckboxGroup({
    id,
    component,
    form,
}: {
    id: string
    component: ApiComponent
    form: ModalForm
}) {
    const value = form.values[id]
    const checked = value?.kind === 'checkboxes' ? value.values : []
    const max = component.max_values ?? component.options?.length ?? 0
    return (
        <TableRowGroup>
            {(component.options ?? []).map(option => {
                const on = checked.includes(option.value)
                return (
                    <TableCheckboxRow
                        key={option.value}
                        label={option.label}
                        subLabel={option.description ?? undefined}
                        checked={on}
                        disabled={!on && checked.length >= max}
                        onPress={next =>
                            form.setValue(id, {
                                kind: 'checkboxes',
                                values: next
                                    ? [...checked, option.value]
                                    : checked.filter(
                                          other => other !== option.value,
                                      ),
                            })
                        }
                    />
                )
            })}
        </TableRowGroup>
    )
}

/** The input of a field without a text input's own label: selects, choices and files. */
function ModalInput({
    id,
    component,
    form,
}: {
    id: string
    component: ApiComponent
    form: ModalForm
}) {
    const value = form.values[id]
    if (SELECT_COMPONENT_TYPES.has(component.type))
        return (
            <ModalSelect
                sheetKey={`modal-select-${form.modal.id}`}
                channelId={form.modal.channel_id}
                component={component}
                picked={value?.kind === 'select' ? value.picked : []}
                invalid={!!form.errors[id]}
                onPick={picked => form.setValue(id, { kind: 'select', picked })}
            />
        )
    switch (component.type) {
        case ComponentType.RADIO_GROUP:
            return <ModalRadioGroup id={id} component={component} form={form} />
        case ComponentType.CHECKBOX_GROUP:
            return (
                <ModalCheckboxGroup id={id} component={component} form={form} />
            )
        case ComponentType.COLOR_PICKER:
            return (
                <ModalColorPicker
                    component={component}
                    color={value?.kind === 'color' ? value.color : null}
                    onChange={color =>
                        form.setValue(id, { kind: 'color', color })
                    }
                />
            )
        case ComponentType.FILE_UPLOAD:
            return (
                <ModalFileUpload
                    component={component}
                    channelId={form.modal.channel_id}
                    uploadKey={modalFileKey(form.modal, id)}
                    onChange={() => form.filesChanged(id)}
                />
            )
        default:
            return null
    }
}

/** A field: a text input or a checkbox names itself, the others go in Input with the label's name and problem. */
function ModalField({
    id,
    component,
    form,
    named,
}: {
    id: string
    component: ApiComponent
    form: ModalForm
    named: FieldLabel
}) {
    if (component.type === ComponentType.TEXT_INPUT)
        return (
            <ModalTextInput
                id={id}
                component={component}
                form={form}
                named={named}
            />
        )
    if (component.type === ComponentType.CHECKBOX) {
        const value = form.values[id]
        return (
            <Checkbox
                label={named.label ?? ''}
                description={named.description ?? undefined}
                checked={value?.kind === 'checkbox' && value.checked}
                onToggle={checked =>
                    form.setValue(id, { kind: 'checkbox', checked })
                }
            />
        )
    }
    return (
        <Input
            label={named.label}
            description={named.description ?? undefined}
            required={isRequired(component)}
            errorMessage={form.errors[id] ?? undefined}
        >
            <ModalInput id={id} component={component} form={form} />
        </Input>
    )
}

/** renderComponent of a modal: action rows and labels hold the fields; text displays are markdown. */
export function ModalComponent({
    id,
    component,
    form,
}: {
    id: string
    component: ApiComponent
    form: ModalForm
}) {
    switch (component.type) {
        case ComponentType.ACTION_ROW:
            return (
                <>
                    {(component.components ?? []).map((child, index) => {
                        const childId = childPath(id, index)
                        return (
                            <ModalField
                                key={childId}
                                id={childId}
                                component={child}
                                form={form}
                                named={{}}
                            />
                        )
                    })}
                </>
            )
        case ComponentType.LABEL:
            return component.component ? (
                <ModalField
                    id={childPath(id, 0)}
                    component={component.component}
                    form={form}
                    named={component}
                />
            ) : null
        case ComponentType.TEXT_DISPLAY:
            return (
                <MarkdownText
                    content={component.content ?? ''}
                    guildId={form.guildId}
                    onLeave={form.close}
                />
            )
        default:
            return null
    }
}

const styles = StyleSheet.create(theme => ({
    group: { gap: theme.space.PX_8 },
}))
