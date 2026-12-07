
"use client";

import { useEffect, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  LineChart,
  Line,
} from "recharts";
import {
  RefreshCw,
  TrendingUp,
  Eye,
  Users,
  FileText,
} from "lucide-react";

interface Article {
  id: string;
  title: string;
  totalViews: number;
  totalReaders: number;
  views: {
    userId: string;
    count: number;
    firstViewedAt: string;
    lastViewedAt: string;
    user?: {
      name?: string;
      avatarUrl?: string | null;
    };
  }[];
}

interface Reader {
  id: string;
  name: string;
  avatarUrl: string | null;
  totalViews: number;
  articlesRead: number;
}

interface AnalyticsData {
  success: boolean;
  summary: {
    totalArticles: number;
    totalViews: number;
    uniqueReaders: number;
  };
  popularArticles: Article[];
  topReaders: Reader[];
}

const panelClass =
  "rounded-2xl border border-white/[0.07] bg-[#12151e] p-5 md:p-6";

const tooltipStyle = {
  backgroundColor: "#171b27",
  border: "1px solid rgba(255,255,255,0.1)",
  borderRadius: "10px",
  color: "#fff",
};

function formatNumber(value: number) {
  return value.toLocaleString("id-ID");
}

function shortTitle(value: string, max = 25) {
  return value.length > max
    ? `${value.slice(0, max)}...`
    : value;
}

