
import { NextRequest, NextResponse } from "next/server";
import { searchOutlineDocuments } from "@/lib/outline";

interface SearchResult {
  ranking?: number;
  document: {
    id: string;
    title: string;
    url?: string;
    urlId?: string;
    createdBy?: {
      name?: string;
    };
    updatedAt?: string;
    publishedAt?: string;
  };
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    const query = searchParams.get("q")?.trim() || "";
    const limit = Math.min(
      Math.max(Number(searchParams.get("limit")) || 10, 1),
      50
    );
    const offset = Math.max(
      Number(searchParams.get("offset")) || 0,
      0
    );

    if (query.length < 2) {
      return NextResponse.json(
        {
          success: false,
          message: "Search query must contain at least 2 characters",
        },
        { status: 400 }
      );
    }

    const rawResults = await searchOutlineDocuments(
      query,
      limit,
      offset
    );

    const results = rawResults as SearchResult[];
    const baseUrl = process.env.OUTLINE_URL!;

    const documents = results.map((item) => {
      const doc = item.document;

      return {
        id: doc.id,
        title: doc.title,
        author: doc.createdBy?.name || "Unknown",
        updatedAt: doc.updatedAt || doc.publishedAt || null,
        ranking: item.ranking,
        outlineUrl: doc.url
          ? new URL(doc.url, baseUrl).toString()
          : doc.urlId
            ? `${baseUrl}/doc/${doc.urlId}`
            : null,
      };
    });

    return NextResponse.json({
      success: true,
      query,
      limit,
      offset,
      total: documents.length,
      documents,
    });
  } catch (error) {
    console.error("Outline search failed:", error);

    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Failed to search Outline documents",
      },
      { status: 500 }
    );
  }
}
