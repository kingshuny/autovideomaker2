import { youtubeClient } from '@/core/api-client';

interface CommentThreadResponse {
    items: Array<{
        snippet: {
            topLevelComment: {
                snippet: {
                    textOriginal: string;
                    authorDisplayName: string;
                };
            };
        };
    }>;
    nextPageToken?: string;
}

export const fetchComments = async (videoId: string): Promise<string[]> => {
    try {
        const res = await youtubeClient.get<CommentThreadResponse>('/commentThreads', {
            params: {
                part: 'snippet',
                videoId,
                maxResults: 100, // Fetch up to 100 comments
                order: 'relevance',
            }
        });

        return res.data.items.map(item => item.snippet.topLevelComment.snippet.textOriginal);
    } catch (error) {
        console.error("Failed to fetch comments", error);
        return [];
    }
};
