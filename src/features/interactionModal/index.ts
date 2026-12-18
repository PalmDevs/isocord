import { InteractionModalScreen } from './InteractionModalScreen'
import { INTERACTION_MODAL_ROUTE, openInteractionModal } from './modal'
import type { Feature } from '../../core/feature'

/** Applications' modals (InteractionModalManager): an answer with one opens it over everything. */
export const interactionModalFeature: Feature = {
    name: 'interactionModal',
    screens: { [INTERACTION_MODAL_ROUTE]: InteractionModalScreen },
    setup: session =>
        session.gateway.dispatch.on(
            'INTERACTION_MODAL_CREATE',
            openInteractionModal,
        ),
}
