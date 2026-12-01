import { MarkdownText } from '../chat/MarkdownText'

/** UserProfileAboutMeCard: the bio's markdown. */
export function ProfileBio({
    bio,
    guildId,
    onLink,
}: {
    bio: string
    guildId: string | undefined
    /** A link that leaves the profile. */
    onLink: () => void
}) {
    return <MarkdownText content={bio} guildId={guildId} onLeave={onLink} />
}
