
import { NextResponse } from "next/server";
import {
  listOutlineRevisions,
  listOutlineEvents,
  listOutlineDocuments,
} from "@/lib/outline";

export async function GET() {
  try {
    const documents = await listOutlineDocuments(50, 0);

    const document = documents.find(
      (item) => item.title === "Leaderboard"
    );

    if (!document) {
      return NextResponse.json(
        { success: false, message: "Leaderboard tidak ditemukan" },
        { status: 404 }
      );
    }

    const revisions = await listOutlineRevisions(
      document.id,
      100,
      0
    );

    const events = await listOutlineEvents(100, 0);

    return NextResponse.json({
      success: true,
      document: {
        id: document.id,
        title: document.title,
        createdAt: document.createdAt,
        createdBy: document.createdBy,
      },
      revisions,
      events: (events as Array<{
        name: string;
        documentId: string | null;
        actorId: string | null;
        createdAt: string;
        actor?: { name: string } | null;
      }>).filter(
        (event) =>
          event.documentId === document.id
      ),
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Audit gagal",
      },
      { status: 500 }
    );
  }
}
