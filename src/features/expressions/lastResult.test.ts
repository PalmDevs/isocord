/// <reference types="bun" />
import { expect, test } from 'bun:test'
import { lastResultCache } from './lastResult'

test('the same inputs give the same result without building again', () => {
    const cached = lastResultCache<object, { n: number }>()
    const owner = {}
    const a = {}
    const b = {}
    let builds = 0
    const build = () => ({ n: ++builds })
    const first = cached(owner, [a, b, 'x'], build)
    expect(cached(owner, [a, b, 'x'], build)).toBe(first)
    expect(builds).toBe(1)
})

test('a changed input builds again', () => {
    const cached = lastResultCache<object, { n: number }>()
    const owner = {}
    let builds = 0
    const build = () => ({ n: ++builds })
    const first = cached(owner, [{}, 'x'], build)
    const second = cached(owner, [{}, 'x'], build)
    expect(second).not.toBe(first)
    expect(cached(owner, [{}, 'y'], build).n).toBe(3)
})

test('owners do not share a result', () => {
    const cached = lastResultCache<object, { n: number }>()
    const shared = {}
    let builds = 0
    const build = () => ({ n: ++builds })
    const one = cached({}, [shared], build)
    const two = cached({}, [shared], build)
    expect(two).not.toBe(one)
})

test('an input list of another length builds again', () => {
    const cached = lastResultCache<object, { n: number }>()
    const owner = {}
    const a = {}
    let builds = 0
    const build = () => ({ n: ++builds })
    cached(owner, [a], build)
    cached(owner, [a, undefined], build)
    expect(builds).toBe(2)
})
