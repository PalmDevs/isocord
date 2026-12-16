/** ChannelFlags: the bits of a channel's `flags`. */
export const ChannelFlags = {
    /** A forum post pinned to the top of its forum. */
    PINNED: 1 << 1,
    /** A forum or media channel whose posts need at least one tag. */
    REQUIRE_TAG: 1 << 4,
} as const
