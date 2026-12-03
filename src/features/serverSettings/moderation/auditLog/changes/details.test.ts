import { describe, expect, test } from 'bun:test'
import {
    AuditLogAction as A,
    auditLogTarget,
} from '../../../../../core/discord/auditLog'
import { Permission } from '../../../../../core/discord/permissions'
import { auditDetails } from './details'
import type { AuditLogEntry } from '../../../../../stores/auditLog'
import type { AuditLogContext } from './context'

const context: AuditLogContext = {
    guildId: '100',
    guildName: 'Server',
    roles: {},
    channels: { '1': { id: '1', type: 0, name: 'general' } },
    user: id => (id === '2' ? 'Ada' : undefined),
    named: {},
}

const entry = (
    action_type: number,
    rest: Partial<AuditLogEntry>,
): AuditLogEntry => ({
    id: '9',
    user_id: '2',
    target_id: '1',
    action_type,
    ...rest,
})

const lines = (item: AuditLogEntry) =>
    auditDetails(item, context).map(detail => ({
        text: detail.spans.map(span => span.text).join(''),
        items: detail.items,
    }))

describe('audit log details', () => {
    test('targets by action', () => {
        expect(auditLogTarget(A.CHANNEL_POSITION_UPDATE)).toBe('channel')
        expect(auditLogTarget(A.CHANNEL_OVERWRITE_DELETE)).toBe('overwrite')
        expect(auditLogTarget(A.MEMBER_ROLE_UPDATE)).toBe('user')
        expect(auditLogTarget(A.MESSAGE_PIN)).toBe('user')
        expect(auditLogTarget(A.INTEGRATION_DELETE)).toBe('integration')
        expect(auditLogTarget(A.AUTO_MODERATION_QUARANTINE_USER)).toBe('user')
        expect(auditLogTarget(A.GUILD_MIGRATE_PIN_PERMISSION)).toBe('guild')
    })

    test('words a reason and plural slowmode', () => {
        const result = lines(
            entry(A.CHANNEL_UPDATE, {
                reason: 'spam',
                changes: [
                    { key: 'rate_limit_per_user', old_value: 5, new_value: 0 },
                    { key: 'unknown_key', new_value: 1 },
                ],
            }),
        )
        expect(result.map(line => line.text)).toEqual([
            'With reason spam',
            'Disabled slowmode',
        ])
    })

    test('lists overwrite permissions for the role', () => {
        const [granted] = lines(
            entry(A.CHANNEL_OVERWRITE_UPDATE, {
                options: { id: '5', type: '0', role_name: 'Mods' },
                changes: [
                    {
                        key: 'allow',
                        old_value: '0',
                        new_value: String(Permission.VIEW_CHANNEL),
                    },
                ],
            }),
        )
        expect(granted).toEqual({
            text: 'Granted a permission for Mods',
            items: ['View Channel'],
        })
    })

    test('lists added roles', () => {
        const [added] = lines(
            entry(A.MEMBER_ROLE_UPDATE, {
                changes: [
                    { key: '$add', new_value: [{ id: '5', name: 'Mods' }] },
                ],
            }),
        )
        expect(added).toEqual({ text: 'Added a role', items: ['Mods'] })
    })

    test('shows only the reason of a deletion', () => {
        const result = lines(
            entry(A.CHANNEL_DELETE, {
                changes: [{ key: 'name', old_value: 'old' }],
            }),
        )
        expect(result).toEqual([])
    })

    test('names channels in server changes', () => {
        const [line] = lines(
            entry(A.GUILD_UPDATE, {
                changes: [{ key: 'system_channel_id', new_value: '1' }],
            }),
        )
        expect(line?.text).toBe(
            'Set the welcome notification channel to #general',
        )
    })
})
