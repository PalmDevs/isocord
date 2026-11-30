import type { HybridObject } from 'react-native-nitro-modules'

/** Coordinates shared-element flights from expression pickers to ChatView (HybridIsocordExpressionFlight.kt). */
export interface IsocordExpressionFlight
    extends HybridObject<{ android: 'kotlin' }> {
    /** Binds a staged picker tile (`flightId`) to a pending chat message `nonce`, starting the flight. */
    bind(flightId: string, nonce: string): void
    /** Stages the image shown in a view, for pickers drawn in JS. Returns its `flightId`. */
    stageImage(reactTag: number): string
    /**
     * Binds a staged emoji to the message's reaction chip with that `ReactionRow.key`, starting the flight.
     * A super reaction's (`burst`) shakes on its way and ends with a vibration.
     */
    bindReaction(
        flightId: string,
        messageId: string,
        emojiKey: string,
        burst: boolean,
    ): void
}
