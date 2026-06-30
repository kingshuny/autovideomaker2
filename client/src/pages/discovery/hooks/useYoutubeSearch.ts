import { useInfiniteQuery } from '@tanstack/react-query';
import { fetchYoutubeData } from '../api/fetchYoutubeData';
import { useAnalysisStore } from '@/store/useAnalysisStore';

export const useYoutubeSearch = () => {
    const { searchCondition } = useAnalysisStore();

    return useInfiniteQuery({
        queryKey: ['search', searchCondition.keyword, searchCondition.includeShorts],
        queryFn: ({ pageParam }) => fetchYoutubeData({ pageParam, searchCondition }),
        initialPageParam: undefined as string | undefined,
        getNextPageParam: (lastPage) => lastPage.nextPageToken,
        enabled: !!searchCondition.keyword,
        staleTime: Infinity, // User requested aggressive caching
        gcTime: 1000 * 60 * 60 * 24, // 24h
    });
};
