import { ChannelType } from '../../../core/discord/channelType'
import {
    CommandOptionType,
    CommandType,
    IntegrationType,
} from '../../../core/discord/commands'
import { LAB_APP } from './labWorld'
import type {
    CommandIndex,
    CommandOption,
    IndexCommand,
} from '../../../stores/commandIndex'

/** The lab's commands, by name: what each one tries out. */
export const LabCommand = {
    ECHO: 'echo',
    PICK: 'pick',
    OPTIONS: 'options',
    FORM: 'form',
    BUTTONS: 'buttons',
    THINK: 'think',
    FAIL: 'fail',
    SECRET: 'secret',
    SETTINGS: 'settings',
    LAYOUT: 'layout',
} as const

/** The `/form` styles: Label-wrapped fields, or the older text inputs in action rows. */
export const FormStyle = { LABELS: 'labels', LEGACY: 'legacy' } as const

/** What `/options fruit` and the fruit select offer. */
export const FRUITS = [
    'Apple',
    'Apricot',
    'Banana',
    'Blueberry',
    'Cherry',
    'Grape',
    'Lemon',
    'Mango',
    'Orange',
    'Peach',
    'Pear',
    'Plum',
]

const option = (
    type: CommandOption['type'],
    name: string,
    description: string,
    extra: Partial<CommandOption> = {},
): CommandOption => ({ type, name, description, ...extra })

const T = CommandOptionType

/** The lab's command ids count up from this one. */
const FIRST_COMMAND_ID = 950000000000000000n
let ids = 0
const command = (
    name: string,
    description: string,
    options: CommandOption[] = [],
): IndexCommand => ({
    id: String(FIRST_COMMAND_ID + BigInt(++ids)),
    application_id: LAB_APP.id,
    version: '1',
    type: CommandType.CHAT,
    name,
    description,
    options,
    integration_types: [IntegrationType.GUILD_INSTALL],
})

const COMMANDS: IndexCommand[] = [
    command(LabCommand.ECHO, 'Sends the text back. Try @ and # in it.', [
        option(T.STRING, 'text', 'What to send back', { required: true }),
    ]),
    command(
        LabCommand.PICK,
        'Says which channel it got. Two are named general: text and voice.',
        [
            option(T.CHANNEL, 'channel', 'A text or voice channel', {
                required: true,
                channel_types: [
                    ChannelType.GUILD_TEXT,
                    ChannelType.GUILD_VOICE,
                ],
            }),
        ],
    ),
    command(LabCommand.OPTIONS, 'Every kind of option, sent back as read', [
        option(T.STRING, 'text', '2 to 20 characters', {
            required: true,
            min_length: 2,
            max_length: 20,
        }),
        option(T.INTEGER, 'count', 'A whole number from 1 to 10', {
            required: true,
            min_value: 1,
            max_value: 10,
        }),
        option(T.NUMBER, 'ratio', 'Any number'),
        option(T.BOOLEAN, 'flag', 'True or false'),
        option(T.USER, 'user', 'Someone in the server'),
        option(T.ROLE, 'role', 'A role'),
        option(T.MENTIONABLE, 'who', 'Someone or a role'),
        option(T.CHANNEL, 'where', 'Any channel, categories too'),
        option(T.STRING, 'color', 'One of three', {
            choices: [
                { name: 'Red', value: 'red' },
                { name: 'Green', value: 'green' },
                { name: 'Blue', value: 'blue' },
            ],
        }),
        option(T.STRING, 'fruit', 'Asks the app as you type', {
            autocomplete: true,
        }),
        option(T.ATTACHMENT, 'file', 'Picked, but uploads fail in the lab'),
    ]),
    command(LabCommand.FORM, 'Answers with a modal', [
        option(T.STRING, 'style', 'Which fields the modal has', {
            choices: [
                { name: 'Every field (labels)', value: FormStyle.LABELS },
                { name: 'Text inputs (action rows)', value: FormStyle.LEGACY },
            ],
        }),
    ]),
    command(LabCommand.BUTTONS, 'Answers with buttons and selects'),
    command(LabCommand.LAYOUT, 'Answers with collapsibles and overflow menus'),
    command(LabCommand.THINK, 'Thinks for 3 seconds, then answers'),
    command(LabCommand.FAIL, 'The app fails to answer'),
    command(LabCommand.SECRET, 'Answers only you (ephemeral)'),
    command(LabCommand.SETTINGS, 'Sub-commands and a group', [
        option(T.SUB_COMMAND, 'show', 'Shows the settings'),
        option(T.SUB_COMMAND_GROUP, 'set', 'Changes a setting', {
            options: [
                option(T.SUB_COMMAND, 'name', 'Sets the name', {
                    options: [
                        option(T.STRING, 'value', 'The new name', {
                            required: true,
                        }),
                    ],
                }),
                option(T.SUB_COMMAND, 'theme', 'Sets the theme', {
                    options: [
                        option(T.STRING, 'value', 'Light or dark', {
                            required: true,
                            choices: [
                                { name: 'Light', value: 'light' },
                                { name: 'Dark', value: 'dark' },
                            ],
                        }),
                    ],
                }),
            ],
        }),
    ]),
]

/** The lab server's command index: its one application and its commands. */
export const LAB_COMMAND_INDEX: CommandIndex = {
    applications: [LAB_APP],
    application_commands: COMMANDS,
    version: '1',
}

/** An index with no commands: the user's own apps and a channel's, which the lab has none of. */
export const EMPTY_COMMAND_INDEX: CommandIndex = {
    applications: [],
    application_commands: [],
}
