
import { NextResponse } from "next/server";
import {
  listOutlineViews,
} from "@/lib/outline";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const documentId = searchParams.get("documentId");

    if (!documentId) {
      return NextResponse.json(
        {
          success: false,
          message: "documentId is required",
        },
        { status: 400 }
      );
    }

    const views = await listOutlineViews(documentId);

    return NextResponse.json({
      success: true,
      totalReaders: views.length,
      totalViews: views.reduce(
        (total, view) => total + (view.count || 0),
        0
      ),
      views,
    });
  } catch (error) {
    console.error("Outline views error:", error);

    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Failed to fetch views",
      },
      { status: 500 }
    );
  }
}
