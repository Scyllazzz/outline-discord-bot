
"use client";

import { useEffect, useState } from "react";
import {
  FileText,
  Users,
  FolderOpen,
  Clock,
  Search,
  RefreshCw,
  Bot,
  Globe,
  Activity,
} from "lucide-react";

import ArticleLists from "@/components/ArticleLists";
import AuthorsList from "@/components/AuthorsLists";
import CollectionsLists from "@/components/CollectionsLists";
import AnalyticsDashboard from "@/components/AnalyticsDashboard";

const navigation = [
  { name: "Overview", icon: "◫" },
  { name: "All Articles", icon: "▤" },
  { name: "Authors", icon: "♙" },
  { name: "Collections", icon: "▣" },
  { name: "Statistics", icon: "▥" },
];

interface OverviewDocument {
  id: string;
  title: string;
  updatedAt?: string;
  publishedAt?: string;
}

interface OverviewData {
  totalArticles: number;
  totalAuthors: number;
  totalCollections: number;
  updatedToday: number;
  recentArticles: OverviewDocument[];
}

const initialOverview: OverviewData = {
  totalArticles: 0,
  totalAuthors: 0,
  totalCollections: 0,
  updatedToday: 0,
  recentArticles: [],
};

export default function Home() {
  const [active, setActive] = useState("Overview");
  const [overview, setOverview] = useState(initialOverview);
  const [loading, setLoading] = useState(true);
  const [outlineConnected, setOutlineConnected] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function fetchOverview() {
      try {
        setLoading(true);
        setError("");

        const [authorsResponse, collectionsResponse] =
          await Promise.all([
            fetch("/api/outline/authors", {
              cache: "no-store",
            }),
            fetch("/api/outline/collections", {
              cache: "no-store",
            }),
          ]);

        const authorsData = await authorsResponse.json();
        const collectionsData = await collectionsResponse.json();

        if (
          !authorsResponse.ok ||
          !authorsData.success ||
          !collectionsResponse.ok ||
          !collectionsData.success
        ) {
          throw new Error("Gagal mengambil statistik Outline.");
        }

        // Ambil seluruh dokumen untuk menghitung update hari ini.
        const allDocuments: OverviewDocument[] = [];
        const limit = 50;

        for (let offset = 0; ; offset += limit) {
          const response = await fetch(
            `/api/outline/documents?limit=${limit}&offset=${offset}`,
            { cache: "no-store" }
          );

          const data = await response.json();

          if (!response.ok || !data.success) {
            throw new Error(
              data.message || "Gagal mengambil artikel Outline."
            );
          }

          const batch: OverviewDocument[] = data.documents || [];
          allDocuments.push(...batch);

          if (batch.length < limit) break;
        }

        if (cancelled) return;

        // Hitung artikel yang diperbarui hari ini.
        const today = new Date();

        const updatedToday = allDocuments.filter((article) => {
          if (!article.updatedAt) return false;

          const updated = new Date(article.updatedAt);

          return (
            updated.getDate() === today.getDate() &&
            updated.getMonth() === today.getMonth() &&
            updated.getFullYear() === today.getFullYear()
          );
        }).length;

        // Artikel terbaru berdasarkan updatedAt.
        const recentArticles = [...allDocuments]
          .sort(
            (a, b) =>
              new Date(b.updatedAt || b.publishedAt || 0).getTime() -
              new Date(a.updatedAt || a.publishedAt || 0).getTime()
          )
          .slice(0, 5);

        setOverview({
          totalArticles:
            Number(authorsData.totalDocuments) || allDocuments.length,
          totalAuthors: Number(authorsData.totalAuthors) || 0,
          totalCollections: Number(collectionsData.totalCollections) || 0,
          updatedToday,
          recentArticles,
        });

        setOutlineConnected(true);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Terjadi kesalahan saat mengambil data."
          );
          setOutlineConnected(false);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchOverview();

    return () => {
      cancelled = true;
    };
  }, []);

  const formatDate = (date?: string) => {
    if (!date) return "-";

    return new Date(date).toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const statistics = [
    {
      label: "Total Articles",
      value: overview.totalArticles,
      icon: FileText,
      color: "text-indigo-400",
    },
    {
      label: "Contributors",
      value: overview.totalAuthors,
      icon: Users,
      color: "text-violet-400",
    },
    {
      label: "Collections",
      value: overview.totalCollections,
      icon: FolderOpen,
      color: "text-blue-400",
    },
    {
      label: "Updated Today",
      value: overview.updatedToday,
      icon: Clock,
      color: "text-emerald-400",
    },
  ];

  return (
    <div className="min-h-screen bg-[#0b0d12] text-white flex">

      {/* SIDEBAR */}
      <aside className="w-64 border-r border-white/10 bg-[#0e1017] p-5 hidden md:flex flex-col shrink-0">

        <div className="flex items-center gap-3 mb-12">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-xl">
            ◈
          </div>

          <div>
            <h1 className="font-bold text-lg tracking-tight">
              Outline Hub
            </h1>
            <p className="text-xs text-gray-500">
              Knowledge Management
            </p>
          </div>
        </div>

        <p className="text-xs font-semibold text-gray-500 uppercase tracking-widest mb-4">
          Workspace
        </p>

        <nav className="space-y-1">
          {navigation.map((item) => (
            <button
              key={item.name}
              onClick={() => setActive(item.name)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm transition ${
                active === item.name
                  ? "bg-indigo-600/15 text-indigo-400 border border-indigo-500/20"
                  : "text-gray-400 hover:bg-white/5 hover:text-white"
              }`}
            >
              <span className="text-lg">{item.icon}</span>
              {item.name}
            </button>
          ))}
        </nav>

        {/* CONNECTION STATUS */}
        <div className="mt-auto border border-white/10 bg-white/[0.03] rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <span
              className={`w-2 h-2 rounded-full ${
                outlineConnected ? "bg-green-500" : "bg-yellow-500"
              }`}
            />
            <span className="text-xs text-gray-400">
              Outline Connection
            </span>
          </div>

          <p className="text-sm font-medium">
            {loading
              ? "Checking..."
              : outlineConnected
                ? "Connected"
                : "Disconnected"}
          </p>

          <p className="text-xs text-gray-500 mt-1">
            Outline API status
          </p>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="flex-1 min-w-0">

        {/* HEADER */}
        <header className="h-20 border-b border-white/10 px-6 md:px-10 flex items-center justify-between">
          <div>
            <p className="text-xs text-gray-500">
              Workspace / {active}
            </p>

            <h2 className="font-semibold text-lg mt-1">
              {active}
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setActive("All Articles")}
              className="hidden sm:flex items-center gap-2 border border-white/10 rounded-lg px-3 py-2 text-xs text-gray-400 hover:bg-white/5"
            >
              <Search size={14} />
              Search articles...
              <span className="text-gray-600">⌘ K</span>
            </button>

            <div className="w-9 h-9 rounded-full bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-300 font-semibold">
              O
            </div>
          </div>
        </header>

        {/* OVERVIEW */}
        {active === "Overview" && (
          <div className="p-6 md:p-10 max-w-7xl mx-auto">

            <div className="mb-9">
              <p className="text-indigo-400 text-sm font-medium mb-2">
                KNOWLEDGE CENTER
              </p>

              <h1 className="text-3xl font-bold tracking-tight">
                Welcome to Outline Hub
              </h1>

              <p className="text-gray-400 mt-2 text-sm">
                Manage, explore, and discover your team's knowledge base.
              </p>
            </div>

            {/* STATISTICS */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-8">
              {statistics.map((stat) => {
                const Icon = stat.icon;

                return (
                  <div
                    key={stat.label}
                    className="bg-[#12151e] border border-white/[0.07] rounded-2xl p-5 hover:border-indigo-500/30 transition"
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-sm text-gray-400">
                        {stat.label}
                      </p>

                      <Icon className={stat.color} size={20} />
                    </div>

                    <h3 className="text-3xl font-bold mt-5">
                      {loading
                        ? "—"
                        : stat.value.toLocaleString("id-ID")}
                    </h3>

                    <p className="text-xs text-gray-600 mt-2">
                      {loading
                        ? "Loading Outline data..."
                        : "Live Outline data"}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* ERROR */}
            {error && (
              <div className="mb-6 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">
                {error}
              </div>
            )}

            {/* CONTENT GRID */}
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">

              {/* RECENT ARTICLES */}
              <section className="xl:col-span-2 bg-[#12151e] border border-white/[0.07] rounded-2xl p-6">

                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h3 className="font-semibold text-lg">
                      Recent Articles
                    </h3>

                    <p className="text-xs text-gray-500 mt-1">
                      Recently updated knowledge base articles
                    </p>
                  </div>

                  <button
                    onClick={() => setActive("All Articles")}
                    className="text-xs text-indigo-400 hover:text-indigo-300"
                  >
                    View all →
                  </button>
                </div>

                {loading ? (
                  <div className="py-16 text-center text-sm text-gray-500">
                    <RefreshCw
                      className="mx-auto mb-3 animate-spin"
                      size={22}
                    />
                    Loading articles...
                  </div>
                ) : overview.recentArticles.length > 0 ? (
                  <div className="divide-y divide-white/[0.07]">
                    {overview.recentArticles.map((article) => (
                      <div
                        key={article.id}
                        className="flex items-center justify-between gap-4 py-4"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 shrink-0 rounded-lg bg-indigo-500/10 flex items-center justify-center">
                            <FileText
                              size={17}
                              className="text-indigo-400"
                            />
                          </div>

                          <div className="min-w-0">
                            <p className="text-sm font-medium text-gray-200 truncate">
                              {article.title}
                            </p>
                            <p className="text-xs text-gray-500 mt-1">
                              Updated{" "}
                              {formatDate(
                                article.updatedAt || article.publishedAt
                              )}
                            </p>
                          </div>
                        </div>

                        <button
                          onClick={() => setActive("All Articles")}
                          className="shrink-0 text-xs text-indigo-400 hover:text-indigo-300"
                        >
                          View
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-16 text-center text-sm text-gray-500">
                    No articles available.
                  </div>
                )}

              </section>

              {/* SYSTEM STATUS */}
              <section className="bg-[#12151e] border border-white/[0.07] rounded-2xl p-6">

                <h3 className="font-semibold text-lg">
                  System Status
                </h3>

                <p className="text-xs text-gray-500 mt-1 mb-6">
                  Integration overview
                </p>

                <div className="space-y-5">

                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-lg bg-indigo-500/10 flex items-center justify-center">
                        <Globe size={17} className="text-indigo-400" />
                      </div>

                      <div>
                        <p className="text-sm font-medium">Outline API</p>
                        <p className="text-xs text-gray-500">
                          Knowledge source
                        </p>
                      </div>
                    </div>

                    <span
                      className={`text-xs ${
                        loading
                          ? "text-yellow-500"
                          : outlineConnected
                            ? "text-green-400"
                            : "text-red-400"
                      }`}
                    >
                      {loading
                        ? "Checking"
                        : outlineConnected
                          ? "Connected"
                          : "Disconnected"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-lg bg-indigo-500/10 flex items-center justify-center">
                        <Bot size={17} className="text-indigo-400" />
                      </div>

                      <div>
                        <p className="text-sm font-medium">Discord Bot</p>
                        <p className="text-xs text-gray-500">
                          Bot integration
                        </p>
                      </div>
                    </div>

                    <span className="text-xs text-gray-500">
                      Not configured
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-lg bg-indigo-500/10 flex items-center justify-center">
                        <Activity size={17} className="text-indigo-400" />
                      </div>

                      <div>
                        <p className="text-sm font-medium">Web Dashboard</p>
                        <p className="text-xs text-gray-500">
                          Frontend
                        </p>
                      </div>
                    </div>

                    <span className="text-xs text-green-400">
                      Running
                    </span>
                  </div>

                </div>

                <div className="mt-8 p-4 bg-indigo-500/[0.07] border border-indigo-500/20 rounded-xl">
                  <p className="text-sm font-medium text-indigo-300">
                    Integration status
                  </p>

                  <p className="text-xs text-gray-400 mt-2 leading-relaxed">
                    Outline is your knowledge source. Discord Bot integration
                    will be connected in the next development stage.
                  </p>
                </div>

              </section>
            </div>

            <footer className="mt-12 pt-6 border-t border-white/[0.07] text-center text-xs text-gray-600">
              Outline Knowledge Hub · Built with Next.js
            </footer>
          </div>
        )}

        {/* ALL ARTICLES */}
        {active === "All Articles" && (
          <div className="p-6 md:p-10 max-w-7xl mx-auto">
            <ArticleLists />
          </div>
        )}

        {/* AUTHORS */}
        {active === "Authors" && (
          <div className="p-6 md:p-10 max-w-7xl mx-auto">
            <AuthorsList />
          </div>
        )}

        {/* COLLECTIONS */}
        {active === "Collections" && (
          <div className="p-6 md:p-10 max-w-7xl mx-auto">
            <CollectionsLists />
          </div>
        )}

        {/* STATISTICS */}
        {active === "Statistics" && (
          <div className="p-6 md:p-10 max-w-7xl mx-auto">
            <AnalyticsDashboard />
          </div>
        )}

      </main>
    </div>
  );
}
