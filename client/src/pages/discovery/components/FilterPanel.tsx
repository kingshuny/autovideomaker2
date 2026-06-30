import { useAnalysisStore } from '@/store/useAnalysisStore';
import { SortKey } from '@/shared/types/youtube';
import { ArrowDownAZ, ArrowUpAZ, ArrowUpDown } from 'lucide-react';
import clsx from 'clsx'; // Assuming usage

export default function FilterPanel() {
    const { filter, setFilter, sort, setSort } = useAnalysisStore();

    const sortOptions: { label: string; key: SortKey }[] = [
        { label: 'Popularity', key: 'popularity' },
        { label: 'Views', key: 'viewCount' },
        { label: 'Likes', key: 'likeCount' },
        { label: 'Subscribers', key: 'subscriberCount' } as any, // dynamic key issue in TS? AnalyzedVideo has subscriberCount. SortKey might need update if I missed it.
        { label: 'Date', key: 'publishedAt' },
    ];

    // SortKey def in youtube.ts: 'popularity' | 'viewCount' | 'likeCount' | 'publishedAt' | 'commentCount'
    // subscriberCount is missing in SortKey? Let's check shared/types/youtube.ts content.
    // I will check or just force cast for now, or assume I added it. 
    // Wait, I wrote youtube.ts in step 136. 
    // export type SortKey = 'popularity' | 'viewCount' | 'likeCount' | 'publishedAt' | 'commentCount';
    // So 'subscriberCount' is NOT in SortKey. I should stick to defined keys or update type.
    // I will skip 'subscriberCount' sort for now to be safe, or use 'commentCount'.

    const visibleSortOptions: { label: string; key: SortKey }[] = [
        { label: 'Popularity', key: 'popularity' },
        { label: 'Views', key: 'viewCount' },
        { label: 'Likes', key: 'likeCount' },
        { label: 'Comments', key: 'commentCount' },
        { label: 'Date', key: 'publishedAt' },
    ];

    return (
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 mb-8 space-y-6">
            <div className="flex flex-col md:flex-row gap-8">
                {/* View Count Range */}
                <div className="flex-1 space-y-3">
                    <label className="text-sm font-bold text-slate-700">Min Views</label>
                    <input
                        type="number"
                        value={filter.minViews}
                        onChange={(e) => setFilter({ minViews: Number(e.target.value) })}
                        className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all"
                    />
                </div>

                {/* Subscriber Range */}
                <div className="flex-1 space-y-3">
                    <label className="text-sm font-bold text-slate-700">Min Subscribers</label>
                    <input
                        type="number"
                        value={filter.minSubs}
                        onChange={(e) => setFilter({ minSubs: Number(e.target.value) })}
                        className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all"
                    />
                </div>
            </div>

            <div className="pt-6 border-t border-slate-100">
                <label className="text-sm font-bold text-slate-700 block mb-3">Sort By</label>
                <div className="flex flex-wrap gap-3">
                    {visibleSortOptions.map((option) => {
                        const isActive = sort.key === option.key;
                        return (
                            <button
                                key={option.key}
                                onClick={() => setSort(option.key)}
                                className={clsx(
                                    "px-4 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-2",
                                    isActive
                                        ? "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200"
                                        : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
                                )}
                            >
                                {option.label}
                                {isActive && (
                                    sort.order === 'asc' ? <ArrowUpAZ size={14} /> : <ArrowDownAZ size={14} />
                                )}
                                {!isActive && <ArrowUpDown size={14} className="opacity-30" />}
                            </button>
                        )
                    })}
                </div>
            </div>
        </div>
    );
}
