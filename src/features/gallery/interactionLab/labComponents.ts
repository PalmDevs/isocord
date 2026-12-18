import { ChannelType } from '../../../core/discord/channelType'
import {
    ButtonStyle,
    ComponentType,
    MenuActionItemStyle,
    SelectDefaultValueType,
    TextInputStyle,
} from '../../../core/discord/components'
import { BOT } from '../chatShowcase/fixtures'
import { FormStyle, FRUITS } from './labCommands'
import { LAB_APP } from './labWorld'
import type { ApiComponent } from '../../chat/messageComponents/apiComponent'
import type { InteractionModal } from '../../interactionModal/modal'

/** The custom ids the lab's buttons and selects send, which the app answers by. */
export const LabCustomId = {
    COUNT: 'lab-count',
    REPLY: 'lab-reply',
    FORM: 'lab-form',
    FAIL: 'lab-fail',
    FRUIT: 'lab-fruit',
    PEOPLE: 'lab-people',
    FORM_MODAL: 'lab-form-modal',
} as const

/** How many of the fruit select may be picked. */
const FRUIT_PICKS = 3
/** The modal's longer text's limit, to see the counter. */
const STORY_MAX_LENGTH = 200
const NAME_MIN_LENGTH = 2
/** How many files the modal takes. */
const MAX_FILES = 2
/** The accent color picker's colour to start with (#57F287). */
const LAB_ACCENT = 0x57f287
/** The checkbox group's limits. */
const TOPICS_MIN = 1
const TOPICS_MAX = 2

const row = (...components: ApiComponent[]): ApiComponent => ({
    type: ComponentType.ACTION_ROW,
    components,
})

const label = (
    text: string,
    description: string | undefined,
    component: ApiComponent,
): ApiComponent => ({
    type: ComponentType.LABEL,
    label: text,
    description,
    component,
})

/** What the buttons message shows: the counter, and the picks of its selects. */
export interface ButtonsState {
    count: number
    fruits: string[]
    people: string[]
}

const fruitOptions = (picks: string[] = []) =>
    FRUITS.map(name => ({
        label: name,
        value: name.toLowerCase(),
        default: picks.includes(name.toLowerCase()),
    }))

/** Returns the answer to `/buttons`: buttons that each answer differently, and two selects showing what was picked. */
export function buttonsComponents({
    count,
    fruits,
    people,
}: ButtonsState): ApiComponent[] {
    return [
        row(
            {
                type: ComponentType.BUTTON,
                style: ButtonStyle.PRIMARY,
                label: `Pressed ${count} times`,
                custom_id: LabCustomId.COUNT,
            },
            {
                type: ComponentType.BUTTON,
                style: ButtonStyle.SECONDARY,
                label: 'Reply',
                custom_id: LabCustomId.REPLY,
            },
            {
                type: ComponentType.BUTTON,
                style: ButtonStyle.SUCCESS,
                label: 'Open a form',
                custom_id: LabCustomId.FORM,
            },
            {
                type: ComponentType.BUTTON,
                style: ButtonStyle.DESTRUCTIVE,
                label: 'Fail',
                custom_id: LabCustomId.FAIL,
            },
        ),
        row({
            type: ComponentType.STRING_SELECT,
            custom_id: LabCustomId.FRUIT,
            placeholder: `Up to ${FRUIT_PICKS} fruits`,
            min_values: 1,
            max_values: FRUIT_PICKS,
            options: fruitOptions(fruits),
        }),
        row({
            type: ComponentType.USER_SELECT,
            custom_id: LabCustomId.PEOPLE,
            placeholder: 'Someone',
            default_values: people.map(id => ({
                id,
                type: SelectDefaultValueType.USER,
            })),
        }),
    ]
}

/** A Menu Action Item: the app answers with its custom id. */
const menuItem = (
    label: string,
    fields: Partial<ApiComponent> = {},
): ApiComponent => ({
    type: ComponentType.MENU_ACTION_ITEM,
    label,
    custom_id: `lab-menu-${label.toLowerCase()}`,
    ...fields,
})

/** An overflow menu with every item style, a heading, a description, an emoji and a disabled item. */
const overflowMenu = (): ApiComponent => ({
    type: ComponentType.OVERFLOW_MENU,
    groups: [
        {
            components: [
                menuItem('Edit', { emoji: { name: '✏️' } }),
                menuItem('Pin', {
                    description: 'Keeps it at the top of the channel',
                }),
                menuItem('Archive', { disabled: true }),
            ],
        },
        {
            label: 'Danger zone',
            components: [
                menuItem('Delete', { style: MenuActionItemStyle.DANGER }),
            ],
        },
        {
            components: [
                {
                    type: ComponentType.MENU_ACTION_ITEM,
                    style: MenuActionItemStyle.LINK,
                    label: 'Open the docs',
                    url: 'https://docs.discord.com/developers/components/reference',
                },
            ],
        },
    ],
})

