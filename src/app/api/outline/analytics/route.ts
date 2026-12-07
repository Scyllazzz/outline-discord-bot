
import { NextResponse } from "next/server";
import {
  listOutlineDocuments,
  listOutlineViews,
  type OutlineDocument,
  type OutlineView,
} from "@/lib/outline";

export const maxDuration = 300;

const PAGE_SIZE = 50;
const CACHE_DURATION = 10 * 60 * 1000;

// Jeda antar-request untuk mengurangi risiko rate limit.
const REQUEST_DELAY = 1200;

interface ArticleAnalytics {
  id: string;
  title: string;
  collectionId: string | null;
  outlineUrl: string | null;
  totalViews: number;
  totalReaders: number;
  views: OutlineView[];
}

interface ReaderAnalytics {
  id: string;
  name: string;
  avatarUrl: string | null;
  totalViews: number;
  articlesRead: number;
}

interface AnalyticsResult {
  success: boolean;
  cachedAt: string;
  summary: {
    totalArticles: number;
    totalViews: number;
    uniqueReaders: number;
  };
  popularArticles: ArticleAnalytics[];
  topReaders: ReaderAnalytics[];
}

interface CacheStore {
  data: AnalyticsResult | null;
  expiresAt: number;
  pending: Promise<AnalyticsResult> | null;
}

const globalCache = globalThis as typeof globalThis & {
  outlineAnalyticsCache?: CacheStore;
};

const cache: CacheStore =
  globalCache.outlineAnalyticsCache ?? {
    data: null,
    expiresAt: 0,
    pending: null,
  };

globalCache.outlineAnalyticsCache = cache;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchAllDocuments(): Promise<OutlineDocument[]> {
  const documents: OutlineDocument[] = [];
  let offset = 0;

  while (true) {
    const batch = await listOutlineDocuments(PAGE_SIZE, offset);

    documents.push(...batch);

    if (batch.length < PAGE_SIZE) {
      break;
    }

    offset += PAGE_SIZE;
    await sleep(300);
  }

  return documents;
}

async function buildAnalytics(): Promise<AnalyticsResult> {
  const documents = await fetchAllDocuments();

  const articleResults: ArticleAnalytics[] = [];

  // Ambil views satu per satu agar tidak membanjiri Outline API.
  for (let index = 0; index < documents.length; index++) {
    const document = documents[index];

    const views = await listOutlineViews(document.id);

    const totalViews = views.reduce(
      (sum, view) => sum + (Number(view.count) || 0),
      0
    );

    articleResults.push({
      id: document.id,
      title: document.title,
      collectionId: document.collectionId ?? null,
      outlineUrl: document.url ?? null,
      totalViews,
      totalReaders: views.length,
      views,
    });

    // Beri jeda antar-request, kecuali setelah request terakhir.
    if (index < documents.length - 1) {
      await sleep(REQUEST_DELAY);
    }
  }

  // Ranking artikel
  const popularArticles = [...articleResults].sort(
    (a, b) => b.totalViews - a.totalViews
  );

  // Agregasi pembaca dari seluruh artikel
  const readersMap = new Map<string, ReaderAnalytics>();

  for (const article of articleResults) {
    for (const view of article.views) {
      if (!view.userId) continue;

      const existing = readersMap.get(view.userId);

      if (existing) {
        existing.totalViews += Number(view.count) || 0;
        existing.articlesRead += 1;
      } else {
        readersMap.set(view.userId, {
          id: view.userId,
          name: view.user?.name || "Unknown User",
          avatarUrl: view.user?.avatarUrl || null,
          totalViews: Number(view.count) || 0,
          articlesRead: 1,
        });
      }
    }
  }

  const topReaders = [...readersMap.values()].sort(
    (a, b) => b.totalViews - a.totalViews
  );

  const totalViews = articleResults.reduce(
    (sum, article) => sum + article.totalViews,
    0
  );

  return {
    success: true,
    cachedAt: new Date().toISOString(),
    summary: {
      totalArticles: documents.length,
      totalViews,
      uniqueReaders: readersMap.size,
    },
    popularArticles,
    topReaders,
  };
}

export async function GET() {
  try {
    // Gunakan cache jika masih berlaku.
    if (cache.data && Date.now() < cache.expiresAt) {
      return NextResponse.json({
        ...cache.data,
        cached: true,
      });
    }

    // Jika proses agregasi sedang berjalan, gunakan proses yang sama.
    if (!cache.pending) {
      cache.pending = buildAnalytics();
    }

    const result = await cache.pending;

    // Simpan hasil hanya setelah seluruh proses berhasil.
    cache.data = result;
    cache.expiresAt = Date.now() + CACHE_DURATION;

    return NextResponse.json({
      ...result,
      cached: false,
    });
  } catch (error) {
    console.error("Outline Analytics Error:", error);

    const status =
      typeof error === "object" &&
      error !== null &&
      "status" in error &&
      typeof error.status === "number"
        ? error.status
        : 500;

    const retryAfterSeconds =
      typeof error === "object" &&
      error !== null &&
      "retryAfterSeconds" in error &&
      typeof error.retryAfterSeconds === "number"
        ? error.retryAfterSeconds
        : undefined;

    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Failed to load analytics",
        retryAfterSeconds,
      },
      {
        status,
        headers: retryAfterSeconds !== undefined
          ? {
              "Retry-After": String(retryAfterSeconds),
            }
          : undefined,
      }
    );
  } finally {
    cache.pending = null;
  }
}
