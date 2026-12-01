import { useNavigation } from '@react-navigation/native'
import { TableRow } from '../../../design/components/table/TableRow'
import { TableRowGroup } from '../../../design/components/table/TableRowGroup'
import { PREVIEW_SERVER, previewResponses } from '../../onboarding/preview'
import type { OnboardingParams } from '../../onboarding/flow'
import type { PreviewKind } from '../../onboarding/preview'

const PREVIEWS: Array<{ kind: PreviewKind; label: string; detail: string }> = [
    {
        kind: 'full',
        label: 'Questions and rules',
        detail: 'A required question, two optional ones, then the rules',
    },
    {
        kind: 'questions',
        label: 'Questions only',
        detail: 'Ends on the last question',
    },
    { kind: 'rules', label: 'Rules only', detail: 'Membership screening' },
]

/** Opens the onboarding screens on a made-up server. Nothing is sent. */
export function OnboardingPage() {
    const navigation = useNavigation()
    return (
        <TableRowGroup title="Server onboarding">
            {PREVIEWS.map(({ kind, label, detail }) => (
                <TableRow
                    key={kind}
                    label={label}
                    subLabel={detail}
                    arrow
                    onPress={() => {
                        previewResponses.setState({ responses: [] })
                        const params: OnboardingParams = {
                            guildId: PREVIEW_SERVER.id,
                            preview: kind,
                        }
                        navigation.navigate('onboarding', params)
                    }}
                />
            ))}
        </TableRowGroup>
    )
}
