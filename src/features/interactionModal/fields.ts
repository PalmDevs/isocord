import {
    ComponentType,
    SELECT_COMPONENT_TYPES,
} from '../../core/discord/components'
import { t } from '../../i18n'
import { childPath } from '../chat/messageComponents/apiComponent'
import {
    initialSelection,
    selectLimits,
} from '../chat/messageComponents/selectOptions'
import type { ApiComponent } from '../chat/messageComponents/apiComponent'
import type {
    SelectLookup,
    SelectOption,
} from '../chat/messageComponents/selectOptions'

/** A text input's longest value (the API's max_length limit), the `max` its length error names when it sets none. */
const TEXT_INPUT_MAX_LENGTH = 4000
/** A file upload's min_values and max_values when it sets none (the API's defaults). */
const FILE_UPLOAD_DEFAULT_VALUES = 1

/** LocalInteractionComponentStateStore's state of one field. */
export type FieldValue =
    | { kind: 'text'; text: string }
    | { kind: 'select'; picked: SelectOption[] }
    | { kind: 'radio'; value: string | null }
    | { kind: 'checkboxes'; values: string[] }
    | { kind: 'checkbox'; checked: boolean }
    /** A color picker's RGB colour, null while none is picked. */
    | { kind: 'color'; color: number | null }

/** The modal's field values, by component id (the path `childPath` gives). Files are in the uploads store. */
export type FieldValues = Record<string, FieldValue>

/** One field of the modal: an input and its id. */
export interface Field {
    id: string
    component: ApiComponent
}

/** The modal's inputs, in order: inside action rows and labels, the way transformComponents numbers them. */
export function modalFields(components: ApiComponent[]): Field[] {
    const fields: Field[] = []
    const visit = (component: ApiComponent, id: string) => {
        if (component.type === ComponentType.ACTION_ROW)
            component.components?.forEach((child, index) =>
                visit(child, childPath(id, index)),
            )
        else if (component.type === ComponentType.LABEL) {
            if (component.component)
                visit(component.component, childPath(id, 0))
        } else if (component.type !== ComponentType.TEXT_DISPLAY)
            fields.push({ id, component })
    }
    components.forEach((component, index) => visit(component, String(index)))
    return fields
}

/**
 * Whether a field must be filled. A color picker is unless it says not (its `required` defaults to true in
 * Discord's developer docs). The others keep the reference's reading.
 */
export const isRequired = (component: ApiComponent): boolean =>
    component.type === ComponentType.COLOR_PICKER
        ? component.required !== false
        : component.required === true

/** The state each field starts with: its `value`, `default` options or `default_values`. */
export function initialValue(
    component: ApiComponent,
    lookup: SelectLookup,
): FieldValue | undefined {
    if (component.type === ComponentType.TEXT_INPUT)
        return { kind: 'text', text: component.value ?? '' }
    if (SELECT_COMPONENT_TYPES.has(component.type))
        return {
            kind: 'select',
            picked: initialSelection(component, undefined, lookup),
        }
    if (component.type === ComponentType.RADIO_GROUP)
        return {
            kind: 'radio',
            value:
                component.options?.find(option => option.default)?.value ??
                null,
        }
    if (component.type === ComponentType.CHECKBOX_GROUP)
        return {
            kind: 'checkboxes',
            values: (component.options ?? [])
                .filter(option => option.default)
                .map(option => option.value),
        }
    if (component.type === ComponentType.CHECKBOX)
        return { kind: 'checkbox', checked: component.default === true }
    if (component.type === ComponentType.COLOR_PICKER)
        return {
            kind: 'color',
            color:
                typeof component.default === 'number'
                    ? component.default
                    : null,
        }
    return undefined
}

/** How many a checkbox group or select must pick, at least and at most. */
const countError = (
    count: number,
    min: number | undefined,
    max: number | undefined,
    required: boolean | undefined,
): string | null => {
    if (count === 0) return required ? t('modal.error.required') : null
    if (min !== undefined && count < min)
        return t('chat.components.selectAtLeast', { count: min })
    if (max !== undefined && count > max)
        return t('modal.error.selectAtMost', { count: max })
    return null
}

/** The file upload's limits, with the API's defaults. */
export const fileLimits = (component: ApiComponent) => ({
    min: component.min_values ?? FILE_UPLOAD_DEFAULT_VALUES,
    max: component.max_values ?? FILE_UPLOAD_DEFAULT_VALUES,
})

/** validateComponent in a modal: what is wrong with a field, or null. `files` counts a file upload's files. */
export function fieldError(
    component: ApiComponent,
    value: FieldValue | undefined,
    files: number,
): string | null {
    const { required } = component
    switch (value?.kind) {
        case 'text': {
            const length = value.text.length
            if (length === 0) return required ? t('modal.error.required') : null
            const min = component.min_length
            return min !== undefined && length < min
                ? t('modal.error.length', {
                      min,
                      max: component.max_length ?? TEXT_INPUT_MAX_LENGTH,
                  })
                : null
        }
        case 'select': {
            const { min, max } = selectLimits(component)
            return countError(value.picked.length, min, max, required)
        }
        case 'radio':
            return value.value === null && required
                ? t('modal.error.required')
                : null
        case 'checkboxes':
            return countError(
                value.values.length,
                component.min_values,
                component.max_values,
                required,
            )
        case 'checkbox':
            return null
        case 'color':
            return value.color === null && isRequired(component)
                ? t('modal.error.required')
                : null
    }
    if (component.type !== ComponentType.FILE_UPLOAD) return null
    const { min, max } = fileLimits(component)
    if (files === 0) return required ? t('modal.error.required') : null
    if (files < min) return t('modal.error.filesMin', { minValues: min })
    return files > max
        ? t(max === 1 ? 'modal.error.filesMaxOne' : 'modal.error.filesMax', {
              maxValues: max,
          })
        : null
}

/** The submitted value of one input, by its state (getData). */
function submittedInput(
    component: ApiComponent,
    value: FieldValue | undefined,
    files: number[] | undefined,
): Record<string, unknown> {
    const base = { type: component.type, custom_id: component.custom_id }
    switch (value?.kind) {
        case 'text':
            return { ...base, value: value.text }
        case 'select':
            return { ...base, values: value.picked.map(pick => pick.value) }
        case 'radio':
            return { ...base, value: value.value }
        case 'checkboxes':
            return { ...base, values: value.values }
        case 'checkbox':
            return { ...base, value: value.checked }
        case 'color':
            return { ...base, value: value.color }
    }
    return { ...base, values: files ?? [] }
}

/**
 * InteractionModalUtils.getData: the components as submitted, each input with its value. `files` holds the indexes
 * of each file upload's files in the submission's attachments.
 */
export function submittedComponents(
    components: ApiComponent[],
    values: FieldValues,
    files: Record<string, number[]>,
): unknown[] {
    const submit = (component: ApiComponent, id: string): unknown => {
        switch (component.type) {
            case ComponentType.ACTION_ROW:
                return {
                    type: component.type,
                    components: (component.components ?? []).map(
                        (child, index) => submit(child, childPath(id, index)),
                    ),
                }
            case ComponentType.LABEL:
                return {
                    type: component.type,
                    component:
                        component.component &&
                        submit(component.component, childPath(id, 0)),
                }
            case ComponentType.TEXT_DISPLAY:
                return { type: component.type }
            default:
                return submittedInput(component, values[id], files[id])
        }
    }
    return components.map((component, index) =>
        submit(component, String(index)),
    )
}
