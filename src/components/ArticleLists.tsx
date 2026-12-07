
"use client";

import { useEffect, useState } from "react";

interface Article {
  id: string;
  title: string;
  author?: string;
  createdBy?: {
    name?: string;
  };
  updatedAt?: string;
  publishedAt?: string;
  outlineUrl?: string | null;
  ranking?: number;
}

export default function ArticleLists() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [pageSize, setPageSize] = useState(10);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Debounce pencarian agar tidak request setiap ketikan
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 500);

    return () => clearTimeout(timer);
  }, [search]);

  const isSearching = debouncedSearch.length >= 2;

  // Reset halaman ketika kata pencarian berubah
  useEffect(() => {
    setOffset(0);
  }, [debouncedSearch]);

  // Ambil data artikel atau hasil global search
  useEffect(() => {
    let active = true;

    async function fetchArticles() {
      setLoading(true);
      setError("");

      try {
        const endpoint = isSearching
          ? `/api/outline/search?q=${encodeURIComponent(
              debouncedSearch
            )}&limit=${pageSize}&offset=${offset}`
          : `/api/outline/documents?limit=${pageSize}&offset=${offset}`;

        const response = await fetch(endpoint, {
          cache: "no-store",
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(
            result.message || "Failed to load articles"
          );
        }

        if (active) {
          setArticles(
            isSearching ? result.documents : result.documents
          );
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unknown error"
          );
          setArticles([]);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    fetchArticles();

    return () => {
      active = false;
    };
  }, [isSearching, debouncedSearch, pageSize, offset]);

  const hasNext = articles.length === pageSize;
  const currentPage = Math.floor(offset / pageSize) + 1;

  const formatDate = (date?: string) => {
    if (!date) return "-";

    return new Date(date).toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setOffset(0);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-white">
          All Articles
        </h1>

        <p className="mt-1 text-sm text-gray-400">
          Articles retrieved directly from Outline
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="text-sm text-gray-400">
          {loading
            ? "Loading articles..."
            : isSearching
              ? `Search results for "${debouncedSearch}" — ${articles.length} results on this page`
              : `Showing ${offset + 1}–${offset + articles.length} articles`}
        </div>

        <input
          type="text"
          placeholder="Search all Outline articles..."
          value={search}
          onChange={(e) => handleSearchChange(e.target.value)}
          className="w-full rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-sm text-white outline-none placeholder:text-gray-500 focus:border-blue-500 sm:max-w-xs"
        />
      </div>

      {search.length === 1 && (
        <p className="text-xs text-gray-500">
          Enter at least 2 characters to search all articles.
        </p>
      )}

      {error && (
        <div className="rounded-lg border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-white/10">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-white/5 text-gray-400">
              <tr>
                <th className="px-5 py-4">Article</th>
                <th className="px-5 py-4">Author</th>
                <th className="px-5 py-4">Last Updated</th>
                <th className="px-5 py-4">Action</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-white/10">
              {loading ? (
                <tr>
                  <td
                    colSpan={4}
                    className="px-5 py-10 text-center text-gray-400"
                  >
                    Searching Outline...
                  </td>
                </tr>
              ) : articles.length > 0 ? (
                articles.map((article) => (
                  <tr
                    key={article.id}
                    className="hover:bg-white/[0.03]"
                  >
                    <td className="px-5 py-4 font-medium text-white">
                      {article.title}
                    </td>

                    <td className="px-5 py-4 text-gray-300">
                      {article.author ||
                        article.createdBy?.name ||
                        "Unknown"}
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-gray-400">
                      {formatDate(
                        article.updatedAt || article.publishedAt
                      )}
                    </td>

                    <td className="px-5 py-4">
                      {article.outlineUrl ? (
                        <a
                          href={article.outlineUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-400 hover:text-blue-300"
                        >
                          Open Article ↗
                        </a>
                      ) : (
                        <span className="text-gray-500">
                          Unavailable
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={4}
                    className="px-5 py-10 text-center text-gray-500"
                  >
                    {isSearching
                      ? "No matching articles found."
                      : "No articles available."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="text-sm text-gray-400">
            Rows per page
          </span>

          <select
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setOffset(0);
            }}
            className="rounded-lg border border-white/10 bg-[#18181b] px-3 py-2 text-sm text-white outline-none"
          >
            <option value={10}>10</option>
            <option value={20}>20</option>
            <option value={50}>50</option>
          </select>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-sm text-gray-400">
            Page {currentPage}
          </span>

          <button
            onClick={() =>
              setOffset(Math.max(0, offset - pageSize))
            }
            disabled={offset === 0 || loading}
            className="rounded-lg border border-white/10 px-4 py-2 text-sm text-white transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-30"
          >
            Previous
          </button>

          <button
            onClick={() => setOffset(offset + pageSize)}
            disabled={!hasNext || loading}
            className="rounded-lg border border-white/10 px-4 py-2 text-sm text-white transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-30"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
