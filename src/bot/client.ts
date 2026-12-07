
import {
  Client,
  GatewayIntentBits,
  Events,
  EmbedBuilder,
  type Message,
} from "discord.js";

import {
  searchOutlineDocuments,
  listOutlineCollections,
} from "../lib/outline";

import {
  startOutlineNotifications,
  stopOutlineNotifications,
} from "./notifications";

interface SearchResult {
  ranking: number;
  context: string;
  document: {
    id: string;
    title: string;
    url?: string;
    text?: string;
    collectionId?: string;
  };
}

function cleanText(value: string): string {
  return value
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

async function handleMessage(
  message: Message,
  client: Client
): Promise<void> {
  if (message.author.bot || !client.user) return;

  if (!message.mentions.users.has(client.user.id)) return;

  const query = message.content
    .replace(new RegExp(`<@!?${client.user.id}>`, "g"), "")
    .trim();

  if (!query) {
    await message.reply(
      "Halo! Ada yang ingin kamu cari di Outline? Coba mention aku dan tulis kata kuncinya."
    );
    return;
  }

  const thread = message.channel.isThread()
    ? message.channel
    : await message.startThread({
        name: `Kei - ${query}`.slice(0, 100),
        autoArchiveDuration: 1440,
      });

  await thread.sendTyping();

  const loadingMessage = await thread.send(
    `🔎 Sedang mencari dokumen Outline untuk **${query}**...`
  );

  try {
    const [rawResults, collections] = await Promise.all([
      searchOutlineDocuments(query, 5, 0),
      listOutlineCollections(),
    ]);

    const results = rawResults as SearchResult[];

    if (!Array.isArray(results) || results.length === 0) {
      await loadingMessage.edit(
        `Maaf, aku belum menemukan dokumen yang cocok dengan **${query}**. Coba gunakan kata kunci lain.`
      );
      return;
    }

    const collectionMap = new Map(
      collections.map((collection) => [
        collection.id,
        collection.name,
      ])
    );

    const baseUrl = process.env.OUTLINE_URL;

    if (!baseUrl) {
      throw new Error("OUTLINE_URL tidak ditemukan.");
    }

    const embeds = results.slice(0, 5).map((result, index) => {
      const document = result.document;

      const description = cleanText(
        result.context ||
          document.text ||
          "Tidak ada cuplikan dokumen."
      );

      const embed = new EmbedBuilder()
        .setColor(0x5865f2)
        .setTitle(`${index + 1}. ${document.title}`)
        .setDescription(
          description.slice(0, 1000) ||
            "Tidak ada cuplikan dokumen."
        )
        .addFields({
          name: "Relevansi",
          value: `${(result.ranking * 100).toFixed(1)}%`,
          inline: true,
        });

      const collectionName = document.collectionId
        ? collectionMap.get(document.collectionId)
        : undefined;

      if (collectionName) {
        embed.addFields({
          name: "Collection",
          value: collectionName.slice(0, 1024),
          inline: true,
        });
      }

      if (document.url) {
        const documentUrl = new URL(
          document.url,
          baseUrl
        ).toString();

        embed.setURL(documentUrl);
      }

      return embed;
    });

    await loadingMessage.delete();

    await thread.send({
      content: `📚 **Ditemukan ${results.length} dokumen yang relevan:**`,
      embeds,
    });
  } catch (error) {
    console.error("Kei search error:", error);

    await loadingMessage.edit(
      "Terjadi kendala saat mencari dokumen di Outline. Silakan coba lagi beberapa saat."
    );
  }
}

export async function startBot(): Promise<void> {
  const token = process.env.DISCORD_BOT_TOKEN;

  if (!token) {
    throw new Error("DISCORD_BOT_TOKEN tidak ditemukan.");
  }

  const client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.MessageContent,
    ],
  });

  let shuttingDown = false;

  async function shutdown(signal: string) {
    if (shuttingDown) return;

    shuttingDown = true;

    console.log(`\nMenerima ${signal}. Mematikan Kei Bot...`);

    stopOutlineNotifications();

    client.destroy();

    process.exit(0);
  }

  client.once(Events.ClientReady, async (readyClient) => {
    console.log("-----------------------------------");
    console.log("Kei Bot berhasil online!");
    console.log(`Bot Username : ${readyClient.user.tag}`);
    console.log(`Bot ID       : ${readyClient.user.id}`);
    console.log(`Servers      : ${readyClient.guilds.cache.size}`);
    console.log("-----------------------------------");

    try {
      await startOutlineNotifications(client);
    } catch (error) {
      console.error(
        "Gagal menjalankan Outline Notifications:",
        error
      );
    }
  });

  client.on(Events.MessageCreate, async (message) => {
    try {
      await handleMessage(message, client);
    } catch (error) {
      console.error("Kei message handler error:", error);
    }
  });

  client.on(Events.Error, (error) => {
    console.error("Discord Client Error:", error);
  });

  process.once("SIGINT", () => {
    void shutdown("SIGINT");
  });

  process.once("SIGTERM", () => {
    void shutdown("SIGTERM");
  });

  await client.login(token);
}
