export const SECOND_MS = 1000
const MINUTE = 60
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

const pad = (value: number) => String(value).padStart(2, '0')

/** CountDown: `DD:HH:MM:SS` to a deadline, without the days when there are none. */
export function formatCountDown(remainingMs: number): string {
    const seconds = Math.floor(Math.max(0, remainingMs) / SECOND_MS)
    const days = Math.floor(seconds / DAY)
    return [
        ...(days > 0 ? [days] : []),
        Math.floor((seconds % DAY) / HOUR),
        Math.floor((seconds % HOUR) / MINUTE),
        seconds % MINUTE,
    ]
        .map(pad)
        .join(':')
}
