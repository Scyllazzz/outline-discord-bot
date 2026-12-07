
import { NextResponse } from "next/server";
import {
  listOutlineDocuments,
  listOutlineEvents,
  type OutlineDocument,
} from "@/lib/outline";

interface OutlineEvent {
  id: string;
  name: string;
  documentId: string | null;
  actorId: string | null;
  createdAt: string;
  actor?: {
    id: string;
    name: string;
  } | null;
}

export async function GET() {
  try {
    // 1. Ambil seluruh dokumen
    const documents: OutlineDocument[] = [];
    const documentLimit = 50;

    for (let offset = 0; ; offset += documentLimit) {
      const batch = await listOutlineDocuments(
        documentLimit,
        offset
      );

      documents.push(...batch);

      if (batch.length < documentLimit) break;
    }

    // 2. Ambil seluruh event yang tersedia
    const events: OutlineEvent[] = [];
    const eventLimit = 100;

    for (let offset = 0; ; offset += eventLimit) {
      const batch = (await listOutlineEvents(
        eventLimit,
        offset
      )) as OutlineEvent[];

      events.push(...batch);

      if (batch.length < eventLimit) break;
    }

    // 3. Cari revisi paling awal untuk setiap dokumen
    const earliestRevision = new Map<string, OutlineEvent>();

    for (const event of events) {
      if (
        event.name !== "revisions.create" ||
        !event.documentId
      ) {
        continue;
      }

      const previous = earliestRevision.get(event.documentId);

      if (
        !previous ||
        new Date(event.createdAt).getTime() <
          new Date(previous.createdAt).getTime()
      ) {
        earliestRevision.set(event.documentId, event);
      }
    }

    // 4. Bandingkan createdBy dengan aktor revisi paling awal
    const audit = documents.map((document) => {
      const revision = earliestRevision.get(document.id);

      const creatorId = document.createdBy?.id ?? null;
      const revisionActorId = revision?.actorId ?? null;

      let comparison: string;

      if (!revision) {
        comparison = "no_revision_history";
      } else if (!creatorId || !revisionActorId) {
        comparison = "incomplete_data";
      } else if (creatorId === revisionActorId) {
        comparison = "match";
      } else {
        comparison = "mismatch";
      }

      return {
        documentId: document.id,
        title: document.title,
        createdAt: document.createdAt,

        createdBy: document.createdBy ?? null,

        earliestRevision: revision
          ? {
              actor: revision.actor ?? null,
              actorId: revision.actorId,
              createdAt: revision.createdAt,
            }
          : null,

        comparison,
      };
    });

    // 5. Ringkasan hasil
    const summary = {
      totalDocuments: audit.length,
      totalEvents: events.length,
      documentsWithRevision: audit.filter(
        (item) => item.comparison !== "no_revision_history"
      ).length,
      match: audit.filter(
        (item) => item.comparison === "match"
      ).length,
      mismatch: audit.filter(
        (item) => item.comparison === "mismatch"
      ).length,
      noRevisionHistory: audit.filter(
        (item) => item.comparison === "no_revision_history"
      ).length,
      incompleteData: audit.filter(
        (item) => item.comparison === "incomplete_data"
      ).length,
    };

    return NextResponse.json({
      success: true,
      summary,
      audit,
    });
  } catch (error) {
    console.error("Outline audit failed:", error);

    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Audit failed",
      },
      { status: 500 }
    );
  }
}
