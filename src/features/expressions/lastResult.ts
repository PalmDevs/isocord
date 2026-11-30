/**
 * Returns a function that keeps the last result per owner (a `Session`, so nothing outlives an account switch) and
 * hands it back while every input is the same value as in the call that built it.
 */
export function lastResultCache<Owner extends object, Result>() {
    const entries = new WeakMap<
        Owner,
        { inputs: readonly unknown[]; result: Result }
    >()
    return (
        owner: Owner,
        inputs: readonly unknown[],
        build: () => Result,
    ): Result => {
        const entry = entries.get(owner)
        if (
            entry &&
            entry.inputs.length === inputs.length &&
            entry.inputs.every((value, index) => value === inputs[index])
        )
            return entry.result
        const result = build()
        entries.set(owner, { inputs, result })
        return result
    }
}
