import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { Button } from "@/common/ui/button";
import { Input } from "@/common/ui/input";
import {
  Search,
  Loader2,
  Eye,
  Calendar,
  ThumbsUp,
  Users,
  PlayCircle,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  TrendingUp,
} from "lucide-react";
import { fetchYoutubeData } from "@/pages/discovery/api/fetchYoutubeData";
import { type AnalyzedVideo } from "@/types/youtube";
import VideoDetailModal from "./components/VideoDetailModal";
import FilterModal from "./components/FilterModal";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { subMonths, parseISO, format } from "date-fns";

interface FilterState {
  viewRange: [number, number];
  subRange: [number, number];
  dateRange: { from: Date | undefined; to: Date | undefined };
}

// [필수] 정렬 가능한 모든 키 정의
type SortKey =
  | "viewCount"
  | "likeCount"
  | "subscriberCount"
  | "performance"
  | "publishedAt"
  | null;

interface SortConfig {
  key: SortKey;
  direction: "asc" | "desc" | null;
}

export default function DiscoveryPage() {
  const [keyword, setKeyword] = useState("");
  const [searchState, setSearchState] = useState({
    keyword: "",
    includeShorts: true,
  });

  const defaultFilters: FilterState = {
    viewRange: [0, 1000000],
    subRange: [0, 1000000],
    dateRange: {
      from: subMonths(new Date(), 6),
      to: new Date(),
    },
  };

  const [filters, setFilters] = useState<FilterState>(defaultFilters);
  const [loading, setLoading] = useState(false);
  const [videos, setVideos] = useState<AnalyzedVideo[]>([]);
  const [nextPageToken, setNextPageToken] = useState<string | undefined>(
    undefined,
  );
  const [error, setError] = useState("");
  const [selectedVideo, setSelectedVideo] = useState<AnalyzedVideo | null>(
    null,
  );
  const observerTarget = useRef<HTMLDivElement>(null);

  // 정렬 상태
  const [sortConfig, setSortConfig] = useState<SortConfig>({
    key: null,
    direction: null,
  });

  // 정렬 핸들러 (3단 토글)
  const handleSort = (key: SortKey) => {
    setSortConfig((current) => {
      if (current.key !== key) return { key, direction: "desc" }; // 새 키는 내림차순부터
      if (current.direction === "desc") return { key, direction: "asc" }; // 내림 -> 오름
      return { key: null, direction: null }; // 오름 -> 초기화
    });
  };

  // 1차: 필터링
  const filteredVideos = useMemo(() => {
    return videos.filter((video) => {
      const views = video.viewCount;
      const [minView, maxView] = filters.viewRange;
      if (views < minView) return false;
      if (maxView < 1000000 && views > maxView) return false;

      const subs = video.subscriberCount;
      const [minSub, maxSub] = filters.subRange;
      if (subs < minSub) return false;
      if (maxSub < 1000000 && subs > maxSub) return false;

      if (filters.dateRange.from && filters.dateRange.to) {
        const pubDate = parseISO(video.publishedAt);
        if (
          pubDate < filters.dateRange.from ||
          pubDate > filters.dateRange.to
        ) {
          return false;
        }
      }
      return true;
    });
  }, [videos, filters]);

  // 2차: 정렬 (사장님 요청사항 완벽 반영)
  const sortedVideos = useMemo(() => {
    const items = [...filteredVideos];
    if (!sortConfig.key || !sortConfig.direction) return items;

    return items.sort((a, b) => {
      let aValue: number = 0;
      let bValue: number = 0;

      // 정렬 키별 값 추출
      if (sortConfig.key === "performance") {
        // 인기도 = 조회수 / 구독자수
        aValue = a.viewCount / (a.subscriberCount || 1);
        bValue = b.viewCount / (b.subscriberCount || 1);
      } else if (sortConfig.key === "publishedAt") {
        aValue = new Date(a.publishedAt).getTime();
        bValue = new Date(b.publishedAt).getTime();
      } else {
        // viewCount, likeCount, subscriberCount 등 숫자형 데이터
        aValue = a[sortConfig.key as keyof AnalyzedVideo] as number;
        bValue = b[sortConfig.key as keyof AnalyzedVideo] as number;
      }

      if (aValue < bValue) return sortConfig.direction === "asc" ? -1 : 1;
      if (aValue > bValue) return sortConfig.direction === "asc" ? 1 : -1;
      return 0;
    });
  }, [filteredVideos, sortConfig]);

  const handleSearch = async (e?: React.FormEvent, isLoadMore = false) => {
    e?.preventDefault();
    const currentKeyword = isLoadMore ? searchState.keyword : keyword;

    if (!currentKeyword.trim()) return;

    if (!isLoadMore) {
      setLoading(true);
      setVideos([]);
      setSearchState({ keyword, includeShorts: searchState.includeShorts });
      setSortConfig({ key: null, direction: null });
    }

    setError("");
    try {
      const token = isLoadMore ? nextPageToken : undefined;
      const result = await fetchYoutubeData({
        pageParam: token,
        searchCondition: {
          keyword: currentKeyword,
          includeShorts: searchState.includeShorts,
        },
      });

      if (isLoadMore) {
        setVideos((prev) => [...prev, ...result.data]);
      } else {
        setVideos(result.data);
      }
      setNextPageToken(result.nextPageToken);
    } catch (err) {
      console.error(err);
      setError("Failed to fetch videos. Please check your API key.");
    } finally {
      setLoading(false);
    }
  };

  const handleObserver = useCallback(
    (entries: IntersectionObserverEntry[]) => {
      const [target] = entries;
      if (target.isIntersecting && nextPageToken && !loading) {
        handleSearch(undefined, true);
      }
    },
    [nextPageToken, loading, searchState],
  );

  useEffect(() => {
    const element = observerTarget.current;
    const observer = new IntersectionObserver(handleObserver, {
      threshold: 1.0,
      rootMargin: "100px",
    });
    if (element) observer.observe(element);
    return () => {
      if (element) observer.unobserve(element);
    };
  }, [handleObserver]);

  const chartData = [...sortedVideos].slice(0, 50).map((v) => ({
    name: v.title.substring(0, 10) + "...",
    views: v.viewCount,
    fullTitle: v.title,
  }));

  // 정렬 아이콘 렌더링 헬퍼
  const SortHeader = ({
    label,
    colKey,
    icon: Icon,
  }: {
    label: string;
    colKey: SortKey;
    icon: any;
  }) => (
    <th
      className="px-4 py-4 font-semibold text-neutral-400 text-right cursor-pointer hover:bg-neutral-900/50 transition-colors select-none whitespace-nowrap"
      onClick={() => handleSort(colKey)}
    >
      <div className="flex items-center justify-end gap-1">
        <Icon className="w-4 h-4 text-neutral-500" />
        {label}
        {sortConfig.key !== colKey ? (
          <ArrowUpDown className="w-3 h-3 text-neutral-700 opacity-50" />
        ) : sortConfig.direction === "asc" ? (
          <ArrowUp className="w-3 h-3 text-white" />
        ) : (
          <ArrowDown className="w-3 h-3 text-white" />
        )}
      </div>
    </th>
  );

  return (
    <div className="space-y-8 pb-20">
      {/* Header */}
      <div className="flex flex-col space-y-4">
        <h1 className="text-3xl font-bold tracking-tight text-white">
          Material Discovery
        </h1>
        <p className="text-neutral-400">
          Search and analyze YouTube content to find high-performing topics.
        </p>

        <div className="w-full max-w-4xl space-y-4">
          <form
            onSubmit={(e) => handleSearch(e, false)}
            className="flex items-center gap-2"
          >
            <div className="flex-1 flex items-center bg-neutral-900 border border-neutral-800 rounded-lg shadow-sm gap-2 text-white focus-within:border-neutral-700">
              <Search className="w-5 h-5 text-neutral-500 ml-2" />
              <Input
                className="border-0 focus-visible:ring-0 shadow-none text-lg bg-transparent text-white placeholder:text-neutral-500"
                type="text"
                placeholder="Search keywords..."
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
              />
            </div>
            <Button type="submit" disabled={loading} size="lg" className="px-8 bg-white text-black hover:bg-neutral-200">
              {loading && !videos.length ? (
                <Loader2 className="w-5 h-5 mr-2 animate-spin" />
              ) : null}
              Search
            </Button>
            <FilterModal activeFilters={filters} onApply={setFilters} />
          </form>

          <div className="flex items-center gap-6 px-1">
            <label className="flex items-center gap-2 cursor-pointer group">
              <div
                className={`w-5 h-5 rounded border flex items-center justify-center transition-colors ${searchState.includeShorts ? "bg-white border-white" : "border-neutral-800 bg-neutral-950"}`}
              >
                <input
                  type="checkbox"
                  className="hidden"
                  checked={searchState.includeShorts}
                  onChange={(e) =>
                    setSearchState({
                      ...searchState,
                      includeShorts: e.target.checked,
                    })
                  }
                />
                {searchState.includeShorts && (
                  <div className="w-2.5 h-2.5 bg-black rounded-[1px]" />
                )}
              </div>
              <span className="text-sm font-medium text-neutral-400 group-hover:text-white">
                Include Shorts
              </span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer group">
              <div
                className={`w-5 h-5 rounded border flex items-center justify-center transition-colors border-neutral-800 bg-neutral-900`}
              >
                <div className="w-2.5 h-2.5 bg-neutral-700 rounded-[1px]" />
              </div>
              <span className="text-sm font-medium text-neutral-600">
                Long Form (Always On)
              </span>
            </label>
          </div>
        </div>
        {error && <p className="text-sm text-red-500 font-medium">{error}</p>}
      </div>

      {/* Charts */}
      {sortedVideos.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-in slide-in-from-bottom-4 duration-700">
          <div className="lg:col-span-3 bg-neutral-950 p-6 rounded-xl border border-neutral-800 shadow-sm">
            <h3 className="text-lg font-bold text-white mb-6">
              Top 50 Videos Analysis
            </h3>
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  margin={{ top: 10, right: 30, left: 0, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#1f1f1f"
                  />
                  <XAxis dataKey="name" hide />
                  <YAxis
                    domain={[0, 1000000]}
                    allowDataOverflow={true}
                    tickFormatter={(val) =>
                      val >= 1000000 ? `${val / 1000000}M` : `${val / 1000}k`
                    }
                    stroke="#404040"
                    fontSize={12}
                  />
                  <Tooltip
                    cursor={{ fill: "#111111" }}
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const data = payload[0].payload;
                        return (
                          <div className="bg-black p-3 border border-neutral-800 shadow-lg rounded-lg text-xs">
                            <p className="font-bold mb-1 text-white">
                              {data.fullTitle}
                            </p>
                            <p className="text-white font-medium">
                              {data.views.toLocaleString()} views
                            </p>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Bar dataKey="views" fill="#ffffff" radius={[4, 4, 0, 0]}>
                    {chartData.map((_, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fillOpacity={0.6 + index / 120}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Table Area - 컬럼 분리 및 정렬 기능 완비 */}
      {videos.length > 0 ? (
        <>
          <div className="bg-neutral-950 border border-neutral-800 rounded-xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-neutral-900 border-b border-neutral-800 select-none">
                  <tr>
                    <th className="px-6 py-4 font-semibold text-neutral-400 w-[100px]">
                      Preview
                    </th>
                    <th className="px-6 py-4 font-semibold text-neutral-400 min-w-[200px]">
                      Video Title & Channel
                    </th>

                    {/* [복구 및 추가] 모든 지표 정렬 가능 */}
                    <SortHeader
                      label="Subs"
                      colKey="subscriberCount"
                      icon={Users}
                    />
                    <SortHeader label="Views" colKey="viewCount" icon={Eye} />
                    <SortHeader
                      label="Likes"
                      colKey="likeCount"
                      icon={ThumbsUp}
                    />
                    <SortHeader
                      label="Perf (V/S)"
                      colKey="performance"
                      icon={TrendingUp}
                    />
                    <SortHeader
                      label="Date"
                      colKey="publishedAt"
                      icon={Calendar}
                    />
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-900">
                  {sortedVideos.map((video) => {
                    // Performance (인기도) 계산
                    const performance =
                      video.subscriberCount > 0
                        ? (video.viewCount / video.subscriberCount).toFixed(2)
                        : "N/A";
                    const isHighPerf = parseFloat(performance) >= 1.0;

                    return (
                      <tr
                        key={video.id}
                        onClick={() =>
                          window.open(
                            `https://www.youtube.com/watch?v=${video.id}`,
                            "_blank",
                            "noopener,noreferrer",
                          )
                        }
                        className="hover:bg-neutral-900/40 transition-colors cursor-pointer group"
                      >
                        {/* 썸네일 */}
                        <td className="px-6 py-4">
                          <div
                            className="relative w-24 aspect-video rounded-lg overflow-hidden shadow-sm hover:shadow-md transition-all group/thumb"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedVideo(video);
                            }}
                          >
                            <img
                              src={video.thumbnailUrl}
                              alt={video.title}
                              className="w-full h-full object-cover"
                              loading="lazy"
                            />
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/thumb:opacity-100 flex items-center justify-center transition-opacity">
                              <PlayCircle className="w-8 h-8 text-white opacity-90" />
                            </div>
                          </div>
                        </td>

                        {/* 제목 및 채널명 */}
                        <td className="px-6 py-4 max-w-sm">
                          <div className="font-medium text-white line-clamp-2 mb-1 group-hover:text-neutral-300 transition-colors">
                            {video.title}
                          </div>
                          <div className="text-neutral-400 text-xs">
                            {video.channelTitle}
                          </div>
                        </td>

                        {/* 구독자 (Subscribers) */}
                        <td className="px-4 py-4 text-right tabular-nums text-neutral-400">
                          {video.subscriberCount >= 1000000
                            ? (video.subscriberCount / 1000000).toFixed(1) + "M"
                            : (video.subscriberCount / 1000).toFixed(0) + "K"}
                        </td>

                        {/* 조회수 (Views) */}
                        <td className="px-4 py-4 text-right tabular-nums font-medium text-white">
                          {video.viewCount.toLocaleString()}
                        </td>

                        {/* 좋아요 (Likes) */}
                        <td className="px-4 py-4 text-right tabular-nums text-neutral-400">
                          {video.likeCount.toLocaleString()}
                        </td>

                        {/* 인기도 (Performance) */}
                        <td className="px-4 py-4 text-right tabular-nums">
                          <div
                            className={`font-bold ${isHighPerf ? "text-emerald-400" : "text-neutral-400"}`}
                          >
                            {performance}x
                          </div>
                        </td>

                        {/* 날짜 */}
                        <td className="px-4 py-4 text-right text-neutral-400 text-xs tabular-nums whitespace-nowrap">
                          {format(new Date(video.publishedAt), "MMM d, yyyy")}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div
            ref={observerTarget}
            className="h-10 flex items-center justify-center w-full py-8"
          >
            {loading && nextPageToken && (
              <div className="flex items-center gap-2 text-neutral-500">
                <Loader2 className="w-5 h-5 animate-spin" />
                <span className="text-sm font-medium">
                  Loading more results...
                </span>
              </div>
            )}
          </div>
        </>
      ) : (
        !loading && (
          <div className="text-center py-20 bg-neutral-950 rounded-xl border border-dashed border-neutral-800 text-neutral-500">
            <Search className="w-12 h-12 mx-auto mb-4 opacity-20" />
            <p>Enter a keyword to start discovering.</p>
          </div>
        )
      )}

      <VideoDetailModal
        isOpen={!!selectedVideo}
        onClose={() => setSelectedVideo(null)}
        video={selectedVideo}
      />
    </div>
  );
}
