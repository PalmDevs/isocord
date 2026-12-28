import { useEffect } from 'react'
import { logger } from '../../../core/log'
import { usePanelBackLayer } from '../../../design/components/overlays/usePanelBackPreview'
import { dismissComposers } from '../composer'
import { openChannel, setOpener } from '../links/openChannel'
import type { PanelBackPreview } from '../../../design/components/overlays/usePanelBackPreview'
import type { ChatPanelState } from './useChatPanel'
import type { DetailsPanel } from './useDetailsPanel'
import type { StackedChat } from './useStackedChat'
import type { ThreadCreation } from './useThreadCreation'

// DIAG: stuck Servers chat panel. Remove once found.
const diag = logger('PanelsDiag')

interface Panels {
    chat: ChatPanelState
    details: DetailsPanel
    stack: StackedChat
    create: ThreadCreation
}

/**
 * Keeps the layers consistent with the window and the app: the closed position follows the width (rotation,
 * fold), and the chat's channel going away or the tab losing focus (by navigation) takes every layer with it.
 */
export function usePanelsLifecycle(
    width: number,
    tabFocused: boolean,
    { chat, details, stack, create }: Panels,
) {
    // biome-ignore lint/correctness/useExhaustiveDependencies: only a width change should resync the position
    useEffect(() => {
        for (const layer of [chat, details, ...stack.entries, create])
            layer.x.set(layer.openRef.current ? 0 : width)
    }, [width])
    // biome-ignore lint/correctness/useExhaustiveDependencies: drop and reset only use refs, setters and shared values
    useEffect(() => {
        if (
            (!chat.hasChannel || !tabFocused) &&
            (chat.open ||
                details.open ||
                stack.entries.length > 0 ||
                create.create)
        ) {
            diag.debug(
                `reset ${chat.channelId} hasChannel=${chat.hasChannel} tabFocused=${tabFocused}`,
            )
            chat.setShown(false)
            chat.x.set(width)
            details.reset()
            create.drop()
            stack.drop()
        }
    }, [
        chat.hasChannel,
        tabFocused,
        chat.open,
        details.open,
        stack.entries.length,
        create.create,
        width,
    ])
}

/** Puts the open panels on the Back stack: Back closes the front one. */
export function usePanelsBackLayers(
    active: boolean,
    width: number,
    { chat, details, stack, create }: Panels,
    preview: PanelBackPreview,
) {
    const shared = { width, preview }
    // The panels draw in a fixed order, whichever opened last: a covered one leaves Back to the one over it.
    const createOnTop = active && !details.open
    const stackOnTop = createOnTop && !create.open
    const chatOnTop = stackOnTop && !stack.open
    usePanelBackLayer('chat', chat.open || chat.waitingForRows, {
        ...shared,
        active: chatOnTop,
        // A tapped chat that waits for its rows isn't on screen yet.
        previewed: chat.open || chat.waitingForSwipe,
        x: chat.x,
        close: chat.close,
    })
    usePanelBackLayer('stack', stack.open, {
        ...shared,
        active: stackOnTop,
        x: stack.topOpen?.x,
        close: () => stack.close(),
    })
    usePanelBackLayer('create', create.open, {
        ...shared,
        active: createOnTop,
        x: create.x,
        close: create.close,
    })
    // Can also be open over the tab alone (the server header's search).
    usePanelBackLayer('details', details.open, {
        ...shared,
        active,
        x: details.x,
        close: details.close,
    })
}

/** Registers what the chat on screen can open: stacked channels, thread creation, a channel from the details. */
export function usePanelsOpeners(
    active: boolean,
    { chat, details, stack, create }: Panels,
) {
    const currentChannelId = () =>
        stack.openRef.current
            ? stack.topOpenRef.current?.channelId
            : chat.channelId
    const jumpInCurrent = (channelId: string, messageId?: string) => {
        if (stack.openRef.current) stack.jumpTo(messageId)
        else chat.openChat(channelId, messageId)
    }
    const openFromDetails = (id: string) => {
        dismissComposers()
        details.slideAway(() => {
            if (stack.openRef.current) stack.replace(id)
            else openChannel(id)
        })
    }
    const jumpFromChat = (channelId: string, messageId?: string) => {
        if (channelId === currentChannelId()) {
            jumpInCurrent(channelId, messageId)
            return
        }
        stack.show(channelId, messageId)
    }
    const jumpFromDetails = (channelId: string, messageId?: string) => {
        dismissComposers()
        if (!chat.openRef.current) {
            details.slideAway(() => openChannel(channelId, messageId))
            return
        }
        if (channelId === currentChannelId()) {
            details.close()
            if (messageId) jumpInCurrent(channelId, messageId)
            return
        }
        details.slideAway(() => stack.show(channelId, messageId))
    }
    // Every layer slides back together, the details and the stacked chats included, as a swipe back would.
    const closeAll = () => {
        if (details.openRef.current) details.close()
        if (create.openRef.current) create.close()
        for (const entry of [...stack.entries])
            if (entry.openRef.current) stack.close(entry.key)
        if (chat.openRef.current) chat.close()
    }
    useEffect(() => {
        if ((chat.open || details.open || stack.open) && active)
            return setOpener('closePanels', closeAll)
    })
    // Channel links in the chat on screen stack their channel over it (links.ts `channel`).
    useEffect(() => {
        if (chat.open && !details.open && active)
            return setOpener('stackedChat', stack.show)
    })
    useEffect(() => {
        if (chat.open && !details.open && active)
            return setOpener('chatJump', jumpFromChat)
    })
    // The details can be open over the tab alone (the server header's search), with their Threads page.
    useEffect(() => {
        if ((chat.open || details.open) && active)
            return setOpener('threadCreation', create.show)
    })
    useEffect(() => {
        if (details.open && active)
            return setOpener('detailsChannel', openFromDetails)
    })
    useEffect(() => {
        if (details.open && active)
            return setOpener('detailsJump', jumpFromDetails)
    })
}
