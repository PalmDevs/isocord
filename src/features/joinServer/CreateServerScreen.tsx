import { useNavigation } from '@react-navigation/native'
import { Image } from 'expo-image'
import { useState } from 'react'
import { StyleSheet } from 'react-native-unistyles'
import { fieldErrors } from '../../core/api/auth'
import { MAX_GUILD_NAME_LENGTH } from '../../core/discord/guild'
import { openLink } from '../../core/openLink'
import { useSession, useSessionStore } from '../../core/react'
import { Button } from '../../design/components/buttons/Button'
import { RipplePressable } from '../../design/components/buttons/RipplePressable'
import { ErrorText } from '../../design/components/ErrorText'
import { TextInput } from '../../design/components/inputs/TextInput'
import { PageScaffold } from '../../design/components/layout/PageScaffold'
import { Text } from '../../design/components/Text'
import { Icon } from '../../design/icons/Icon'
import { t } from '../../i18n'
import { createGuild, waitForGuild } from '../../stores/guildActions'
import { displayName, usersStore } from '../../stores/users'
import { pickGroupIcon } from '../channelSettings/pickGroupIcon'
import { showServer } from '../servers/showServer'
import type { PickedIcon } from '../channelSettings/pickGroupIcon'

/** MarketingURLs.GUIDELINES. */
const GUIDELINES_URL = 'https://discord.com/guidelines'

const ICON_SIZE = 96

function IconPicker({
    icon,
    onPick,
}: {
    icon: PickedIcon | undefined
    onPick: (icon: PickedIcon) => void
}) {
    return (
        <RipplePressable
            accessibilityRole="imagebutton"
            accessibilityLabel={t('createServer.uploadIcon')}
            onPress={async () => {
                const picked = await pickGroupIcon()
                if (picked) onPick(picked)
            }}
            style={styles.icon(icon !== undefined)}
        >
            {icon ? (
                <Image source={icon.uri} style={styles.picked} />
            ) : (
                <Icon name="CameraIcon" size="lg" color="ICON_SUBTLE" />
            )}
        </RipplePressable>
    )
}

/** CreateGuild's agreement to the guidelines. */
function Guidelines() {
    const [before, after] = t('createServer.guidelines').split('{link}')
    return (
        <Text variant="text-xs/medium" color="TEXT_MUTED">
            {before}
            <Text
                variant="text-xs/medium"
                color="TEXT_LINK"
                accessibilityRole="link"
                onPress={() => void openLink(GUIDELINES_URL)}
            >
                {t('createServer.guidelinesLink')}
            </Text>
            {after}
        </Text>
    )
}

/** CreateGuild, without the questions and templates Discord asks for first. */
export function CreateServerScreen() {
    const session = useSession()
    const navigation = useNavigation()
    const me = useSessionStore(usersStore, state => state.users[session.userId])
    // getGuildNameSuggestion.
    const [name, setName] = useState(() =>
        me ? t('createServer.suggestion', { username: displayName(me) }) : '',
    )
    const [icon, setIcon] = useState<PickedIcon>()
    const [submitting, setSubmitting] = useState(false)
    const [errors, setErrors] = useState<Record<string, string>>({})
    const trimmed = name.trim()
    const create = async () => {
        setSubmitting(true)
        setErrors({})
        try {
            const guildId = await createGuild(
                session,
                trimmed,
                icon?.dataUri ?? null,
            )
            await waitForGuild(session, guildId)
            showServer(session, navigation, guildId)
        } catch (error) {
            setErrors(fieldErrors(error))
        } finally {
            setSubmitting(false)
        }
    }
    const failure = errors.icon ?? errors._
    return (
        <PageScaffold
            title={t('createServer.title')}
            description={t('createServer.description')}
            footer={
                <Button
                    size="lg"
                    grow
                    text={t('createServer.create')}
                    disabled={trimmed === ''}
                    loading={submitting}
                    onPress={create}
                />
            }
        >
            <IconPicker icon={icon} onPick={setIcon} />
            <TextInput
                label={t('createServer.name')}
                clearable
                value={name}
                maxLength={MAX_GUILD_NAME_LENGTH}
                editable={!submitting}
                errorMessage={errors.name}
                autoCorrect={false}
                returnKeyType="done"
                onChangeText={setName}
            />
            <Guidelines />
            {failure !== undefined && <ErrorText>{failure}</ErrorText>}
        </PageScaffold>
    )
}

const styles = StyleSheet.create(theme => ({
    icon: (picked: boolean) => ({
        width: ICON_SIZE,
        height: ICON_SIZE,
        alignSelf: 'center',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        // GuildIcon's corners, so the icon looks as it will.
        borderRadius: Math.round(ICON_SIZE * 0.3),
        borderWidth: picked ? 0 : 1,
        borderColor: theme.colors.BORDER_STRONG,
        borderStyle: 'dashed',
        backgroundColor: theme.colors.BACKGROUND_MOD_SUBTLE,
    }),
    picked: { width: ICON_SIZE, height: ICON_SIZE },
}))
