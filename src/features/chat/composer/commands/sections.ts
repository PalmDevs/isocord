import { computeHistory, rankedKeys } from '../../../../core/frecency'
import { t } from '../../../../i18n'
import { BUILT_IN_APPLICATION_ID } from './builtins'
import type { UsageHistory } from '../../../../core/frecency'
import type { IndexApplication } from '../../../../stores/commandIndex'
import type { Command } from './catalog'

/** BuiltInSectionId.FRECENCY: the section of the most used commands. */
export const RECENT_SECTION_ID = '-2'
/** DISCOVERY_COMMANDS_FRECENCY_LIMIT. */
const RECENT_COMMANDS = 5
/** SUB_COMMAND_KEY_SEPARATOR: between a command's id and its sub-command's names in a frecency key. */
const SUB_COMMAND_SEPARATOR = '\0'

/** A section of the command list, and its node in the category rail. */
export interface CommandSection {
    id: string
    name: string
    kind: 'recent' | 'builtin' | 'app'
    application?: IndexApplication
}

/** ApplicationCommandFrecencyStore's key: the id and sub-command path, and the guild of a guild's own command. */
export function frecencyKey(command: Command): string {
    const key = [command.id, ...command.path].join(SUB_COMMAND_SEPARATOR)
    const guildId = command.root?.guild_id
    return guildId ? `${key}:${guildId}` : key
}

/** The most used of the channel's commands, best first. */
function recentCommands(commands: Command[], history: UsageHistory): Command[] {
    const byKey = new Map(
        commands.map(command => [frecencyKey(command), command]),
    )
    return rankedKeys(computeHistory(history, Date.now(), 'command'))
        .flatMap(key => byKey.get(key) ?? [])
        .slice(0, RECENT_COMMANDS)
}

/**
 * ApplicationCommandDiscovery's sections: Frequently Used, Built-In, then each application by name. Sections without
 * commands are left out.
 */
export function commandSections(
    commands: Command[],
    history: UsageHistory,
    recentName = t('commands.frequentlyUsed'),
): Array<{ section: CommandSection; commands: Command[] }> {
    const recent = recentCommands(commands, history)
    const builtins = commands.filter(command => command.builtin)
    const apps = new Map<
        string,
        { application?: IndexApplication; commands: Command[] }
    >()
    for (const command of commands) {
        if (command.builtin) continue
        const app = apps.get(command.applicationId) ?? {
            application: command.application,
            commands: [],
        }
        app.commands.push(command)
        apps.set(command.applicationId, app)
    }
    const appSections = [...apps.entries()]
        .map(([id, app]) => ({
            section: {
                id,
                name: app.application?.name ?? id,
                kind: 'app' as const,
                application: app.application,
            },
            commands: app.commands,
        }))
        .sort((a, b) => a.section.name.localeCompare(b.section.name))
    return [
        {
            section: {
                id: RECENT_SECTION_ID,
                name: recentName,
                kind: 'recent' as const,
            },
            commands: recent,
        },
        {
            section: {
                id: BUILT_IN_APPLICATION_ID,
                name: t('commands.builtIn'),
                kind: 'builtin' as const,
            },
            commands: builtins,
        },
        ...appSections,
    ].filter(entry => entry.commands.length > 0)
}
