/** Returns `items` with `item` added, or without it when it was there. */
export const toggled = <T>(items: readonly T[], item: T): T[] =>
    items.includes(item)
        ? items.filter(other => other !== item)
        : [...items, item]
