
import { NextRequest, NextResponse } from "next/server";
import { listOutlineUsers } from "@/lib/outline";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    const limit = Math.min(
      Math.max(Number(searchParams.get("limit")) || 100, 1),
      100
    );

    const offset = Math.max(
      Number(searchParams.get("offset")) || 0,
      0
    );

    const users = await listOutlineUsers(limit, offset);

    return NextResponse.json({
      success: true,
      total: users.length,
      users,
    });
  } catch (error) {
    console.error("Failed to fetch Outline users:", error);

    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Failed to fetch Outline users",
      },
      { status: 500 }
    );
  }
}
