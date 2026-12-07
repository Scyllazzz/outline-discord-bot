
import dotenv from "dotenv";
import path from "node:path";

dotenv.config({
  path: path.resolve(process.cwd(), ".env.local"),
});

async function main() {
  const { startBot } = await import("./client");

  await startBot();
}

main().catch((error) => {
  console.error("Gagal menjalankan Kei Bot:", error);
  process.exit(1);
});
