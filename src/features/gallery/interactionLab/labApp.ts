import { Endpoint } from '../../../core/api/paths'
import { ChannelType } from '../../../core/discord/channelType'
import { CommandOptionType } from '../../../core/discord/commands'
import {
    ComponentType,
    InteractionType,
} from '../../../core/discord/components'
import { MessageFlag, MessageType } from '../../../core/discord/messages'
import { SECOND } from '../../../core/time'
import { createNonce } from '../../chat/composer/outbox/outbox'
import { BOT, GUILD, GUILD_ID, ME } from '../chatShowcase/fixtures'
import {
    EMPTY_COMMAND_INDEX,
    FormStyle,
    FRUITS,
    LAB_COMMAND_INDEX,
    LabCommand,
} from './labCommands'
import {
    buttonsComponents,
    LabCustomId,
    labModal,
    layoutComponents,
} from './labComponents'
import { LAB_APP, LAB_CHANNEL_ID, LAB_CHANNELS, seedLabWorld } from './labWorld'
import { createSandboxSession } from './sandboxSession'
import type { RequestOptions } from '../../../core/api/rest'
import type { GatewayEvents } from '../../../core/gateway/events'
import type { Session } from '../../../core/session'
import type { InteractionOption } from '../../chat/composer/commands/payload'
import type { RichMessage } from '../../chat/rows/rich'
import type { ButtonsState } from './labComponents'
import type { SandboxRoute } from './sandboxSession'

/** How long the app takes to answer, so the waiting states show. */
const LATENCY_MS = 400
/** How long `/think` thinks before its answer. */
const THINK_MS = 3 * SECOND
/** The autocomplete's most choices (the API's limit). */
const MAX_CHOICES = 25

/** The fields of POST /interactions that the app reads. */
interface InteractionBody {
    type: number
    nonce: string
    channel_id: string
    message_id?: string
    data: {
        name?: string
        custom_id?: string
        component_type?: number
        values?: string[]
        options?: InteractionOption[]
        components?: SubmittedComponent[]
    }
}

/** A submitted modal component (getData's shape). */
interface SubmittedComponent {
    type: number
    custom_id?: string
    value?: string | number | boolean | null
    values?: Array<string | number> | null
    components?: SubmittedComponent[]
    component?: SubmittedComponent
}

/** Returns a command's sub-command names and its options with values. */
function flatten(options: InteractionOption[] = []): {
    path: string[]
    leaves: InteractionOption[]
} {
    const nested = options.find(
        option =>
            option.type === CommandOptionType.SUB_COMMAND ||
            option.type === CommandOptionType.SUB_COMMAND_GROUP,
    )
    if (!nested) return { path: [], leaves: options }
    const inner = flatten(nested.options)
    return { path: [nested.name, ...inner.path], leaves: inner.leaves }
}

/** What a sent value names, so the chat shows it as a mention. */
type ValueKind = 'user' | 'role' | 'channel' | 'mentionable' | 'plain'

/** Returns what a command option's value names. Option and component types share numbers, so each has its own. */
function optionKind(type: number): ValueKind {
    switch (type) {
        case CommandOptionType.USER:
            return 'user'
        case CommandOptionType.ROLE:
            return 'role'
        case CommandOptionType.CHANNEL:
            return 'channel'
        case CommandOptionType.MENTIONABLE:
            return 'mentionable'
        default:
            return 'plain'
    }
}

/** Returns what a submitted modal component's values name. */
function componentKind(type: number): ValueKind {
    switch (type) {
        case ComponentType.USER_SELECT:
            return 'user'
        case ComponentType.ROLE_SELECT:
            return 'role'
        case ComponentType.CHANNEL_SELECT:
            return 'channel'
        case ComponentType.MENTIONABLE_SELECT:
            return 'mentionable'
        default:
            return 'plain'
    }
}

/** Returns a sent value as a mention of its kind, or as code. */
function mentionOf(kind: ValueKind, value: unknown): string {
    const id = String(value)
    switch (kind) {
        case 'user':
            return `<@${id}>`
        case 'role':
            return `<@&${id}>`
        case 'channel':
            return `<#${id}>`
        case 'mentionable':
            return GUILD.roles[id] ? `<@&${id}>` : `<@${id}>`
        case 'plain':
            return `\`${id}\``
    }
}

/** Returns a modal's submitted fields, one line each. */
function describeSubmission(components: SubmittedComponent[]): string[] {
    return components.flatMap(component => {
        if (component.components)
            return describeSubmission(component.components)
        if (component.component)
            return describeSubmission([component.component])
        if (!component.custom_id) return []
        const values = component.values ?? [component.value]
        const kind = componentKind(component.type)
        const shown = values.map(value => mentionOf(kind, value))
        return [`**${component.custom_id}**: ${shown.join(', ') || 'nothing'}`]
    })
}

/** The lab's application and the gateway around it. Answers the sandbox's requests as a bot and Discord would. */
class LabApp {
    private buttons: ButtonsState = { count: 0, fruits: [], people: [] }
    /** Answers still on their way, dropped as the lab closes. */
    private readonly timers = new Set<ReturnType<typeof setTimeout>>()
    private readonly history: RichMessage[]

