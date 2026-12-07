
import { NextRequest, NextResponse } from "next/server";
import { listOutlineEvents } from "@/lib/outline";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    const limit = Math.min(
      Math.max(Number(searchParams.get("limit")) || 100,
      1),
      100
    );

    const offset = Math.max(
      Number(searchParams.get("offset")) || 0,
      0
    );

    const result = await listOutlineEvents(limit, offset);

    return NextResponse.json({
      success: true,
      result,
    });
  } catch (error) {
    console.error("Failed to fetch Outline events:", error);

    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Failed to fetch events",
      },
      { status: 500 }
    );
  }
}