export default function AnalyticsDashboard() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadAnalytics() {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(
        "/api/outline/analytics",
        { cache: "no-store" }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Failed to load analytics"
        );
      }

      setData(result);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load analytics"
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAnalytics();
  }, []);

  if (loading) {
    return (
      <div className={`${panelClass} py-24 text-center`}>
        <RefreshCw
          className="mx-auto mb-4 animate-spin text-indigo-400"
          size={28}
        />
        <p className="text-sm text-gray-300">
          Loading analytics...
        </p>
        <p className="mt-2 text-xs text-gray-500">
          Fetching Outline statistics
        </p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className={`${panelClass} py-16 text-center`}>
        <p className="text-sm text-red-400">
          {error || "Analytics data unavailable"}
        </p>

        <button
          onClick={loadAnalytics}
          className="mt-5 rounded-lg bg-indigo-600 px-4 py-2 text-sm hover:bg-indigo-500"
        >
          Try again
        </button>
      </div>
    );
  }

  const articles = data.popularArticles || [];
  const readers = data.topReaders || [];

  const topArticles = articles.slice(0, 10);
  const topReaders = readers.slice(0, 10);

  // Data ini merupakan jumlah pembaca yang
  // terakhir tercatat aktif pada masing-masing tanggal.
  // Bukan total seluruh klik harian.
  const activityMap = new Map<string, number>();

  for (const article of articles) {
    for (const view of article.views || []) {
      if (!view.lastViewedAt) continue;

      const date = new Date(view.lastViewedAt);

      if (Number.isNaN(date.getTime())) continue;

      const key = date.toISOString().slice(0, 10);

      activityMap.set(
        key,
        (activityMap.get(key) || 0) + 1
      );
    }
  }

  const activityData = Array.from(activityMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-30)
    .map(([date, readers]) => ({
      date: new Date(`${date}T00:00:00`).toLocaleDateString(
        "id-ID",
        {
          day: "2-digit",
          month: "short",
        }
      ),
      readers,
    }));

  const articleChartData = topArticles.map((article) => ({
    name: shortTitle(article.title, 32),
    views: article.totalViews,
    fullTitle: article.title,
  }));

  const readerChartData = topReaders.map((reader) => ({
    name: shortTitle(reader.name, 22),
    views: reader.totalViews,
  }));

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-indigo-400">
            KNOWLEDGE ANALYTICS
          </p>
          <h1 className="mt-2 text-2xl font-bold">
            Statistics
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Reading performance across your knowledge base.
          </p>
        </div>

        <button
          onClick={loadAnalytics}
          className="flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-sm text-gray-300 transition hover:bg-white/5"
        >
          <RefreshCw size={15} />
          Refresh
        </button>
      </div>

      {/* SUMMARY */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className={panelClass}>
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-400">
              Total Articles
            </p>
            <FileText className="text-indigo-400" size={19} />
          </div>
          <h2 className="mt-4 text-3xl font-bold">
            {formatNumber(data.summary.totalArticles)}
          </h2>
        </div>

        <div className={panelClass}>
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-400">
              Total Views
            </p>
            <Eye className="text-violet-400" size={19} />
          </div>
          <h2 className="mt-4 text-3xl font-bold">
            {formatNumber(data.summary.totalViews)}
          </h2>
        </div>

        <div className={panelClass}>
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-400">
              Unique Readers
            </p>
            <Users className="text-emerald-400" size={19} />
          </div>
          <h2 className="mt-4 text-3xl font-bold">
            {formatNumber(data.summary.uniqueReaders)}
          </h2>
        </div>
      </div>

      {/* READING ACTIVITY */}
      <section className={panelClass}>
        <div className="mb-6">
          <div className="flex items-center gap-2">
            <TrendingUp size={18} className="text-indigo-400" />
            <h2 className="font-semibold">
              Reading Activity
            </h2>
          </div>

          <p className="mt-1 text-xs text-gray-500">
            Readers grouped by their last recorded visit date.
          </p>
        </div>

        {activityData.length > 0 ? (
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={activityData}
                margin={{
                  top: 10,
                  right: 15,
                  left: 0,
                  bottom: 5,
                }}
              >
                <CartesianGrid
                  stroke="#252a38"
                  strokeDasharray="3 3"
                  vertical={false}
                />

                <XAxis
                  dataKey="date"
                  stroke="#71788a"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 11 }}
                />

                <YAxis
                  stroke="#71788a"
                  tickLine={false}
                  axisLine={false}
                  allowDecimals={false}
                  tick={{ fontSize: 11 }}
                />

                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value) => [
                    `${value ?? 0} readers`,
                    "Activity",
                  ]}
                />

                <Line
                  type="monotone"
                  dataKey="readers"
                  stroke="#818cf8"
                  strokeWidth={3}
                  dot={{
                    fill: "#818cf8",
                    stroke: "#12151e",
                    strokeWidth: 2,
                    r: 4,
                  }}
                  activeDot={{ r: 7 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="flex h-[250px] items-center justify-center text-sm text-gray-500">
            No reader activity data available.
          </div>
        )}
      </section>

      {/* MOST VIEWED ARTICLES */}
      <section className={panelClass}>
        <div className="mb-6">
          <h2 className="font-semibold">
            Most Viewed Articles
          </h2>
          <p className="mt-1 text-xs text-gray-500">
            Top 10 articles ranked by total views.
          </p>
        </div>

        <div className="h-[390px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={articleChartData}
              layout="vertical"
              margin={{
                top: 5,
                right: 25,
                left: 15,
                bottom: 5,
              }}
            >
              <CartesianGrid
                stroke="#252a38"
                horizontal={false}
              />

              <XAxis
                type="number"
                stroke="#71788a"
                tickLine={false}
                axisLine={false}
                allowDecimals={false}
              />

              <YAxis
                type="category"
                dataKey="name"
                width={150}
                stroke="#a1a1aa"
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 11 }}
              />

              <Tooltip
                contentStyle={tooltipStyle}
                labelFormatter={(_, payload) =>
                  payload?.[0]?.payload?.fullTitle || ""
                }
                formatter={(value) => [
                  formatNumber(Number(value || 0)),
                  "Views",
                ]}
              />

              <Bar
                dataKey="views"
                fill="#818cf8"
                radius={[0, 6, 6, 0]}
                barSize={22}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* TOP READERS */}
      <section className={panelClass}>
        <div className="mb-6">
          <h2 className="font-semibold">
            Top Readers
          </h2>
          <p className="mt-1 text-xs text-gray-500">
            Users ranked by total recorded views.
          </p>
        </div>

        <div className="h-[390px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={readerChartData}
              layout="vertical"
              margin={{
                top: 5,
                right: 25,
                left: 15,
                bottom: 5,
              }}
            >
              <CartesianGrid
                stroke="#252a38"
                horizontal={false}
              />

              <XAxis
                type="number"
                stroke="#71788a"
                tickLine={false}
                axisLine={false}
                allowDecimals={false}
              />

              <YAxis
                type="category"
                dataKey="name"
                width={130}
                stroke="#a1a1aa"
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 11 }}
              />

              <Tooltip
                contentStyle={tooltipStyle}
                formatter={(value) => [
                  formatNumber(Number(value || 0)),
                  "Views",
                ]}
              />

              <Bar
                dataKey="views"
                fill="#a78bfa"
                radius={[0, 6, 6, 0]}
                barSize={22}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
}