    constructor(private readonly session: () => Session) {
        // Newest first, as the API pages it.
        this.history = [
            this.botMessage({
                flags: MessageFlag.IS_COMPONENTS_V2,
                components: layoutComponents(),
            }),
            this.botMessage({
                content: 'Buttons and selects, as `/buttons` answers:',
                components: buttonsComponents(this.buttons),
            }),
            this.botMessage({
                content:
                    "The **interaction lab**. Type `/` for the Lab App's commands. Nothing here reaches your account: the app is fake and answers in the app.",
            }),
        ]
    }

    readonly route: SandboxRoute = (method, path, options) => {
        const answer = (value: unknown) => Promise.resolve(value)
        if (method === 'GET') {
            if (path === Endpoint.commandIndexGuild(GUILD_ID))
                return answer(LAB_COMMAND_INDEX)
            if (
                path === Endpoint.commandIndexUser ||
                path === Endpoint.commandIndexChannel(LAB_CHANNEL_ID)
            )
                return answer(EMPTY_COMMAND_INDEX)
            if (path === Endpoint.channelMessages(LAB_CHANNEL_ID))
                return answer(options.query?.before ? [] : this.history)
            return undefined
        }
        if (method !== 'POST') return undefined
        if (path === Endpoint.channelMessages(LAB_CHANNEL_ID))
            return answer(this.sendMessage(options))
        if (
            path === Endpoint.channelTyping(LAB_CHANNEL_ID) ||
            path.endsWith('/ack')
        )
            return answer(null)
        if (path === Endpoint.interactions) {
            this.interact(options.body as InteractionBody)
            return answer(null)
        }
        return undefined
    }

    private emit<K extends keyof GatewayEvents>(
        type: K,
        payload: GatewayEvents[K],
    ) {
        this.session().gateway.dispatch.emit(type, payload)
    }

    private later(run: () => void, ms = LATENCY_MS) {
        const timer = setTimeout(() => {
            this.timers.delete(timer)
            run()
        }, ms)
        this.timers.add(timer)
    }

    /** Drops the answers still on their way. */
    readonly dispose = () => {
        for (const timer of this.timers) clearTimeout(timer)
        this.timers.clear()
    }

    private botMessage(fields: Partial<RichMessage>): RichMessage {
        return {
            id: createNonce(),
            channel_id: LAB_CHANNEL_ID,
            guild_id: GUILD_ID,
            author: BOT,
            content: '',
            timestamp: new Date().toISOString(),
            type: MessageType.DEFAULT,
            flags: 0,
            application_id: LAB_APP.id,
            ...fields,
        }
    }

    /** POST /channels/:id/messages: the message as sent, which the gateway echoes. */
    private sendMessage({ body }: RequestOptions): RichMessage {
        const sent = body as {
            content?: string
            nonce?: string
            flags?: number
        }
        const message: RichMessage = {
            ...this.botMessage({ content: sent.content ?? '' }),
            author: ME,
            nonce: sent.nonce,
            flags: sent.flags ?? 0,
            application_id: undefined,
        }
        this.later(() => this.emit('MESSAGE_CREATE', message))
        return message
    }

    private interact(body: InteractionBody) {
        const id = createNonce()
        if (body.type !== InteractionType.APPLICATION_COMMAND_AUTOCOMPLETE)
            this.later(() =>
                this.emit('INTERACTION_CREATE', { id, nonce: body.nonce }),
            )
        switch (body.type) {
            case InteractionType.APPLICATION_COMMAND:
                return this.command(body, id)
            case InteractionType.APPLICATION_COMMAND_AUTOCOMPLETE:
                return this.autocomplete(body)
            case InteractionType.MESSAGE_COMPONENT:
                return this.press(body, id)
            case InteractionType.MODAL_SUBMIT:
                return this.reply(body, id, {
                    content: [
                        'Form received:',
                        ...describeSubmission(body.data.components ?? []),
                    ].join('\n'),
                })
        }
    }

    /** Answers with a message carrying the interaction's nonce, which replaces "Sending command...". */
    private reply(
        { nonce }: InteractionBody,
        id: string,
        fields: Partial<RichMessage>,
    ) {
        this.later(() => {
            this.emit('MESSAGE_CREATE', this.botMessage({ nonce, ...fields }))
            this.emit('INTERACTION_SUCCESS', { id, nonce })
        })
    }

    private fail({ nonce }: InteractionBody, id: string) {
        this.later(() => this.emit('INTERACTION_FAILURE', { id, nonce }))
    }

    private openModal(body: InteractionBody, id: string, style: string) {
        this.later(() => {
            this.emit(
                'INTERACTION_MODAL_CREATE',
                labModal(id, body.channel_id, style, body.nonce),
            )
            this.emit('INTERACTION_SUCCESS', { id, nonce: body.nonce })
        })
    }

