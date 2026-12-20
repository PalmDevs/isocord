/** Constants RelationshipTypes. */
export const RelationshipType = {
    NONE: 0,
    FRIEND: 1,
    BLOCKED: 2,
    PENDING_INCOMING: 3,
    PENDING_OUTGOING: 4,
    IMPLICIT: 5,
} as const

/** AddFriendById: the longest personalized message of a friend request. */
export const MAX_REQUEST_NOTE_LENGTH = 120

/** AddFriendNicknameModal: the longest friend nickname. */
export const MAX_FRIEND_NICKNAME_LENGTH = 32

/** AbortCodes: the JSON error codes a friend request fails with. */
export const RelationshipErrorCode = {
    TOO_MANY_FRIENDS: 30002,
    TOO_MANY_BLOCKED_USERS: 30059,
    TOO_MANY_PENDING_OUTGOING: 30078,
    USER_QUARANTINED: 40068,
    INCOMING_DISABLED: 80000,
    ALREADY_FRIENDS: 80007,
    /** Accepting a stranger's request needs `confirm_stranger_request`. */
    INVALID_NO_CONFIRMATION: 80013,
    LIMITED_ACCESS: 340007,
} as const
