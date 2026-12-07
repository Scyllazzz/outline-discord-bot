
import { NextResponse } from "next/server";
import {
  listOutlineDocuments,
  listOutlineUsers,
  type OutlineDocument,
} from "@/lib/outline";

export async function GET() {
  try {
    const users = await listOutlineUsers(100, 0);

    const articleCounts = new Map<string, number>();

    const limit = 50;
    let offset = 0;

    while (true) {
      const documents: OutlineDocument[] =
        await listOutlineDocuments(limit, offset);

      for (const document of documents) {
        const creatorId = document.createdBy?.id;

        if (creatorId) {
          articleCounts.set(
            creatorId,
            (articleCounts.get(creatorId) || 0) + 1
          );
        }
      }

      if (documents.length < limit) {
        break;
      }

      offset += limit;
    }

    const authors = users
      .map((user) => ({
        ...user,
        articleCount: articleCounts.get(user.id) || 0,
      }))
      .sort((a, b) => b.articleCount - a.articleCount);

    return NextResponse.json({
      success: true,
      totalAuthors: authors.length,
      totalDocuments: Array.from(articleCounts.values()).reduce(
        (total, count) => total + count,
        0
      ),
      authors,
    });
  } catch (error) {
    console.error("Failed to calculate author statistics:", error);

    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Failed to calculate author statistics",
      },
      { status: 500 }
    );
  }
}
