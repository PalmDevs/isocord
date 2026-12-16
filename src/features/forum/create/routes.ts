import type { NavigationProp, ParamListBase } from '@react-navigation/native'

/** The root stack route of the new post screen. */
export const CREATE_FORUM_POST_ROUTE = 'createForumPost'

export interface CreateForumPostParams {
    /** The forum or media channel the post goes in. */
    channelId: string
}

/** ForumComposerModalActionCreators.openCreateForumPostModal. */
export const openCreateForumPost = (
    navigation: Pick<NavigationProp<ParamListBase>, 'navigate'>,
    channelId: string,
) => navigation.navigate(CREATE_FORUM_POST_ROUTE, { channelId })
