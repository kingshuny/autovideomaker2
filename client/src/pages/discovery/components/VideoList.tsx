import { useYoutubeSearch } from '../hooks/useYoutubeSearch';
import { useVideoFilter } from '../hooks/useVideoFilter';
import { useAnalysisStore } from '@/store/useAnalysisStore';
import VideoDetailModal from './VideoDetailModal';
import { useRef, useCallback } from 'react';
import { Play, TrendingUp } from 'lucide-react';
import { formatCompactNumber, formatDuration } from '@/shared/utils/format';
import clsx from 'clsx'; // Assuming clsx is installed or just use regular strings

export default function VideoList() {
    const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading, isError } = useYoutubeSearch();
    const { selectedVideo, setSelectedVideo } = useAnalysisStore();

    // Flatten data
    const rawVideos = data?.pages.flatMap(page => page.data) || [];
    const videos = useVideoFilter(rawVideos);

    // Intersection Observer for Infinite Scroll
    const observer = useRef<IntersectionObserver | null>(null);
    const lastVideoElementRef = useCallback((node: HTMLDivElement) => {
        if (isFetchingNextPage) return;
        if (observer.current) observer.current.disconnect();
        observer.current = new IntersectionObserver(entries => {
            if (entries[0].isIntersecting && hasNextPage) {
                fetchNextPage();
            }
        });
        if (node) observer.current.observe(node);
    }, [isFetchingNextPage, hasNextPage, fetchNextPage]);

    if (isLoading) return <div className="text-center py-20 text-slate-500">Loading videos...</div>;
    if (isError) return <div className="text-center py-20 text-red-500">Error fetching data. Check quota or key.</div>;
    if (videos.length === 0 && rawVideos.length === 0) return <div className="text-center py-20 text-slate-400">Search to see results.</div>;

    return (
        <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 pb-20">
                {videos.map((video, index) => {
                    const isLastElement = index === videos.length - 1;
                    return (
                        <div
                            key={video.id}
                            ref={isLastElement ? lastVideoElementRef : null}
                            onClick={() => setSelectedVideo(video)}
                            className="group bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 cursor-pointer border border-slate-100"
                        >
                            <div className="relative aspect-video overflow-hidden">
                                <img
                                    src={video.thumbnailUrl}
                                    alt={video.title}
                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                                />
                                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors" />
                                <div className="absolute bottom-2 right-2 px-2 py-1 bg-black/70 text-white text-xs rounded font-medium">
                                    {formatDuration(video.duration)}
                                </div>
                                <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                    <div className="w-12 h-12 rounded-full bg-white/90 flex items-center justify-center shadow-lg transform scale-90 group-hover:scale-100 transition-transform">
                                        <Play size={24} className="text-indigo-600 ml-1" />
                                    </div>
                                </div>
                            </div>

                            <div className="p-4">
                                <h3 className="font-bold text-slate-900 line-clamp-2 mb-2 group-hover:text-indigo-600 transition-colors">
                                    {video.title}
                                </h3>
                                <div className="flex items-center justify-between text-xs text-slate-500 mb-3">
                                    <span className="font-medium text-slate-700">{video.channelTitle}</span>
                                    <span>{new Date(video.publishedAt).toLocaleDateString()}</span>
                                </div>

                                <div className="flex items-center justify-between pt-3 border-t border-slate-50">
                                    <div className="flex flex-col">
                                        <span className="text-xs text-slate-400 font-medium uppercase tracking-wider">Views</span>
                                        <span className="text-sm font-bold text-slate-700">{formatCompactNumber(video.viewCount)}</span>
                                    </div>
                                    <div className="flex flex-col items-end">
                                        <span className="text-xs text-slate-400 font-medium uppercase tracking-wider">Pop. Score</span>
                                        <div className="flex items-center gap-1 text-indigo-600 font-bold">
                                            <TrendingUp size={14} />
                                            {video.popularity}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>

            {isFetchingNextPage && <div className="text-center py-8 text-slate-400">Loading more...</div>}

            <VideoDetailModal
                video={selectedVideo}
                isOpen={!!selectedVideo}
                onClose={() => setSelectedVideo(null)}
            />
        </>
    );
}
