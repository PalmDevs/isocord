/// <reference types="bun" />
import { expect, test } from 'bun:test'
import { bytesToBase64 } from '../../core/protobuf'
import {
    readCategories,
    readSettings,
    USER_SETTINGS,
    writeSetting,
} from './settingsProto'

const read = (...bytes: number[]) =>
    readSettings(
        readCategories(bytesToBase64(new Uint8Array(bytes))),
        USER_SETTINGS,
    )

// The bytes SyncedNotificationsTest.kt reads.
test('reads the reaction setting native reads', () => {
    expect(read(0x3a, 2, 0x38, 1)).toMatchObject({
        reactionNotifications: 1,
    })
    expect(read(0x3a, 0)).toMatchObject({
        reactionNotifications: 0,
    })
    expect(read(0x32, 2, 0x08, 1)).not.toHaveProperty('reactionNotifications')
})

test('writes it under the same field, and nothing for the default', () => {
    const bytes = (value: Uint8Array) => Array.from(value)
    const { reactionNotifications } = USER_SETTINGS
    expect(bytes(writeSetting(reactionNotifications, 1))).toEqual([0x38, 1])
    expect(bytes(writeSetting(reactionNotifications, 0))).toEqual([])
})
