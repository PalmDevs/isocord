/** A user's presence status. */
export type Status = 'online' | 'idle' | 'dnd' | 'offline' | 'invisible'

/** A status the user can choose (StatusTypes without OFFLINE). */
export type SettableStatus = Exclude<Status, 'offline'>
