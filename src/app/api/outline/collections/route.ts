
import { NextResponse } from "next/server";
import {
  listOutlineCollections,
  listOutlineDocuments,
  type OutlineDocument,
} from "@/lib/outline";

export async function GET() {
  try {
    const collections = await listOutlineCollections();

    // Ambil seluruh artikel untuk menghitung jumlah per koleksi
    const documents: OutlineDocument[] = [];
    const limit = 50;

    for (let offset = 0; ; offset += limit) {
      const batch = await listOutlineDocuments(limit, offset);

      documents.push(...batch);

      if (batch.length < limit) break;
    }

    const documentCounts = new Map<string, number>();

    for (const document of documents) {
      if (!document.collectionId) continue;

      documentCounts.set(
        document.collectionId,
        (documentCounts.get(document.collectionId) || 0) + 1
      );
    }

    const result = collections.map((collection) => ({
      ...collection,
      documentCount: documentCounts.get(collection.id) || 0,
    }));

    return NextResponse.json({
      success: true,
      totalCollections: result.length,
      totalDocuments: documents.length,
      collections: result,
    });
  } catch (error) {
    console.error("Failed to fetch Outline collections:", error);

    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Failed to fetch collections",
      },
      { status: 500 }
    );
  }
}
