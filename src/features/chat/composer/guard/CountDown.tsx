import { useEffect, useState } from 'react'
import { Text } from '../../../../design/components/Text'
import { formatCountDown, SECOND_MS } from './formatCountDown'
import type { SemanticColor } from '../../../../design/tokens'

/** CountDown: the time left until `deadline` (ms), ticking once a second, in `color` if given. */
export function CountDown({
    deadline,
    color,
}: {
    deadline: number
    color?: SemanticColor
}) {
    const [now, setNow] = useState(Date.now)
    useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), SECOND_MS)
        return () => clearInterval(timer)
    }, [])
    return (
        <Text variant="text-md/semibold" color={color} tabularNumbers>
            {formatCountDown(deadline - now)}
        </Text>
    )
}
