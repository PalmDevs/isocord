import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import {
    AlertActionButton,
    AlertActions,
    AlertModal,
} from '../../../design/components/modals/AlertModal'
import {
    dismissAlert,
    openAlert,
} from '../../../design/components/modals/alertStore'
import { t } from '../../../i18n'
import { canEditChannel, openEditChannel } from '../../channelSettings'
import { MarkdownText } from '../../chat/MarkdownText'
import { markGuidelinesSeen } from './guidelinesSeen'
import type { NavigationProp, ParamListBase } from '@react-navigation/native'
import type { Session } from '../../../core/session'
import type { Channel } from '../../../stores/channels/channels'

const KEY = 'forum-guidelines'

/**
 * ForumGuidelinesActionSheet as an alert: the forum's topic as markdown, Got It, and Edit for who can manage the
 * channel. Isocord's own: the reference shows a sheet.
 */
function ForumGuidelinesAlert({
    channel,
    canEdit,
    onEdit,
}: {
    channel: Channel
    canEdit: boolean
    onEdit: () => void
}) {
    return (
        <AlertModal
            title={t('forum.guidelines.title')}
            content={
                <View style={styles.guidelines}>
                    <MarkdownText
                        content={channel.topic ?? ''}
                        guildId={channel.guild_id}
                        onLeave={() => dismissAlert(KEY)}
                    />
                </View>
            }
            actions={
                <AlertActions>
                    <AlertActionButton text={t('forum.guidelines.gotIt')} />
                    {canEdit && (
                        <AlertActionButton
                            variant="secondary"
                            text={t('forum.guidelines.edit')}
                            onPress={onEdit}
                        />
                    )}
                </AlertActions>
            }
        />
    )
}

/**
 * Shows a forum's post guidelines and marks them seen (ForumGuidelinesActionSheet's effect). Only its buttons close
 * it. `onDismiss` runs once it is gone.
 */
export function openForumGuidelines(
    session: Session,
    channel: Channel,
    navigation: Pick<NavigationProp<ParamListBase>, 'navigate'>,
    onDismiss?: () => void,
) {
    markGuidelinesSeen(session, channel.id)
    openAlert(
        KEY,
        <ForumGuidelinesAlert
            channel={channel}
            canEdit={canEditChannel(session, channel)}
            onEdit={() => openEditChannel(navigation, channel.id)}
        />,
        onDismiss,
        { dismissable: false },
    )
}

const styles = StyleSheet.create({
    // The alert centres its body, which would leave the text no width.
    guidelines: { alignSelf: 'stretch' },
})
