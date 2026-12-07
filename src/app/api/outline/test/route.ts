
import { NextResponse } from "next/server";
import { testOutlineConnection } from "@/lib/outline";

export async function GET() {
  try {
    await testOutlineConnection();

    return NextResponse.json({
      success: true,
      message: "Outline API connected successfully",
    });
  } catch (error) {
    console.error("Outline connection failed:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to connect to Outline API",
      },
      { status: 500 }
    );
  }
}
