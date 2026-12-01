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
test('reads the notification settings native reads', () => {
    expect(read(0x3a, 4, 0x38, 1, 0x48, 2)).toMatchObject({
        reactionNotifications: 1,
        customStatusPushNotifications: 2,
    })
    expect(read(0x3a, 0)).toMatchObject({
        reactionNotifications: 0,
        customStatusPushNotifications: 0,
    })
    expect(read(0x32, 2, 0x08, 1)).not.toHaveProperty('reactionNotifications')
})

test('writes them under the same fields, and nothing for the default', () => {
    const bytes = (value: Uint8Array) => Array.from(value)
    const { reactionNotifications, customStatusPushNotifications } =
        USER_SETTINGS
    expect(bytes(writeSetting(reactionNotifications, 1))).toEqual([0x38, 1])
    expect(bytes(writeSetting(customStatusPushNotifications, 2))).toEqual([
        0x48, 2,
    ])
    expect(bytes(writeSetting(reactionNotifications, 0))).toEqual([])
})
