
import { NextRequest, NextResponse } from "next/server";


export async function GET(request: NextRequest) {
  try {
    const outlineUrl = process.env.OUTLINE_URL;
    const apiKey = process.env.OUTLINE_API_KEY;

    if (!outlineUrl || !apiKey) {
      return NextResponse.json(
        { success: false, message: "Outline configuration missing" },
        { status: 500 }
      );
    }

    const id = request.nextUrl.searchParams.get("id");

    if (!id || !/^[a-zA-Z0-9-]+$/.test(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid attachment ID" },
        { status: 400 }
      );
    }

    const avatarUrl = new URL(
      "/api/attachments.redirect",
      outlineUrl
    );

    avatarUrl.searchParams.set("id", id);

    const response = await fetch(avatarUrl, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      cache: "no-store",
      redirect: "follow",
    });

    if (!response.ok || !response.body) {
      return NextResponse.json(
        { success: false, message: "Failed to load avatar" },
        { status: response.status || 502 }
      );
    }

    return new Response(response.body, {
      status: 200,
      headers: {
        "Content-Type":
          response.headers.get("content-type") || "image/jpeg",
        "Cache-Control": "private, max-age=300",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Avatar proxy failed:", error);

    return NextResponse.json(
      { success: false, message: "Avatar proxy error" },
      { status: 500 }
    );
  }
}
