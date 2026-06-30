import { useState, useEffect } from "react";
import { Button } from "@/common/ui/button";
import { Input } from "@/common/ui/input";
import { Label } from "@/common/ui/label";
import { Slider } from "@/common/ui/slider";
import { Popover, PopoverContent, PopoverTrigger } from "@/common/ui/popover";
import { SlidersHorizontal, CalendarIcon } from "lucide-react";
import { format, subMonths } from "date-fns";
import { type AnalyzedVideo } from "@/types/youtube";

interface FilterState {
  viewRange: [number, number];
  subRange: [number, number];
  dateRange: { from: Date | undefined; to: Date | undefined };
}

interface FilterModalProps {
  onApply: (filters: FilterState) => void;
  activeFilters?: FilterState;
}

export default function FilterModal({
  onApply,
  activeFilters,
}: FilterModalProps) {
  const [open, setOpen] = useState(false);

  // Default 6 months ago
  const defaultDate = subMonths(new Date(), 6);

  const [viewRange, setViewRange] = useState<[number, number]>([0, 1000000]);
  const [subRange, setSubRange] = useState<[number, number]>([0, 1000000]);
  const [dateFrom, setDateFrom] = useState<string>(
    format(defaultDate, "yyyy-MM-dd"),
  );
  const [dateTo, setDateTo] = useState<string>(
    format(new Date(), "yyyy-MM-dd"),
  );

  useEffect(() => {
    if (activeFilters) {
      setViewRange(activeFilters.viewRange);
      setSubRange(activeFilters.subRange);
      if (activeFilters.dateRange.from)
        setDateFrom(format(activeFilters.dateRange.from, "yyyy-MM-dd"));
      if (activeFilters.dateRange.to)
        setDateTo(format(activeFilters.dateRange.to, "yyyy-MM-dd"));
    }
  }, [activeFilters]);

  const handleApply = () => {
    onApply({
      viewRange,
      subRange,
      dateRange: {
        from: dateFrom ? new Date(dateFrom) : undefined,
        to: dateTo ? new Date(dateTo) : undefined,
      },
    });
    setOpen(false);
  };

  const handleReset = () => {
    setViewRange([0, 1000000]);
    setSubRange([0, 1000000]);
    setDateFrom(format(defaultDate, "yyyy-MM-dd"));
    setDateTo(format(new Date(), "yyyy-MM-dd"));
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" className="gap-2">
          <SlidersHorizontal className="w-4 h-4" />
          Filters
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[360px] p-6" align="end">
        <div className="space-y-6">
          <div>
            <h4 className="font-semibold leading-none mb-4">Filter Results</h4>
            <p className="text-xs text-muted-foreground mb-4">
              Refine your search results locally.
            </p>
          </div>

          {/* View Count Slider */}
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <Label>View Count</Label>
              <span className="text-xs text-neutral-400">
                {viewRange[0] >= 1000000
                  ? "1M+"
                  : viewRange[0].toLocaleString()}{" "}
                -{" "}
                {viewRange[1] >= 1000000
                  ? "1M+"
                  : viewRange[1].toLocaleString()}
              </span>
            </div>
            <Slider
              defaultValue={[0, 1000000]}
              value={viewRange}
              max={1000000}
              step={1000}
              onValueChange={(val) => setViewRange(val as [number, number])}
            />
          </div>

          {/* Subscriber Count Slider */}
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <Label>Subscribers</Label>
              <span className="text-xs text-neutral-400">
                {subRange[0] >= 1000000 ? "1M+" : subRange[0].toLocaleString()}{" "}
                -{" "}
                {subRange[1] >= 1000000 ? "1M+" : subRange[1].toLocaleString()}
              </span>
            </div>
            <Slider
              defaultValue={[0, 1000000]}
              value={subRange}
              max={1000000}
              step={1000}
              onValueChange={(val) => setSubRange(val as [number, number])}
            />
          </div>

          {/* Date Logic (Simplified Date Picker) */}
          <div className="space-y-3">
            <Label>Published Date</Label>
            <div className="flex items-center gap-2">
              <Input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="text-xs border-neutral-800 bg-black text-white"
              />
              <span className="text-neutral-500">-</span>
              <Input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="text-xs border-neutral-800 bg-black text-white"
              />
            </div>
          </div>

          <div className="pt-2 flex gap-2">
            <Button className="flex-1" onClick={handleApply}>
              Apply Filters
            </Button>
            <Button variant="ghost" onClick={handleReset}>
              Reset
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