/** Returns the answer to `/layout`: collapsibles, and overflow menus in a section and in an action row. */
export function layoutComponents(): ApiComponent[] {
    return [
        {
            type: ComponentType.CONTAINER,
            components: [
                {
                    type: ComponentType.SECTION,
                    components: [
                        {
                            type: ComponentType.TEXT_DISPLAY,
                            content:
                                '**Release notes**\nAn overflow menu as a section accessory.',
                        },
                    ],
                    accessory: overflowMenu(),
                },
                {
                    type: ComponentType.COLLAPSIBLE,
                    items: [
                        {
                            label: 'What changed?',
                            description: 'Collapsibles open and close in place',
                            expanded: true,
                            components: [
                                {
                                    type: ComponentType.TEXT_DISPLAY,
                                    content:
                                        'A new dashboard, faster reminders and fewer bugs.',
                                },
                            ],
                        },
                        {
                            label: 'Known issues',
                            components: [
                                {
                                    type: ComponentType.TEXT_DISPLAY,
                                    content:
                                        'Reminders may arrive a minute late.',
                                },
                                row({
                                    type: ComponentType.BUTTON,
                                    style: ButtonStyle.SECONDARY,
                                    label: 'Reply',
                                    custom_id: LabCustomId.REPLY,
                                }),
                            ],
                        },
                    ],
                },
            ],
        },
        row(
            {
                type: ComponentType.BUTTON,
                style: ButtonStyle.PRIMARY,
                label: 'Open a form',
                custom_id: LabCustomId.FORM,
            },
            overflowMenu(),
        ),
    ]
}

/** Every field a modal has, each in a Label. */
const LABELLED_FIELDS: ApiComponent[] = [
    {
        type: ComponentType.TEXT_DISPLAY,
        content:
            'Every field a modal can hold. **Submit** sends them to the lab app, which writes them back.',
    },
    label('Name', 'Required, at least two characters', {
        type: ComponentType.TEXT_INPUT,
        custom_id: 'name',
        style: TextInputStyle.SMALL,
        required: true,
        min_length: NAME_MIN_LENGTH,
        placeholder: 'Your name',
    }),
    label('Story', undefined, {
        type: ComponentType.TEXT_INPUT,
        custom_id: 'story',
        style: TextInputStyle.PARAGRAPH,
        max_length: STORY_MAX_LENGTH,
        value: 'A text input can start filled in.',
    }),
    label('Fruits', 'A string select, several picks', {
        type: ComponentType.STRING_SELECT,
        custom_id: 'fruits',
        required: true,
        min_values: 1,
        max_values: FRUIT_PICKS,
        options: fruitOptions(['mango']),
    }),
    label('Person', undefined, {
        type: ComponentType.USER_SELECT,
        custom_id: 'person',
        default_values: [{ id: BOT.id, type: SelectDefaultValueType.USER }],
    }),
    label('Channel', 'Two are named general', {
        type: ComponentType.CHANNEL_SELECT,
        custom_id: 'channel',
        channel_types: [ChannelType.GUILD_TEXT, ChannelType.GUILD_VOICE],
    }),
    label('Size', 'A radio group, not required', {
        type: ComponentType.RADIO_GROUP,
        custom_id: 'size',
        options: [
            { label: 'Small', value: 'small' },
            { label: 'Medium', value: 'medium', description: 'The usual' },
            { label: 'Large', value: 'large' },
        ],
    }),
    label('Topics', `Pick ${TOPICS_MIN} or ${TOPICS_MAX}`, {
        type: ComponentType.CHECKBOX_GROUP,
        custom_id: 'topics',
        required: true,
        min_values: TOPICS_MIN,
        max_values: TOPICS_MAX,
        options: [
            { label: 'Bugs', value: 'bugs' },
            { label: 'Ideas', value: 'ideas', description: 'New things' },
            { label: 'Praise', value: 'praise' },
        ],
    }),
    label('Subscribe to updates', 'A single checkbox', {
        type: ComponentType.CHECKBOX,
        custom_id: 'subscribe',
        default: true,
    }),
    label('Accent', 'A color picker, required', {
        type: ComponentType.COLOR_PICKER,
        custom_id: 'accent',
        required: true,
        default: LAB_ACCENT,
    }),
    label('Banner', 'A color picker, not required', {
        type: ComponentType.COLOR_PICKER,
        custom_id: 'banner',
        required: false,
    }),
    label('Files', 'Picked here, but uploads fail in the lab', {
        type: ComponentType.FILE_UPLOAD,
        custom_id: 'files',
        min_values: 1,
        max_values: MAX_FILES,
    }),
]

/** The older modal: text inputs in action rows, each with its own label. */
const LEGACY_FIELDS: ApiComponent[] = [
    row({
        type: ComponentType.TEXT_INPUT,
        custom_id: 'title',
        label: 'Title',
        style: TextInputStyle.SMALL,
        required: true,
    }),
    row({
        type: ComponentType.TEXT_INPUT,
        custom_id: 'body',
        label: 'Body',
        style: TextInputStyle.PARAGRAPH,
        placeholder: 'Optional',
    }),
]

/** Returns the modal `/form` and the form button answer with. */
export function labModal(
    id: string,
    channelId: string,
    style: string,
    nonce: string | undefined,
): InteractionModal {
    return {
        id,
        channel_id: channelId,
        custom_id: LabCustomId.FORM_MODAL,
        title: style === FormStyle.LEGACY ? 'Feedback' : 'Every field',
        components:
            style === FormStyle.LEGACY ? LEGACY_FIELDS : LABELLED_FIELDS,
        application: {
            id: LAB_APP.id,
            name: LAB_APP.name,
            icon: null,
            bot: { id: BOT.id, username: BOT.username, avatar: null },
        },
        nonce,
    }
}
