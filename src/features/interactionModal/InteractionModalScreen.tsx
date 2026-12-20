import { useNavigation, useRoute } from '@react-navigation/native'
import { useEffect, useState } from 'react'
import { ScrollView, View } from 'react-native'
import { KeyboardAvoidingView } from 'react-native-keyboard-controller'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'
import { ComponentType } from '../../core/discord/components'
import { useSession, useSessionStore } from '../../core/react'
import { Button } from '../../design/components/buttons/Button'
import { IconButton } from '../../design/components/buttons/IconButton'
import { HelpMessage } from '../../design/components/HelpMessage'
import { Text } from '../../design/components/Text'
import { useSurfaceColor } from '../../design/surfaceTint'
import { t } from '../../i18n'
import { channelsStore } from '../../stores/channels/channels'
import { membersStore } from '../../stores/members'
import { AppIcon } from '../chat/composer/commands/AppIcon'
import { childPath } from '../chat/messageComponents/apiComponent'
import { sessionLookup } from '../chat/messageComponents/selectQueries'
import { clearAttachments, uploadsStore } from '../upload'
import { fieldError, initialValue, modalFields } from './fields'
import { ModalComponent } from './ModalComponents'
import { uploadErrorKey } from './ModalFileUpload'
import { modalFileKey, submitModal } from './submit'
import type { Session } from '../../core/session'
import type { Field, FieldValue, FieldValues } from './fields'
import type { ModalForm } from './ModalComponents'
import type { InteractionModal, InteractionModalParams } from './modal'

/** The modal's application icon (AvatarSizes.SMALL). */
const ICON_SIZE = 24

/** "This form will be submitted to {applicationName}...", the name in bold. */
function SubmitWarning({ name }: { name: string }) {
    const [before, after] = t('modal.warning').split('{applicationName}')
    return (
        <HelpMessage type="warning">
            {before}
            <Text variant="body-sm/semibold">{name}</Text>
            {after}
        </HelpMessage>
    )
}

/**
 * useApplicationInfo: the name the modal is from. The bot's nickname in the server first, then the bot's name, then
 * the application's.
 */
function useApplicationName(modal: InteractionModal): string {
    const guildId = useSessionStore(
        channelsStore,
        state => state.channels[modal.channel_id]?.guild_id,
    )
    const botId = modal.application.bot?.id
    const nick = useSessionStore(membersStore, state =>
        guildId && botId ? state.members[guildId]?.[botId]?.nick : undefined,
    )
    return nick ?? modal.application.bot?.username ?? modal.application.name
}

/** The first text input, when it is the modal's first field (useIsFirstTextInputInModal). */
function firstTextInput(modal: InteractionModal): string | undefined {
    const first = modal.components[0]
    const input =
        first?.type === ComponentType.LABEL
            ? first.component
            : first?.type === ComponentType.ACTION_ROW
              ? first.components?.[0]
              : undefined
    // An action row's first child and a label's component have the same id.
    return input?.type === ComponentType.TEXT_INPUT
        ? childPath('0', 0)
        : undefined
}

/** A field's problem: its value's, or for a file upload, a file that cannot be sent (too large, unreadable). */
function problemOf(
    session: Session,
    modal: InteractionModal,
    { id, component }: Field,
    value: FieldValue | undefined,
): string | null {
    const files =
        session.get(uploadsStore).getState().channels[
            modalFileKey(modal, id)
        ] ?? []
    if (files.some(file => file.state === 'error'))
        return t(uploadErrorKey(files))
    return fieldError(component, value, files.length)
}

/** useModalState: the fields' values and problems, and the submission. */
function useModalForm(modal: InteractionModal, close: () => void) {
    const session = useSession()
    const fields = modalFields(modal.components)
    const [values, setValues] = useState<FieldValues>(() => {
        const lookup = sessionLookup(session, modal.channel_id)
        const initial: FieldValues = {}
        for (const { id, component } of fields) {
            const value = initialValue(component, lookup)
            if (value) initial[id] = value
        }
        return initial
    })
    const [errors, setErrors] = useState<Record<string, string | null>>({})
    const [error, setError] = useState<string | null>(null)
    const [submitting, setSubmitting] = useState(false)
    const check = (id: string, value: FieldValue | undefined) => {
        const field = fields.find(other => other.id === id)
        if (!field) return
        const problem = problemOf(session, modal, field, value)
        setErrors(current => ({ ...current, [id]: problem }))
    }
    const submit = async () => {
        setError(null)
        // validate: every field's problem shows, and none is sent while one has one.
        const found = Object.fromEntries(
            fields.map(field => [
                field.id,
                problemOf(session, modal, field, values[field.id]),
            ]),
        )
        setErrors(found)
        if (Object.values(found).some(problem => problem !== null)) return
        setSubmitting(true)
        const sent = await submitModal(session, modal, fields, values)
        setSubmitting(false)
        if (sent) close()
        else setError(t('error.generic'))
    }
    return { values, setValues, errors, error, submitting, check, submit }
}

