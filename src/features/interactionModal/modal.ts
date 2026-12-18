import { navigateRoot } from '../../core/rootNavigation'
import type { ApiComponent } from '../chat/messageComponents/apiComponent'

/** An application's modal, as INTERACTION_MODAL_CREATE gives it. */
export interface InteractionModal {
    /** The interaction that answered with the modal. */
    id: string
    channel_id: string
    custom_id: string
    title: string
    components: ApiComponent[]
    application: {
        id: string
        name: string
        icon?: string | null
        bot?: { id: string; username: string; avatar: string | null }
    }
    /** The nonce of the interaction that answered with it. */
    nonce?: string
}

declare module '../../core/gateway/events' {
    interface GatewayEvents {
        /** An interaction answered with a modal: no message comes for it. */
        INTERACTION_MODAL_CREATE: InteractionModal
    }
}

/** The root stack route of the modal screen. */
export const INTERACTION_MODAL_ROUTE = 'interactionModal'

export interface InteractionModalParams {
    modal: InteractionModal
}

/** InteractionModalManager.handleInteractionModalCreate: opens the modal over everything (openInteractionModal). */
export const openInteractionModal = (modal: InteractionModal) =>
    navigateRoot(INTERACTION_MODAL_ROUTE, {
        modal,
    } satisfies InteractionModalParams)
