
"use client";

import { useEffect, useMemo, useState } from "react";

interface Author {
  id: string;
  name: string;
  avatarUrl?: string | null;
  color?: string | null;
  role?: string;
  isSuspended?: boolean;
  deletedAt?: string | null;
  lastActiveAt?: string | null;
  articleCount?: number;
}

interface AuthorsApiResponse {
  success: boolean;
  totalAuthors: number;
  totalDocuments: number;
  authors: Author[];
  message?: string;
}

export default function AuthorsList() {
  const [authors, setAuthors] = useState<Author[]>([]);
  const [totalDocuments, setTotalDocuments] = useState(0);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [failedAvatars, setFailedAvatars] = useState<Set<string>>(
    new Set()
  );

  useEffect(() => {
    async function fetchAuthors() {
      try {
        setLoading(true);
        setError("");

        const response = await fetch("/api/outline/authors", {
          cache: "no-store",
        });

        const result: AuthorsApiResponse = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(
            result.message || "Failed to load author statistics"
          );
        }

        setAuthors(
          Array.isArray(result.authors) ? result.authors : []
        );

        setTotalDocuments(
          Number.isFinite(result.totalDocuments)
            ? result.totalDocuments
            : 0
        );
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Failed to load authors"
        );
      } finally {
        setLoading(false);
      }
    }

    fetchAuthors();
  }, []);

  // Urutkan author berdasarkan jumlah artikel terbanyak.
  const rankedAuthors = useMemo(() => {
    return [...authors].sort(
      (a, b) =>
        (b.articleCount ?? 0) - (a.articleCount ?? 0)
    );
  }, [authors]);

  // Filter pencarian author.
  const filteredAuthors = useMemo(() => {
    return rankedAuthors.filter((author) =>
      author.name.toLowerCase().includes(search.toLowerCase())
    );
  }, [rankedAuthors, search]);

  // Top contributor.
  const topContributor = rankedAuthors[0];

  // Total artikel dari API.
  const totalArticles = totalDocuments;

  // Format inisial nama.
  const getInitials = (name: string) =>
    name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase();

  // Avatar proxy untuk gambar profil Outline.
  const getAvatarSrc = (avatarUrl?: string | null) => {
    if (!avatarUrl) return null;

    try {
      const parsedUrl = new URL(
        avatarUrl,
        "https://outline-placeholder.local"
      );

      const id = parsedUrl.searchParams.get("id");

      if (!id) return null;

      return `/api/outline/avatar?id=${encodeURIComponent(id)}`;
    } catch {
      return null;
    }
  };

  // Format angka.
  const formatNumber = (value: number) =>
    new Intl.NumberFormat("id-ID").format(value);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-semibold text-white">
          Authors
        </h1>
        <p className="mt-1 text-sm text-gray-400">
          Outline knowledge base contributors
        </p>
      </div>

      {/* Statistics */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
          <p className="text-sm text-gray-400">Total Authors</p>
          <p className="mt-2 text-2xl font-semibold text-white">
            {loading ? "—" : formatNumber(authors.length)}
          </p>
        </div>

        <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
          <p className="text-sm text-gray-400">Total Articles</p>
          <p className="mt-2 text-2xl font-semibold text-white">
            {loading ? "—" : formatNumber(totalArticles)}
          </p>
        </div>

        <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
          <p className="text-sm text-gray-400">Top Contributor</p>

          <p className="mt-2 truncate text-lg font-semibold text-white">
            {loading
              ? "Loading..."
              : topContributor?.articleCount
                ? topContributor.name
                : "No data"}
          </p>

          {!loading && topContributor?.articleCount ? (
            <p className="mt-1 text-xs text-gray-400">
              {formatNumber(topContributor.articleCount)} articles
            </p>
          ) : null}
        </div>
      </div>

      {/* Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-gray-400">
          {loading
            ? "Loading authors..."
            : `${filteredAuthors.length} of ${authors.length} users`}
        </p>

        <input
          type="text"
          placeholder="Search author..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-sm text-white outline-none placeholder:text-gray-500 focus:border-blue-500 sm:max-w-xs"
        />
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-lg border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">
          {error}
        </div>
      )}

      {/* Content */}
      {loading ? (
        <div className="py-12 text-center text-sm text-gray-400">
          Loading Outline users...
        </div>
      ) : filteredAuthors.length === 0 ? (
        <div className="rounded-xl border border-white/10 py-12 text-center text-sm text-gray-400">
          No authors found.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filteredAuthors.map((author) => {
            const inactive =
              Boolean(author.isSuspended) ||
              Boolean(author.deletedAt);

            const articleCount = author.articleCount ?? 0;
            const avatarSrc = getAvatarSrc(author.avatarUrl);

            const showAvatar =
              Boolean(avatarSrc) &&
              !failedAvatars.has(author.id);

            const rank =
              rankedAuthors.findIndex(
                (item) => item.id === author.id
              ) + 1;

            return (
              <div
                key={author.id}
                className="flex items-center gap-4 rounded-xl border border-white/10 bg-white/[0.02] p-5 transition hover:border-white/20 hover:bg-white/[0.04]"
              >
                {/* Avatar */}
                {showAvatar ? (
                  <img
                    src={avatarSrc!}
                    alt={author.name}
                    className="h-12 w-12 shrink-0 rounded-full object-cover"
                    onError={() => {
                      setFailedAvatars((previous) => {
                        const next = new Set(previous);
                        next.add(author.id);
                        return next;
                      });
                    }}
                  />
                ) : (
                  <div
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-white"
                    style={{
                      backgroundColor: author.color || "#374151",
                    }}
                  >
                    {getInitials(author.name)}
                  </div>
                )}

                {/* Author information */}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate font-medium text-white">
                      {author.name}
                    </p>

                    {articleCount > 0 && (
                      <span className="shrink-0 text-xs text-gray-500">
                        #{rank}
                      </span>
                    )}
                  </div>

                  <p className="mt-1 text-xs capitalize text-gray-400">
                    {author.role || "Member"}
                  </p>

                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex rounded-full px-2 py-1 text-xs ${
                        inactive
                          ? "bg-red-500/10 text-red-400"
                          : "bg-green-500/10 text-green-400"
                      }`}
                    >
                      {inactive ? "Inactive" : "Active"}
                    </span>

                    <span className="text-xs text-gray-400">
                      {formatNumber(articleCount)}{" "}
                      {articleCount === 1 ? "article" : "articles"}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
