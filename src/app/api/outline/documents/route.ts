
import { NextRequest, NextResponse } from "next/server";
import { listOutlineDocuments } from "@/lib/outline";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    const limit = Math.min(
      Math.max(Number(searchParams.get("limit")) || 10, 1),
      50
    );

    const offset = Math.max(
      Number(searchParams.get("offset")) || 0,
      0
    );

    const documents = await listOutlineDocuments(limit, offset);

    const baseUrl = process.env.OUTLINE_URL!;

    const result = documents.map((doc) => ({
      ...doc,
      outlineUrl: doc.url
        ? new URL(doc.url, baseUrl).toString()
        : null,
    }));

    return NextResponse.json({
      success: true,
      total: result.length,
      limit,
      offset,
      documents: result,
    });
  } catch (error) {
    console.error("Failed to fetch Outline documents:", error);

    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Failed to fetch documents",
      },
      { status: 500 }
    );
  }
}
