
import dotenv from "dotenv";
import path from "node:path";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

async function main() {
  const { searchOutlineDocuments } = await import("./src/lib/outline");

  const result = await searchOutlineDocuments("domain", 5, 0);

  console.log("HASIL PENCARIAN OUTLINE:");
  console.dir(result, { depth: 5 });
}

main().catch(console.error);
