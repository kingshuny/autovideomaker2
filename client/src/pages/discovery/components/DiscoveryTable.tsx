import { useState, useMemo } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/common/ui/table";
import { type AnalyzedVideo } from "@/types/youtube";
import { ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react";
import { Button } from "@/common/ui/button";

type SortField = "popularity" | "viewCount" | "subscriberCount" | "publishedAt";
type SortDirection = "asc" | "desc" | null;

interface DiscoveryTableProps {
  data: AnalyzedVideo[];
  onVideoClick: (video: AnalyzedVideo) => void;
}

export default function DiscoveryTable({
  data,
  onVideoClick,
}: DiscoveryTableProps) {
  const [sortField, setSortField] = useState<SortField>("popularity");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      if (sortDirection === "desc") setSortDirection("asc");
      else if (sortDirection === "asc")
        setSortDirection(null); // Reset to default
      else setSortDirection("desc");
    } else {
      setSortField(field);
      setSortDirection("desc");
    }
  };

  const sortedData = useMemo(() => {
    if (!sortDirection) return data; // Default order (usually API relevance) -> Wait, user asked Default = Popularity Desc.

    return [...data].sort((a, b) => {
      const aValue = a[sortField] || 0;
      const bValue = b[sortField] || 0;

      if (aValue < bValue) return sortDirection === "asc" ? -1 : 1;
      if (aValue > bValue) return sortDirection === "asc" ? 1 : -1;
      return 0;
    });
  }, [data, sortField, sortDirection]);

  const getSortIcon = (field: SortField) => {
    if (sortField !== field)
      return <ArrowUpDown className="ml-2 h-4 w-4 opacity-50" />;
    if (sortDirection === "asc") return <ArrowUp className="ml-2 h-4 w-4" />;
    if (sortDirection === "desc") return <ArrowDown className="ml-2 h-4 w-4" />;
    return <ArrowUpDown className="ml-2 h-4 w-4 opacity-50" />;
  };

  return (
    <div className="rounded-md border bg-white shadow-sm overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow className="bg-slate-50 hover:bg-slate-50">
            <TableHead className="w-[300px]">Video</TableHead>
            <TableHead>
              <Button
                variant="ghost"
                className="p-0 hover:bg-transparent font-semibold"
                onClick={() => handleSort("viewCount")}
              >
                Views {getSortIcon("viewCount")}
              </Button>
            </TableHead>
            <TableHead>Channel</TableHead>
            <TableHead>
              <Button
                variant="ghost"
                className="p-0 hover:bg-transparent font-semibold"
                onClick={() => handleSort("subscriberCount")}
              >
                Subs {getSortIcon("subscriberCount")}
              </Button>
            </TableHead>
            <TableHead>
              <Button
                variant="ghost"
                className="p-0 hover:bg-transparent font-semibold"
                onClick={() => handleSort("popularity")}
              >
                Popularity {getSortIcon("popularity")}
              </Button>
            </TableHead>
            <TableHead>Published</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sortedData.map((video) => (
            <TableRow
              key={video.id}
              onClick={() => onVideoClick(video)}
              className="cursor-pointer hover:bg-slate-50 transition-colors"
            >
              <TableCell className="font-medium">
                <div className="flex gap-3 items-center">
                  <img
                    src={video.thumbnailUrl}
                    alt={video.title}
                    className="w-24 h-14 object-cover rounded shadow-sm"
                  />
                  <div className="flex flex-col gap-1 max-w-[200px]">
                    <span className="line-clamp-2 text-sm leading-tight text-slate-700">
                      {video.title}
                    </span>
                    <span className="text-xs text-slate-400">
                      {video.duration}
                    </span>
                  </div>
                </div>
              </TableCell>
              <TableCell>{video.viewCount.toLocaleString()}</TableCell>
              <TableCell>
                <div className="flex flex-col">
                  <span className="text-sm font-medium">
                    {video.channelTitle}
                  </span>
                  <span className="text-xs text-slate-500">
                    {video.totalVideoCount.toLocaleString()} videos
                  </span>
                </div>
              </TableCell>
              <TableCell>{video.subscriberCount.toLocaleString()}</TableCell>
              <TableCell>
                <div className="flex items-center">
                  <span
                    className={
                      sortField === "popularity"
                        ? "font-bold text-indigo-600"
                        : ""
                    }
                  >
                    {video.popularity.toFixed(3)}
                  </span>
                </div>
              </TableCell>
              <TableCell className="text-slate-500 text-xs">
                {new Date(video.publishedAt).toLocaleDateString()}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
