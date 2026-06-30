import { Search, SlidersHorizontal } from 'lucide-react';
import { useAnalysisStore } from '@/store/useAnalysisStore';
import { FormEvent, useState } from 'react';

export default function SearchBar() {
    const { searchCondition, setSearchCondition } = useAnalysisStore();
    const [localKeyword, setLocalKeyword] = useState(searchCondition.keyword);

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        if (localKeyword.trim()) {
            setSearchCondition({ keyword: localKeyword });
        }
    };

    return (
        <div className="w-full max-w-4xl mx-auto mb-8">
            <form onSubmit={handleSubmit} className="relative group">
                <div className="relative flex items-center">
                    <Search className="absolute left-4 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
                    <input
                        type="text"
                        className="w-full pl-12 pr-12 py-4 bg-white rounded-2xl shadow-sm border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all font-medium text-lg placeholder:text-slate-300"
                        placeholder="Search for video topics (e.g., 'productivity', 'coding vlog')..."
                        value={localKeyword}
                        onChange={(e) => setLocalKeyword(e.target.value)}
                    />
                    <button
                        type="button"
                        className="absolute right-4 p-2 text-slate-400 hover:text-indigo-500 transition-colors"
                    >
                        <SlidersHorizontal size={20} />
                    </button>
                </div>
            </form>

            <div className="flex gap-4 mt-4 px-2">
                {/* Toggles for Shorts/Long form could go here */}
                <label className="flex items-center gap-2 cursor-pointer text-sm font-medium text-slate-600 hover:text-indigo-600 transition-colors">
                    <input
                        type="checkbox"
                        checked={searchCondition.includeShorts}
                        onChange={(e) => setSearchCondition({ includeShorts: e.target.checked })}
                        className="rounded text-indigo-600 focus:ring-indigo-500"
                    />
                    Include Shorts
                </label>
            </div>
        </div>
    );
}