/** InteractionModal's header: the application's icon, the title, and Close. */
function ModalHeader({
    modal,
    onClose,
}: {
    modal: InteractionModal
    onClose: () => void
}) {
    const botId = modal.application.bot?.id
    return (
        <View style={styles.header}>
            <AppIcon
                application={{
                    ...modal.application,
                    bot_id: botId,
                }}
                size={ICON_SIZE}
                radius={ICON_SIZE / 2}
                fallback="RobotIcon"
                fallbackSize="xs"
            />
            <Text
                variant="heading-xl/semibold"
                color="MOBILE_TEXT_HEADING_PRIMARY"
                style={styles.title}
            >
                {modal.title}
            </Text>
            <IconButton
                icon="XSmallIcon"
                variant="icon-only"
                size="sm"
                accessibilityLabel={t('common.close')}
                onPress={onClose}
            />
        </View>
    )
}

/**
 * InteractionModal: an application's form over everything, opened by its answer to a command or a component. Submit
 * sends the fields (MODAL_SUBMIT) and closes it once the application took them.
 */
export function InteractionModalScreen() {
    const { modal } = useRoute().params as InteractionModalParams
    const navigation = useNavigation()
    return (
        <InteractionModalView
            modal={modal}
            onClose={() => navigation.goBack()}
        />
    )
}

/** The modal's form, for its screen or a page that shows one in place (the gallery's interaction lab). */
export function InteractionModalView({
    modal,
    onClose: close,
}: {
    modal: InteractionModal
    onClose: () => void
}) {
    const session = useSession()
    const insets = useSafeAreaInsets()
    const form = useModalForm(modal, close)
    const name = useApplicationName(modal)
    const guildId = useSessionStore(
        channelsStore,
        state => state.channels[modal.channel_id]?.guild_id,
    )
    // The files picked for it go with it.
    // biome-ignore lint/correctness/useExhaustiveDependencies: once, as the modal closes
    useEffect(
        () => () => {
            for (const { id, component } of modalFields(modal.components))
                if (component.type === ComponentType.FILE_UPLOAD)
                    clearAttachments(session, modalFileKey(modal, id))
        },
        [],
    )
    const { theme } = useUnistyles()
    const backgroundColor = useSurfaceColor(
        theme.colors.BACKGROUND_BASE_LOW,
        undefined,
    )
    const fieldForm: ModalForm = {
        modal,
        guildId,
        values: form.values,
        errors: form.errors,
        firstInput: firstTextInput(modal),
        setValue: (id, value) => {
            form.setValues(current => ({ ...current, [id]: value }))
            form.check(id, value)
        },
        filesChanged: id => form.check(id, form.values[id]),
        close,
    }
    return (
        <KeyboardAvoidingView
            behavior="padding"
            // Its own padding replaces a bottom one in its style: the inset goes on the footer, under the keyboard.
            keyboardVerticalOffset={-insets.bottom}
            style={[styles.page, { backgroundColor, paddingTop: insets.top }]}
        >
            <ModalHeader modal={modal} onClose={close} />
            <ScrollView
                keyboardShouldPersistTaps="handled"
                style={styles.scroll}
                contentContainerStyle={styles.content}
            >
                <View style={styles.notes}>
                    {form.error && (
                        <HelpMessage type="error">{form.error}</HelpMessage>
                    )}
                    <SubmitWarning name={name} />
                </View>
                {modal.components.map((component, index) => (
                    <ModalComponent
                        // biome-ignore lint/suspicious/noArrayIndexKey: the modal's components never change
                        key={index}
                        id={String(index)}
                        component={component}
                        form={fieldForm}
                    />
                ))}
                <View style={styles.footer(insets.bottom)}>
                    <Button
                        text={t('modal.submit')}
                        size="lg"
                        loading={form.submitting}
                        onPress={() => void form.submit()}
                    />
                </View>
            </ScrollView>
        </KeyboardAvoidingView>
    )
}

const styles = StyleSheet.create(theme => ({
    page: { flex: 1 },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.space.PX_8,
        paddingHorizontal: theme.space.PX_16,
        marginBottom: theme.space.PX_16,
    },
    title: { flex: 1 },
    scroll: { flex: 1 },
    content: {
        flexGrow: 1,
        paddingHorizontal: theme.space.PX_16,
        gap: theme.space.PX_16,
    },
    notes: { gap: theme.space.PX_16 },
    footer: (bottomInset: number) => ({
        marginTop: 'auto',
        marginBottom: theme.space.PX_16 + bottomInset,
    }),
}))
