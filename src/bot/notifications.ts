
import {
  Client,
  TextChannel,
  EmbedBuilder,
} from "discord.js";

import fs from "node:fs/promises";
import path from "node:path";

import {
  listOutlineEvents,
  listOutlineDocuments,
  type OutlineDocument,
} from "../lib/outline";

interface OutlineEvent {
  id: string;
  name: string;
  modelId: string | null;
  userId: string | null;
  actorId: string | null;
  collectionId: string | null;
  documentId: string | null;
  createdAt: string;
  data?: unknown;
  actor?: {
    id: string;
    name: string;
  } | null;
}

interface CachedDocument {
  title: string;
  url?: string;
}

interface NotificationState {
  initialized: boolean;
  processedEventIds: string[];
  documents: Record<string, CachedDocument>;
}

const POLL_INTERVAL = 30_000;
const PAGE_SIZE = 100;
const MAX_PAGES_PER_POLL = 20;
const MAX_PROCESSED_EVENTS = 5000;
const DOCUMENT_REFRESH_INTERVAL = 5 * 60_000;

const IGNORED_REVISION_DOCUMENTS = new Set([
  "21b8c7a6-7b7a-432b-9f9a-e96c6f5c3bc4",
]);

const STATE_FILE = path.join(
  process.cwd(),
  "data",
  "outline-notifications.json"
);

const OUTLINE_BASE_URL = process.env.OUTLINE_URL?.replace(/\/+$/, "");

const state: NotificationState = {
  initialized: false,
  processedEventIds: [],
  documents: {},
};

let polling = false;
let timer: ReturnType<typeof setInterval> | null = null;
let lastDocumentRefresh = 0;

