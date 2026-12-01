import { useEffect, useState } from 'react'
import { Text } from '../../../../design/components/Text'
import { formatCountDown, SECOND_MS } from './formatCountDown'

/** CountDown: the time left until `deadline` (ms), ticking once a second. */
export function CountDown({ deadline }: { deadline: number }) {
    const [now, setNow] = useState(Date.now)
    useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), SECOND_MS)
        return () => clearInterval(timer)
    }, [])
    return (
        <Text variant="text-md/semibold" tabularNumbers>
            {formatCountDown(deadline - now)}
        </Text>
    )
}
