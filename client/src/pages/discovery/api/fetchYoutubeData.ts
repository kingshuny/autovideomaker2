import { youtubeClient } from "@/core/api-client";
import { type AnalyzedVideo, type SearchState } from "@/types/youtube";

interface YoutubeSearchResponse {
  items: Array<{
    id: { videoId: string; kind: string };
    snippet: {
      publishedAt: string;
      channelId: string;
      title: string;
      description: string;
      thumbnails: { high: { url: string } };
      channelTitle: string;
    };
  }>;
  nextPageToken?: string;
}

interface YoutubeVideoResponse {
  items: Array<{
    id: string;
    contentDetails: { duration: string };
    statistics: { viewCount: string; likeCount: string; commentCount: string };
  }>;
}

interface YoutubeChannelResponse {
  items: Array<{
    id: string;
    snippet: { publishedAt: string };
    statistics: {
      subscriberCount: string;
      videoCount: string;
      viewCount: string;
    };
  }>;
}

export const fetchYoutubeData = async ({
  pageParam,
  searchCondition,
}: {
  pageParam?: string;
  searchCondition: SearchState;
}): Promise<{ data: AnalyzedVideo[]; nextPageToken?: string }> => {
  if (!searchCondition.keyword) return { data: [] };

  // Step 1: Search API
  const searchRes = await youtubeClient.get<YoutubeSearchResponse>("/search", {
    params: {
      part: "snippet",
      q: searchCondition.keyword,
      type: "video",
      maxResults: 50,
      pageToken: pageParam,
      videoDuration: searchCondition.includeShorts ? "any" : "medium", // Simplified logic
    },
  });

  const searchItems = searchRes.data.items || [];
  const videoIds = searchItems.map((item) => item.id.videoId).filter(Boolean);
  const channelIds = [
    ...new Set(
      searchItems.map((item) => item.snippet.channelId).filter(Boolean),
    ),
  ];
  const nextPageToken = searchRes.data.nextPageToken;

  if (videoIds.length === 0) return { data: [], nextPageToken };

  // Step 2: Videos API
  // Chunking if > 50? search.list maxResults=50 implies videoIds <= 50. videos.list supports 50.
  const videosRes = await youtubeClient.get<YoutubeVideoResponse>("/videos", {
    params: {
      part: "statistics,contentDetails",
      id: videoIds.join(","),
    },
  });

  const videoMap = new Map(videosRes.data.items.map((v) => [v.id, v]));

  // Step 3: Channels API
  // Channel IDs might be <= 50 if maxResults=50.
  const channelsRes = await youtubeClient.get<YoutubeChannelResponse>(
    "/channels",
    {
      params: {
        part: "statistics,snippet",
        id: channelIds.join(","),
      },
    },
  );

  const channelMap = new Map(channelsRes.data.items.map((c) => [c.id, c]));

  // Step 4: Merge & Calculate
  const analyzedVideos: AnalyzedVideo[] = searchItems
    .map((item) => {
      const videoId = item.id.videoId;
      const channelId = item.snippet.channelId;
      const stats = videoMap.get(videoId)?.statistics;
      const content = videoMap.get(videoId)?.contentDetails;
      const channelStats = channelMap.get(channelId)?.statistics;
      const channelSnippet = channelMap.get(channelId)?.snippet;

      if (!stats || !channelStats) return null;

      const viewCount = parseInt(stats.viewCount || "0");
      const subscriberCount = parseInt(channelStats.subscriberCount || "0");
      const channelTotalViews = parseInt(channelStats.viewCount || "0");
      const channelVideoCount = parseInt(channelStats.videoCount || "0");

      // Safety for div by zero
      // Popularity: Views / Subscribers (3 decimal places)
      const popularity =
        subscriberCount > 0
          ? parseFloat((viewCount / subscriberCount).toFixed(3))
          : 0;
      const avgViews =
        channelVideoCount > 0
          ? Math.round(channelTotalViews / channelVideoCount)
          : 0;

      return {
        id: videoId,
        title: item.snippet.title,
        thumbnailUrl: item.snippet.thumbnails.high?.url,
        description: item.snippet.description,
        publishedAt: item.snippet.publishedAt,
        channelId: channelId,
        channelTitle: item.snippet.channelTitle,

        viewCount,
        likeCount: parseInt(stats.likeCount || "0"),
        commentCount: parseInt(stats.commentCount || "0"),
        duration: content?.duration || "",

        subscriberCount,
        totalVideoCount: parseInt(channelStats.videoCount || "0"),
        channelCreatedAt: channelSnippet?.publishedAt || "",
        channelTotalViews: parseInt(channelStats.viewCount || "0"),

        popularity,
        avgViews,
      };
    })
    .filter((v): v is AnalyzedVideo => v !== null);

  return { data: analyzedVideos, nextPageToken };
};
