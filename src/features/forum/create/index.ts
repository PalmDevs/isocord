import { CreatePostScreen } from './CreatePostScreen'
import { CREATE_FORUM_POST_ROUTE } from './routes'
import type { Feature } from '../../../core/feature'

export { NewPostButton } from './NewPostButton'

/** The new forum post screen, opened from a forum's New Post button. */
export const forumPostFeature: Feature = {
    name: 'forumPost',
    screens: { [CREATE_FORUM_POST_ROUTE]: CreatePostScreen },
}
