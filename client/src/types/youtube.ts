export interface AnalyzedVideo {
    id: string;
    title: string;
    thumbnailUrl: string;
    description: string;
    publishedAt: string;
    channelId: string;
    channelTitle: string;

    // Video Stats
    viewCount: number;
    likeCount: number;
    commentCount: number;
    duration: string;

    // Channel Stats
    subscriberCount: number;
    totalVideoCount: number;
    channelCreatedAt: string;
    channelTotalViews: number;

    // Computed Types
    popularity: number; // views / subscribers
    avgViews?: number;
    avgLikes?: number;
}

export interface SearchState {
    keyword: string;
    includeShorts: boolean;
    minViews?: number;
    minSubscribers?: number;
}
