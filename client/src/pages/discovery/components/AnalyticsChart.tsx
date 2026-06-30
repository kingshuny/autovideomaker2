import { type AnalyzedVideo } from "@/shared/types/youtube";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { formatCompactNumber } from "@/shared/utils/format";

interface Props {
  data: AnalyzedVideo[];
}

export default function AnalyticsChart({ data }: Props) {
  // Take top 20 videos
  const topVideos = data.slice(0, 20);

  if (topVideos.length === 0) return null;

  return (
    <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 mb-8">
      <h3 className="text-lg font-bold text-slate-800 mb-6">
        Top Performing Videos
      </h3>
      <div className="h-[300px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={topVideos}
            margin={{ top: 10, right: 30, left: 0, bottom: 0 }}
          >
            <XAxis
              dataKey="title"
              tickFormatter={(val) =>
                val.length > 10 ? val.slice(0, 10) + "..." : val
              }
              tick={{ fontSize: 12, fill: "#64748b" }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tickFormatter={formatCompactNumber}
              tick={{ fontSize: 12, fill: "#64748b" }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ fill: "#f1f5f9" }}
              contentStyle={{
                borderRadius: "12px",
                border: "none",
                boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
              }}
            />
            <Bar dataKey="viewCount" radius={[4, 4, 0, 0]}>
              {topVideos.map((entry, index) => (
                <Cell
                  key={`cell-${index}`}
                  fill={index < 3 ? "#6366f1" : "#cbd5e1"}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
