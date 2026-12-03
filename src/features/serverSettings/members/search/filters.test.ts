import { describe, expect, test } from 'bun:test'
import {
    JoinSourceType,
    MemberSearchSort,
} from '../../../../core/discord/memberSearch'
import { snowflakeFromTimestamp } from '../../../../core/discord/snowflake'
import {
    activeFilters,
    EMPTY_FILTERS,
    MatchMode,
    PAGE_SIZE,
    Signal,
    searchBody,
    splitQuery,
} from './filters'

const NOW = 1_700_000_000_000
const DAY = 86_400_000
const ID = '123456789012345678'

describe('splitQuery', () => {
    test('splits names from ids', () => {
        expect(splitQuery(` palm, ${ID} ,,x`)).toEqual([['palm', 'x'], [ID]])
    })
})

describe('searchBody', () => {
    test('no filters asks for a page in the sort', () => {
        expect(searchBody(EMPTY_FILTERS, NOW)).toEqual({
            limit: PAGE_SIZE,
            sort: MemberSearchSort.JOINED_AT_DESC,
        })
    })

    test('text, dates, roles and join method all go to and_query', () => {
        const body = searchBody(
            {
                ...EMPTY_FILTERS,
                text: `palm,${ID}`,
                memberSince: { after: NOW, before: NOW + 10 * DAY },
                joinedDiscord: { before: NOW },
                roles: ['1', '2'],
                rolesMatch: MatchMode.ANY,
                joinMethod: { source: JoinSourceType.DISCOVERY },
            },
            NOW,
        )
        expect(body.and_query).toEqual({
            usernames: { or_query: ['palm'] },
            user_id: {
                or_query: [ID],
                range: { lte: snowflakeFromTimestamp(NOW - 1) },
            },
            guild_joined_at: {
                range: { gte: NOW + DAY, lte: NOW + 10 * DAY - 1 },
            },
            role_ids: { or_query: ['1', '2'] },
            join_source_type: { or_query: [JoinSourceType.DISCOVERY] },
        })
        expect(body.or_query).toBeUndefined()
    })

    test('all roles use and_query, an invite its code', () => {
        const body = searchBody(
            { ...EMPTY_FILTERS, roles: ['1'], joinMethod: { code: 'abc' } },
            NOW,
        )
        expect(body.and_query).toEqual({
            role_ids: { and_query: ['1'] },
            source_invite_code: { or_query: ['abc'] },
        })
    })

    test('any signal goes to or_query, all to and_query', () => {
        const signals = [Signal.TIMED_OUT, Signal.QUARANTINED]
        const expected = {
            communication_disabled_until: { range: { gte: NOW } },
            automod_quarantined_username: true,
        }
        expect(searchBody({ ...EMPTY_FILTERS, signals }, NOW)).toMatchObject({
            or_query: { safety_signals: expected },
        })
        expect(
            searchBody(
                { ...EMPTY_FILTERS, signals, signalsMatch: MatchMode.ALL },
                NOW,
            ),
        ).toMatchObject({ and_query: { safety_signals: expected } })
    })

    test('a cursor pages after the last member', () => {
        const after = { user_id: ID, guild_joined_at: NOW }
        expect(searchBody(EMPTY_FILTERS, NOW, after).after).toEqual(after)
    })
})

test('activeFilters counts the set filters', () => {
    expect(activeFilters(EMPTY_FILTERS)).toBe(0)
    expect(
        activeFilters({
            ...EMPTY_FILTERS,
            memberSince: { before: NOW },
            signals: [Signal.UNUSUAL_DMS],
        }),
    ).toBe(2)
})
