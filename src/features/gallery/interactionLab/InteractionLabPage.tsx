import { useEffect, useState } from 'react'
import { BackHandler, View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'
import { SessionContext, useSession } from '../../../core/react'
import { showToast } from '../../../design/components/overlays/toastStore'
import ChatView from '../../../native/ChatViewNativeComponent'
import { chatBottomInset } from '../../chat/ChatList'
import { Composer, ComposerProvider, useComposer } from '../../chat/composer'
import { useChatHistory, useChatRows } from '../../chat/hooks/useChatData'
import { useInteractionTimeouts } from '../../chat/hooks/useInteractionTimeouts'
import { parseChatLink } from '../../chat/links/chatLink'
import { handleChatLink } from '../../chat/links/links'
import { useChatTheme } from '../../chat/rows/rowEncoder'
import { InteractionModalView } from '../../interactionModal/InteractionModalScreen'
import { createLabSession } from './labApp'
import { LAB_CHANNEL_ID } from './labWorld'
import type { ChatLink } from '../../chat/links/chatLink'
import type { InteractionModal } from '../../interactionModal/modal'

/** The chat links the lab follows: a component's press and an ephemeral message's Dismiss. Only they stay in it. */
const LAB_LINK_KINDS: ReadonlySet<ChatLink['kind']> = new Set([
    'component',
    'dismiss',
])

/** Says what a tap would do outside the lab, and does nothing. */
function describe(what: string): void {
    showToast({ content: `Not in the lab: ${what}`, key: 'interaction-lab' })
}

/**
 * The lab's chat: the real rows of its sandbox's messages. Buttons, selects and Dismiss work. Other taps only say
 * what they are: their sheets would read the real account.
 */
function LabChat() {
    const session = useSession()
    const composer = useComposer()
    const { theme } = useUnistyles()
    const chatTheme = useChatTheme()
    const history = useChatHistory(LAB_CHANNEL_ID, true)
    const rows = useChatRows(history)
    useInteractionTimeouts(LAB_CHANNEL_ID)
    const openLink = (url: string) => {
        const kind = parseChatLink(url)?.kind
        if (!kind || !LAB_LINK_KINDS.has(kind)) {
            describe(kind ?? url)
            return
        }
        handleChatLink(url, {
            session,
            channelId: LAB_CHANNEL_ID,
            composer,
            openChannel: () => describe('another chat'),
        })
    }
    return (
        <ChatView
            style={styles.fill}
            scrollKey="interaction-lab"
            composerNativeId={composer.nativeId}
            bottomInset={chatBottomInset(
                theme.modules.mobile.CHAT_INPUT_FLOATING_SCRIM_GRADIENT_HEIGHT,
            )}
            rows={rows}
            theme={chatTheme}
            onLinkPress={event => openLink(event.nativeEvent.url)}
            onMessageLongPress={() => describe('message actions')}
        />
    )
}

/**
 * Returns the modal the lab's app answered with, shown over the lab, and its close. The real one opens a screen
 * outside the sandbox. Back closes it, as it closes the screen.
 */
function useLabModal(): [InteractionModal | null, () => void] {
    const session = useSession()
    const [modal, setModal] = useState<InteractionModal | null>(null)
    useEffect(
        () => session.gateway.dispatch.on('INTERACTION_MODAL_CREATE', setModal),
        [session],
    )
    const open = modal !== null
    useEffect(() => {
        if (!open) return
        const subscription = BackHandler.addEventListener(
            'hardwareBackPress',
            () => {
                setModal(null)
                return true
            },
        )
        return () => subscription.remove()
    }, [open])
    return [modal, () => setModal(null)]
}

function LabContent() {
    const [modal, closeModal] = useLabModal()
    return (
        <View style={styles.fill}>
            <ComposerProvider channelId={LAB_CHANNEL_ID}>
                <LabChat />
                <Composer />
            </ComposerProvider>
            {modal && (
                <View style={styles.modal}>
                    <InteractionModalView
                        key={modal.id}
                        modal={modal}
                        onClose={closeModal}
                    />
                </View>
            )}
        </View>
    )
}

/**
 * The interaction lab: a chat with a fake application, for slash commands, options, autocomplete, buttons, selects
 * and modals. Runs in a sandbox session, so nothing reaches the account. Images still load from the CDN.
 */
export function InteractionLabPage() {
    const [session] = useState(createLabSession)
    useEffect(() => () => session.dispose(), [session])
    return (
        <SessionContext value={session}>
            <LabContent />
        </SessionContext>
    )
}

const styles = StyleSheet.create(theme => ({
    fill: { flex: 1 },
    modal: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: theme.colors.BACKGROUND_BASE_LOW,
    },
}))
