
"use client";

import { useEffect, useMemo, useState, type ElementType } from "react";
import {
  Folder,
  FolderOpen,
  Server,
  Code,
  Shield,
  Gamepad2,
  Globe,
  Mail,
  Newspaper,
  Coins,
  Flame,
  Info,
  CheckCircle2,
  Search,
  RefreshCw,
  FileText,
} from "lucide-react";

interface Collection {
  id: string;
  name: string;
  description?: string | null;
  icon?: string | null;
  color?: string | null;
  url?: string | null;
  documentCount: number;
}

interface CollectionsResponse {
  success: boolean;
  totalCollections: number;
  totalDocuments: number;
  collections: Collection[];
}

const iconMap: Record<string, ElementType> = {
  collection: Folder,
  server: Server,
  code: Code,
  browser: Globe,
  shield: Shield,
  gamepad: Gamepad2,
  internet: Globe,
  email: Mail,
  newspaper: Newspaper,
  coins: Coins,
  flame: Flame,
  info: Info,
  done: CheckCircle2,
  codepen: Code,
};

export default function CollectionsLists() {
  const [collections, setCollections] = useState<Collection[]>([]);
  const [totalDocuments, setTotalDocuments] = useState(0);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchCollections = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch("/api/outline/collections", {
        cache: "no-store",
      });

      const data: CollectionsResponse = await response.json();

      if (!response.ok || !data.success) {
        throw new Error("Gagal mengambil data Collections");
      }

      setCollections(data.collections);
      setTotalDocuments(data.totalDocuments);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Terjadi kesalahan"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchCollections();
  }, []);

  const filteredCollections = useMemo(() => {
    return collections
      .filter((collection) =>
        collection.name.toLowerCase().includes(search.toLowerCase())
      )
      .sort((a, b) => b.documentCount - a.documentCount);
  }, [collections, search]);

  const totalArticlesInCollections = collections.reduce(
    (total, collection) => total + collection.documentCount,
    0
  );

  return (
    <div className="space-y-6">

      {/* PAGE HEADER */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Collections
          </h1>
          <p className="mt-1 text-sm text-gray-400">
            Jelajahi kategori dan kumpulan artikel Wordbook.
          </p>
        </div>

        <button
          onClick={fetchCollections}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#12151e] px-4 py-2.5 text-sm font-medium text-gray-300 transition hover:border-indigo-500/30 hover:bg-white/[0.05] hover:text-white disabled:opacity-50"
        >
          <RefreshCw
            size={16}
            className={loading ? "animate-spin" : ""}
          />
          Refresh
        </button>
      </div>

      {/* STATISTICS */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">

        <div className="rounded-2xl border border-white/[0.07] bg-[#12151e] p-5 transition hover:border-indigo-500/30">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-400">
              Total Collections
            </p>
            <FolderOpen className="text-indigo-400" size={20} />
          </div>
          <p className="mt-3 text-3xl font-bold text-white">
            {collections.length}
          </p>
          <p className="mt-2 text-xs text-gray-600">
            Knowledge categories
          </p>
        </div>

        <div className="rounded-2xl border border-white/[0.07] bg-[#12151e] p-5 transition hover:border-indigo-500/30">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-400">
              Total Articles
            </p>
            <FileText className="text-emerald-400" size={20} />
          </div>
          <p className="mt-3 text-3xl font-bold text-white">
            {totalDocuments}
          </p>
          <p className="mt-2 text-xs text-gray-600">
            Articles in workspace
          </p>
        </div>

        <div className="rounded-2xl border border-white/[0.07] bg-[#12151e] p-5 transition hover:border-indigo-500/30">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-400">
              Articles in Collections
            </p>
            <Folder className="text-violet-400" size={20} />
          </div>
          <p className="mt-3 text-3xl font-bold text-white">
            {totalArticlesInCollections}
          </p>
          <p className="mt-2 text-xs text-gray-600">
            Organized articles
          </p>
        </div>

      </div>

      {/* SEARCH */}
      <div className="relative">
        <Search
          size={18}
          className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500"
        />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari nama collection..."
          className="w-full rounded-xl border border-white/10 bg-[#12151e] py-3.5 pl-11 pr-4 text-sm text-white placeholder:text-gray-500 outline-none transition focus:border-indigo-500/50 focus:ring-2 focus:ring-indigo-500/10"
        />
      </div>

      {/* LOADING */}
      {loading && (
        <div className="rounded-2xl border border-white/[0.07] bg-[#12151e] p-12 text-center text-sm text-gray-400">
          <RefreshCw className="mx-auto mb-3 animate-spin text-indigo-400" size={24} />
          Memuat collections...
        </div>
      )}

      {/* ERROR */}
      {!loading && error && (
        <div className="rounded-2xl border border-red-500/20 bg-red-500/[0.05] p-5 text-sm text-red-400">
          {error}
          <button
            onClick={fetchCollections}
            className="ml-2 font-semibold underline"
          >
            Coba lagi
          </button>
        </div>
      )}

      {/* COLLECTION LIST */}
      {!loading && !error && (
        <>
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-white">
              All Collections
            </h2>
            <span className="text-sm text-gray-500">
              {filteredCollections.length} collections
            </span>
          </div>

          {filteredCollections.length === 0 ? (
            <div className="rounded-2xl border border-white/[0.07] bg-[#12151e] p-10 text-center text-sm text-gray-400">
              Collection tidak ditemukan.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">

              {filteredCollections.map((collection) => {
                const Icon =
                  iconMap[collection.icon || ""] || Folder;

                const color = collection.color || "#818cf8";

                const description = collection.description?.trim();

                return (
                  <a
                    key={collection.id}
                    href={
                      collection.url
                        ? `https://book.sobatjagoan.com${collection.url}`
                        : undefined
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group rounded-2xl border border-white/[0.07] bg-[#12151e] p-5 transition duration-200 hover:-translate-y-1 hover:border-indigo-500/30 hover:bg-[#161a26] hover:shadow-lg hover:shadow-black/20"
                  >

                    {/* CARD TOP */}
                    <div className="flex items-start justify-between">

                      <div
                        className="flex h-12 w-12 items-center justify-center rounded-xl"
                        style={{
                          backgroundColor: `${color}18`,
                          color,
                        }}
                      >
                        <Icon size={23} />
                      </div>

                      <span className="rounded-full border border-white/[0.06] bg-white/[0.04] px-3 py-1 text-xs font-medium text-gray-400">
                        {collection.documentCount} articles
                      </span>

                    </div>

                    {/* CARD CONTENT */}
                    <h3 className="mt-5 truncate text-base font-semibold text-white transition group-hover:text-indigo-400">
                      {collection.name}
                    </h3>

                    <p className="mt-1 line-clamp-2 min-h-10 text-sm text-gray-500">
                      {description && description !== "\\"
                        ? description
                        : "Belum ada deskripsi collection."}
                    </p>

                    {/* CARD FOOTER */}
                    <div className="mt-5 flex items-center justify-between border-t border-white/[0.07] pt-4">
                      <span className="text-xs text-gray-600">
                        Outline Collection
                      </span>

                      <span className="text-sm font-medium text-indigo-400 transition group-hover:text-indigo-300">
                        Open ↗
                      </span>
                    </div>

                  </a>
                );
              })}

            </div>
          )}
        </>
      )}

    </div>
  );
}