function log(message: string) {
  console.log(`[Kei Notifications] ${message}`);
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function loadState(): Promise<void> {
  try {
    const raw = await fs.readFile(STATE_FILE, "utf8");
    const saved = JSON.parse(raw) as Partial<NotificationState>;

    state.initialized = saved.initialized ?? false;
    state.processedEventIds = saved.processedEventIds ?? [];
    state.documents = saved.documents ?? {};

    log("Notification state berhasil dimuat.");
  } catch {
    log("Belum ada notification state. Membuat state baru.");
  }
}

async function saveState(): Promise<void> {
  await fs.mkdir(path.dirname(STATE_FILE), {
    recursive: true,
  });

  const temporaryFile = `${STATE_FILE}.tmp`;

  await fs.writeFile(
    temporaryFile,
    JSON.stringify(state, null, 2),
    "utf8"
  );

  await fs.rename(temporaryFile, STATE_FILE);
}

function isProcessed(eventId: string): boolean {
  return state.processedEventIds.includes(eventId);
}

function rememberEvent(eventId: string): void {
  if (isProcessed(eventId)) return;

  state.processedEventIds.push(eventId);

  if (state.processedEventIds.length > MAX_PROCESSED_EVENTS) {
    state.processedEventIds =
      state.processedEventIds.slice(-MAX_PROCESSED_EVENTS);
  }
}

async function refreshDocuments(): Promise<void> {
  let offset = 0;
  let total = 0;

  while (true) {
    const result = await listOutlineDocuments(PAGE_SIZE, offset);

    if (!Array.isArray(result) || result.length === 0) {
      break;
    }

    for (const doc of result as OutlineDocument[]) {
      state.documents[doc.id] = {
        title: doc.title,
        url: doc.url,
      };
    }

    total += result.length;
    offset += result.length;

    if (result.length < PAGE_SIZE) {
      break;
    }

    await delay(300);
  }

  lastDocumentRefresh = Date.now();

  await saveState();

  log(`Cache dokumen diperbarui: ${total} dokumen.`);
}

async function getNotificationChannel(
  client: Client
): Promise<TextChannel> {
  const channelId = process.env.DISCORD_NOTIFICATION_CHANNEL_ID;

  if (!channelId) {
    throw new Error(
      "DISCORD_NOTIFICATION_CHANNEL_ID belum dikonfigurasi."
    );
  }

  const channel = await client.channels.fetch(channelId);

  if (!channel || !channel.isTextBased() || !("send" in channel)) {
    throw new Error(
      "Channel notifikasi tidak ditemukan atau bukan text channel."
    );
  }

  return channel as TextChannel;
}

function getEventInfo(eventName: string) {
  switch (eventName) {
    case "documents.publish":
      return {
        title: "📢 Panduan Diterbitkan",
        description: "telah diterbitkan",
        color: 0x2ecc71,
      };

    case "revisions.create":
      return {
        title: "📝 Panduan Diperbarui",
        description: "telah diperbarui",
        color: 0x3498db,
      };

    case "documents.delete":
      return {
        title: "🗑️ Panduan Dihapus",
        description: "telah dihapus",
        color: 0xe74c3c,
      };

    case "documents.unpublish":
      return {
        title: "📤 Publikasi Ditarik",
        description: "telah ditarik dari publikasi",
        color: 0xe67e22,
      };

    default:
      return null;
  }
}

function getDocumentUrl(url?: string): string | null {
  if (!url || !OUTLINE_BASE_URL) return null;

  try {
    return new URL(url, OUTLINE_BASE_URL).toString();
  } catch {
    return null;
  }
}

function shouldIgnoreEvent(event: OutlineEvent): boolean {
  if (
    event.name === "revisions.create" &&
    event.documentId &&
    IGNORED_REVISION_DOCUMENTS.has(event.documentId)
  ) {
    return true;
  }

  return ![
    "documents.publish",
    "revisions.create",
    "documents.delete",
    "documents.unpublish",
  ].includes(event.name);
}

async function sendNotification(
  client: Client,
  event: OutlineEvent
): Promise<void> {
  if (!event.documentId) {
    throw new Error("Event tidak memiliki documentId.");
  }

  let document = state.documents[event.documentId];

  // Jika dokumen belum ada di cache, coba ambil data terbaru.
  if (!document) {
    await refreshDocuments();
    document = state.documents[event.documentId];
  }

  const eventInfo = getEventInfo(event.name);

  if (!eventInfo) return;

  const title =
    document?.title ??
    `Dokumen ${event.documentId.slice(0, 8)}`;

  const actor = event.actor?.name ?? "Pengguna Outline";

  const embed = new EmbedBuilder()
    .setColor(eventInfo.color)
    .setTitle(eventInfo.title)
    .setDescription(
      `**${title}** ${eventInfo.description} oleh **${actor}**.`
    )
    .addFields(
      {
        name: "Aktivitas",
        value: event.name,
        inline: true,
      },
      {
        name: "Waktu",
        value: `<t:${Math.floor(
          new Date(event.createdAt).getTime() / 1000
        )}:F>`,
        inline: false,
      }
    )
    .setFooter({
      text: "Outline Hub • Kei Notification",
    })
    .setTimestamp(new Date(event.createdAt));

  const documentUrl = getDocumentUrl(document?.url);

  if (documentUrl && event.name !== "documents.delete") {
    embed.addFields({
      name: "Dokumen",
      value: `[Buka di Outline](${documentUrl})`,
    });
  }

  const channel = await getNotificationChannel(client);

  await channel.send({
    embeds: [embed],
  });

  log(`Notifikasi terkirim: ${event.name} - ${title}`);
}

async function initializeHistory(): Promise<void> {
  let offset = 0;
  let total = 0;

  while (true) {
    const result = await listOutlineEvents(PAGE_SIZE, offset);
    const events = result as OutlineEvent[];

    if (!Array.isArray(events) || events.length === 0) {
      break;
    }

    for (const event of events) {
      rememberEvent(event.id);
    }

    total += events.length;
    offset += events.length;

    if (events.length < PAGE_SIZE) {
      break;
    }

    await delay(300);
  }

  state.initialized = true;

  await saveState();

  log(`${total} event lama ditandai sebagai histori awal.`);
}

async function getNewEvents(): Promise<OutlineEvent[]> {
  const newEvents: OutlineEvent[] = [];

  let offset = 0;
  let foundPreviousEvent = false;
  let page = 0;

  while (page < MAX_PAGES_PER_POLL) {
    const result = await listOutlineEvents(PAGE_SIZE, offset);
    const events = result as OutlineEvent[];

    if (!Array.isArray(events) || events.length === 0) {
      break;
    }

    for (const event of events) {
      if (isProcessed(event.id)) {
        foundPreviousEvent = true;
        break;
      }

      newEvents.push(event);
    }

    if (foundPreviousEvent || events.length < PAGE_SIZE) {
      break;
    }

    offset += events.length;
    page++;

    await delay(300);
  }

  if (!foundPreviousEvent && page >= MAX_PAGES_PER_POLL) {
    log(
      "Peringatan: batas pagination tercapai. Ada kemungkinan event lama belum terjangkau."
    );
  }

  // API mengembalikan event terbaru lebih dahulu.
  // Kita proses dari event paling lama ke paling baru.
  return newEvents.reverse();
}

async function pollEvents(client: Client): Promise<void> {
  if (polling) return;

  polling = true;

  try {
    if (!state.initialized) {
      await initializeHistory();
      return;
    }

    const events = await getNewEvents();

    for (const event of events) {
      if (isProcessed(event.id)) continue;

      if (shouldIgnoreEvent(event)) {
        rememberEvent(event.id);
        await saveState();
        continue;
      }

      try {
        await sendNotification(client, event);

        rememberEvent(event.id);
        await saveState();
      } catch (error) {
        log(
          `Gagal memproses event ${event.id}: ${
            error instanceof Error ? error.message : String(error)
          }`
        );

        // Event tidak ditandai selesai agar bisa dicoba lagi.
        break;
      }
    }

    if (
      Date.now() - lastDocumentRefresh >= DOCUMENT_REFRESH_INTERVAL
    ) {
      await refreshDocuments();
    }
  } catch (error) {
    log(
      `Polling error: ${
        error instanceof Error ? error.message : String(error)
      }`
    );
  } finally {
    polling = false;
  }
}

export async function startOutlineNotifications(
  client: Client
): Promise<void> {
  if (timer) {
    log("Notification service sudah berjalan.");
    return;
  }

  await loadState();

  try {
    await refreshDocuments();
  } catch (error) {
    log(
      `Gagal memuat cache dokumen: ${
        error instanceof Error ? error.message : String(error)
      }`
    );
  }

  await pollEvents(client);

  timer = setInterval(() => {
    void pollEvents(client);
  }, POLL_INTERVAL);

  log("Notification service aktif. Interval: 30 detik.");
}

export function stopOutlineNotifications(): void {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }

  log("Notification service dihentikan.");
}