    private command(body: InteractionBody, id: string) {
        const { path, leaves } = flatten(body.data.options)
        const value = (name: string) =>
            leaves.find(option => option.name === name)?.value
        const answer = (fields: Partial<RichMessage>) =>
            this.reply(body, id, {
                type: MessageType.CHAT_INPUT_COMMAND,
                interaction_metadata: {
                    name: [body.data.name, ...path].join(' '),
                    user: ME,
                },
                ...fields,
            })
        switch (body.data.name) {
            case LabCommand.ECHO:
                return answer({ content: String(value('text')) })
            case LabCommand.PICK: {
                const picked = LAB_CHANNELS.find(
                    channel => channel.id === value('channel'),
                )
                const kind =
                    picked?.type === ChannelType.GUILD_VOICE ? 'voice' : 'text'
                return answer({
                    content: `Got <#${String(value('channel'))}>, a ${kind} channel (id \`${String(value('channel'))}\`).`,
                })
            }
            case LabCommand.OPTIONS:
                return answer({
                    content: leaves
                        .map(
                            option =>
                                `**${option.name}**: ${mentionOf(optionKind(option.type), option.value)}`,
                        )
                        .join('\n'),
                })
            case LabCommand.FORM:
                return this.openModal(
                    body,
                    id,
                    String(value('style') ?? FormStyle.LABELS),
                )
            case LabCommand.BUTTONS:
                return answer({
                    content: 'Buttons and selects:',
                    components: buttonsComponents(this.buttons),
                })
            case LabCommand.LAYOUT:
                return answer({
                    flags: MessageFlag.IS_COMPONENTS_V2,
                    components: layoutComponents(),
                })
            case LabCommand.THINK:
                return this.think(body, id)
            case LabCommand.FAIL:
                return this.fail(body, id)
            case LabCommand.SECRET:
                return answer({
                    content: 'Only you can see this.',
                    flags: MessageFlag.EPHEMERAL,
                })
            case LabCommand.SETTINGS:
                return answer({
                    content: path.includes('set')
                        ? `Set ${path.at(-1)} to ${String(value('value'))}.`
                        : 'Name: Lab. Theme: dark.',
                })
        }
    }

    /** A deferred answer: "is thinking..." first, then the message edited in. */
    private think({ nonce }: InteractionBody, id: string) {
        const message = this.botMessage({
            nonce,
            type: MessageType.CHAT_INPUT_COMMAND,
            flags: MessageFlag.LOADING,
            interaction_metadata: { name: LabCommand.THINK, user: ME },
        })
        this.later(() => {
            this.emit('MESSAGE_CREATE', message)
            this.emit('INTERACTION_SUCCESS', { id, nonce })
        })
        this.later(
            () =>
                this.emit('MESSAGE_UPDATE', {
                    id: message.id,
                    channel_id: message.channel_id,
                    content: 'Done thinking.',
                    flags: 0,
                } as Partial<RichMessage> & { id: string; channel_id: string }),
            THINK_MS,
        )
    }

    private autocomplete({ nonce, data }: InteractionBody) {
        const typed = String(
            flatten(data.options).leaves.find(option => option.focused)
                ?.value ?? '',
        ).toLowerCase()
        const choices = FRUITS.filter(name =>
            name.toLowerCase().includes(typed),
        )
            .slice(0, MAX_CHOICES)
            .map(name => ({ name, value: name.toLowerCase() }))
        this.later(() =>
            this.emit('APPLICATION_COMMAND_AUTOCOMPLETE_RESPONSE', {
                nonce,
                choices,
            }),
        )
    }

    /** A button or select: each answers in its own way. */
    private press(body: InteractionBody, id: string) {
        const update = (next: Partial<ButtonsState>) => {
            this.buttons = { ...this.buttons, ...next }
            this.later(() => {
                if (body.message_id)
                    this.emit('MESSAGE_UPDATE', {
                        id: body.message_id,
                        channel_id: body.channel_id,
                        components: buttonsComponents(this.buttons),
                    } as Partial<RichMessage> & {
                        id: string
                        channel_id: string
                    })
                this.emit('INTERACTION_SUCCESS', { id, nonce: body.nonce })
            })
        }
        const values = body.data.values ?? []
        if (body.data.component_type === ComponentType.MENU_ACTION_ITEM)
            return this.reply(body, id, {
                content: `<@${ME.id}> chose \`${body.data.custom_id}\` from the menu.`,
            })
        switch (body.data.custom_id) {
            case LabCustomId.COUNT:
                return update({ count: this.buttons.count + 1 })
            case LabCustomId.FRUIT:
                return update({ fruits: values })
            case LabCustomId.PEOPLE:
                return update({ people: values })
            case LabCustomId.REPLY:
                return this.reply(body, id, {
                    content: `<@${ME.id}> pressed Reply.`,
                })
            case LabCustomId.FORM:
                return this.openModal(body, id, FormStyle.LABELS)
            case LabCustomId.FAIL:
                return this.fail(body, id)
        }
    }
}

/** Creates the lab's sandbox session, its fake server filled in and its application answering. Dispose it when done. */
export function createLabSession(): Session {
    let session: Session | null = null
    const app = new LabApp(() => session as Session)
    const created = createSandboxSession(ME.id, app.route, app.dispose)
    session = created
    seedLabWorld(created)
    return created
}
