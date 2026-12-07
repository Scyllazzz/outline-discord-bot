
const OUTLINE_URL = process.env.OUTLINE_URL?.replace(/\/+$/, "");
const OUTLINE_API_KEY = process.env.OUTLINE_API_KEY;

if (!OUTLINE_URL || !OUTLINE_API_KEY) {
  throw new Error("Outline environment variables are missing");
}

// ======================================================
// TYPES
// ======================================================

interface OutlineResponse<T> {
  ok?: boolean;
  data?: T;
  error?: string;
}

export class OutlineApiError extends Error {
  status: number;
  endpoint: string;
  retryAfterSeconds?: number;

  constructor(
    message: string,
    endpoint: string,
    status: number,
    retryAfterSeconds?: number
  ) {
    super(message);
    this.name = "OutlineApiError";
    this.endpoint = endpoint;
    this.status = status;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export interface OutlineDocument {
  id: string;
  title: string;
  url?: string;
  urlId?: string;
  text?: string;
  updatedAt?: string;
  createdAt?: string;
  publishedAt?: string;
  collectionId?: string;

  createdBy?: {
    id: string;
    name: string;
  };

  updatedBy?: {
    id: string;
    name: string;
  };
}

export interface OutlineUser {
  id: string;
  name: string;
  avatarUrl?: string | null;
  color?: string | null;
  role?: string;
  isSuspended?: boolean;
  deletedAt?: string | null;
  lastActiveAt?: string | null;
}

export interface OutlineView {
  id: string;
  documentId: string;
  firstViewedAt: string;
  lastViewedAt: string;
  count: number;
  userId: string;
  user?: OutlineUser;
}

export interface OutlineDocumentInsight {
  date: string;
  views?: number;
  [key: string]: unknown;
}

export interface OutlineCollection {
  id: string;
  name: string;
  description?: string | null;
  color?: string | null;
  icon?: string | null;
  url?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

// ======================================================
// REQUEST CONCURRENCY LIMITER
// Maksimal 2 request Outline secara bersamaan.
// Tidak melakukan retry otomatis.
// ======================================================

const MAX_CONCURRENT_REQUESTS = 2;

let activeRequests = 0;
const requestQueue: Array<() => void> = [];

async function acquireRequestSlot(): Promise<void> {
  if (activeRequests < MAX_CONCURRENT_REQUESTS) {
    activeRequests++;
    return;
  }

  await new Promise<void>((resolve) => {
    requestQueue.push(resolve);
  });
}

function releaseRequestSlot(): void {
  const next = requestQueue.shift();

  if (next) {
    // Slot langsung diberikan kepada request berikutnya.
    next();
  } else {
    activeRequests = Math.max(0, activeRequests - 1);
  }
}

// ======================================================
// RETRY-AFTER PARSER
// ======================================================

function getRetryAfterSeconds(
  response: Response
): number | undefined {
  const retryAfter = response.headers.get("retry-after");

  if (!retryAfter) {
    return undefined;
  }

  // Format berupa detik, misalnya: 30
  const seconds = Number(retryAfter);

  if (Number.isFinite(seconds) && seconds >= 0) {
    return seconds;
  }

  // Format berupa HTTP date.
  const retryDate = Date.parse(retryAfter);

  if (!Number.isNaN(retryDate)) {
    return Math.max(
      0,
      Math.ceil((retryDate - Date.now()) / 1000)
    );
  }

  return undefined;
}

// ======================================================
// MAIN OUTLINE REQUEST
// ======================================================

export async function outlineRequest<T>(
  endpoint: string,
  payload: Record<string, unknown> = {}
): Promise<T> {
  await acquireRequestSlot();

  try {
    let response: Response;

    try {
      response = await fetch(
        `${OUTLINE_URL}/api/${endpoint}`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${OUTLINE_API_KEY}`,
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify(payload),
          cache: "no-store",
        }
      );
    } catch (error) {
      console.error("Outline network error:", {
        endpoint,
        message:
          error instanceof Error
            ? error.message
            : "Unknown network error",
      });

      throw new OutlineApiError(
        `Unable to connect to Outline API: ${endpoint}`,
        endpoint,
        0
      );
    }

    const rawResponse = await response.text();

    let result: OutlineResponse<T>;

    try {
      result = JSON.parse(rawResponse) as OutlineResponse<T>;
    } catch {
      console.error("Outline returned non-JSON response:", {
        endpoint,
        status: response.status,
        statusText: response.statusText,
        contentType: response.headers.get("content-type"),
        bodyPreview: rawResponse.slice(0, 300),
      });

      throw new OutlineApiError(
        `Outline returned an invalid response on ${endpoint} (HTTP ${response.status})`,
        endpoint,
        response.status
      );
    }

    // Rate limit
    if (response.status === 429) {
      const retryAfterSeconds =
        getRetryAfterSeconds(response);

      const waitMessage =
        retryAfterSeconds !== undefined
          ? ` Please try again after ${retryAfterSeconds} seconds.`
          : " Please wait before trying again.";

      console.warn("Outline API rate limit reached:", {
        endpoint,
        retryAfterSeconds,
      });

      throw new OutlineApiError(
        `Outline API rate limit exceeded.${waitMessage}`,
        endpoint,
        429,
        retryAfterSeconds
      );
    }

    // Other HTTP / Outline API errors
    if (!response.ok || result.ok !== true) {
      const message =
        result.error ||
        `Outline API error: HTTP ${response.status}`;

      console.error("Outline API request failed:", {
        endpoint,
        status: response.status,
        message,
      });

      throw new OutlineApiError(
        message,
        endpoint,
        response.status
      );
    }

    return result.data as T;
  } finally {
    releaseRequestSlot();
  }
}

// ======================================================
// AUTH
// ======================================================

export async function testOutlineConnection() {
  return outlineRequest<Record<string, unknown>>(
    "auth.info",
    {}
  );
}

// ======================================================
// DOCUMENTS
// ======================================================

export async function listOutlineDocuments(
  limit = 10,
  offset = 0
): Promise<OutlineDocument[]> {
  return outlineRequest<OutlineDocument[]>(
    "documents.list",
    {
      limit,
      offset,
    }
  );
}

export async function searchOutlineDocuments(
  query: string,
  limit = 10,
  offset = 0
) {
  return outlineRequest<unknown>(
    "documents.search",
    {
      query,
      limit,
      offset,
    }
  );
}

// ======================================================
// USERS
// ======================================================

export async function listOutlineUsers(
  limit = 100,
  offset = 0
): Promise<OutlineUser[]> {
  return outlineRequest<OutlineUser[]>(
    "users.list",
    {
      limit,
      offset,
    }
  );
}

// ======================================================
// EVENTS
// ======================================================

export async function listOutlineEvents(
  limit = 25,
  offset = 0
) {
  return outlineRequest<unknown>(
    "events.list",
    {
      limit,
      offset,
    }
  );
}

// ======================================================
// REVISIONS
// ======================================================

export async function listOutlineRevisions(
  documentId: string,
  limit = 100,
  offset = 0
) {
  return outlineRequest<
    Array<{
      id: string;
      userId?: string | null;
      createdAt: string;
    }>
  >("revisions.list", {
    documentId,
    limit,
    offset,
  });
}

// ======================================================
// COLLECTIONS
// ======================================================

export async function listOutlineCollections(): Promise<
  OutlineCollection[]
> {
  return outlineRequest<OutlineCollection[]>(
    "collections.list",
    {}
  );
}

// ======================================================
// ANALYTICS: ARTICLE VIEWS
// ======================================================

export async function listOutlineViews(
  documentId: string,
  includeSuspended = false
): Promise<OutlineView[]> {
  return outlineRequest<OutlineView[]>(
    "views.list",
    {
      documentId,
      includeSuspended,
    }
  );
}

// ======================================================
// ANALYTICS: DOCUMENT INSIGHTS
// ======================================================

export async function getOutlineDocumentInsights(
  documentId: string,
  startDate?: string,
  endDate?: string
): Promise<OutlineDocumentInsight[]> {
  return outlineRequest<OutlineDocumentInsight[]>(
    "documents.insights",
    {
      id: documentId,
      ...(startDate ? { startDate } : {}),
      ...(endDate ? { endDate } : {}),
    }
  );
}

// ======================================================
// LEGACY AUDIT HELPER
// ======================================================

export async function getDocumentAudit(
  limit = 10,
  offset = 0
): Promise<OutlineDocument[]> {
  return outlineRequest<OutlineDocument[]>(
    "documents.list",
    {
      limit,
      offset,
    }
  );
}
