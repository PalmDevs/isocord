import { Text } from '../../../design/components/Text'
import { PageSection } from '../GalleryPage'

const VARIANTS = [
    'heading-xl/semibold',
    'heading-lg/semibold',
    'heading-xs/semibold',
    'body-md/semibold',
    'body-md/normal',
    'body-sm/medium',
    'body-xs/normal',
] as const

export function TextPage() {
    return (
        <>
            <PageSection title="Variants">
                {VARIANTS.map(variant => (
                    <Text key={variant} variant={variant}>
                        {variant}
                    </Text>
                ))}
            </PageSection>
            <PageSection title="Colors">
                <Text color="TEXT_STRONG">TEXT_STRONG</Text>
                <Text color="TEXT_DEFAULT">TEXT_DEFAULT</Text>
                <Text color="TEXT_MUTED">TEXT_MUTED</Text>
                <Text color="TEXT_LINK">TEXT_LINK</Text>
            </PageSection>
            <PageSection title="Options">
                <Text variant="body-md/semibold" tabularNumbers>
                    Tabular 111 000
                </Text>
                <Text variant="body-sm/normal" color="TEXT_MUTED" lineClamp={1}>
                    Clamped to one line, however long the text turns out to be
                    when it overflows the container.
                </Text>
                <Text animated variant="body-sm/medium">
                    Animated text
                </Text>
            </PageSection>
        </>
    )
}
