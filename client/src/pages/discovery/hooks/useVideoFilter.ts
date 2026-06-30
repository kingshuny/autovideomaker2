import { useMemo } from "react";
import { useAnalysisStore } from "@/store/useAnalysisStore";
import { type AnalyzedVideo } from "@/shared/types/youtube";

export const useVideoFilter = (rawData: AnalyzedVideo[] = []) => {
  const { filter, sort } = useAnalysisStore();

  const processedData = useMemo(() => {
    let result = [...rawData];

    // 1. Filtering
    result = result.filter(
      (v) =>
        v.viewCount >= filter.minViews &&
        v.viewCount <= filter.maxViews &&
        v.subscriberCount >= filter.minSubs &&
        v.subscriberCount <= filter.maxSubs &&
        v.likeCount >= filter.minLikes &&
        v.likeCount <= filter.maxLikes,
    );

    // Date Filtering (Optional in mvp but good to have)
    if (filter.startDate) {
      result = result.filter(
        (v) => new Date(v.publishedAt) >= new Date(filter.startDate!),
      );
    }
    if (filter.endDate) {
      result = result.filter(
        (v) => new Date(v.publishedAt) <= new Date(filter.endDate!),
      );
    }

    // 2. Sorting
    if (sort.order !== "default") {
      result.sort((a, b) => {
        const valA = a[sort.key];
        const valB = b[sort.key];

        if (typeof valA === "string" && typeof valB === "string") {
          return sort.order === "asc"
            ? valA.localeCompare(valB)
            : valB.localeCompare(valA);
        }

        // Number comparison
        const numA = Number(valA || 0);
        const numB = Number(valB || 0);
        return sort.order === "asc" ? numA - numB : numB - numA;
      });
    } else {
      // Default: Popularity Descending
      result.sort((a, b) => b.popularity - a.popularity);
    }

    return result;
  }, [rawData, filter, sort]);

  return processedData;
};
