// Demo účty + ukázková data, automaticky a idempotentně. Běží při produkčním buildu po migracích
// (npm run vercel-build), lokálně: npm run db:seed.
// 1. Demo účty v neon_auth (lib/demo-users.mjs) s heslem z env DEMO_PASSWORD a ověřeným e-mailem.
// 2. výchozí ukázková data z lib/demo-seed.mjs (vloží se jen jednou).
// 3. Seed fotky do Object Storage (jen chybějící).
import { readFile, readdir } from "node:fs/promises";
import { HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import pg from "pg";
import { seedDemoData } from "../lib/demo-seed.mjs";
import { ensureDemoUsers } from "../lib/demo-users.mjs";

if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production") {
  console.log(`seed: přeskočeno (VERCEL_ENV=${process.env.VERCEL_ENV})`);
  process.exit(0);
}
if (!process.env.DEMO_PASSWORD) {
  console.warn("seed: chybí DEMO_PASSWORD, demo účty ani ukázková data se nezaložily");
  process.exit(0);
}

const client = new pg.Client({ connectionString: process.env.DATABASE_URL.replace("-pooler.", ".") });
await client.connect();
const changed = await ensureDemoUsers(client, process.env.DEMO_PASSWORD);
console.log(`seed: demo účty v pořádku${changed.length ? ` (upraveno: ${changed.join(", ")})` : ""}`);
await seedDemoData(client);
await client.end();

// Fotky nejsou pro přihlášení nutné: chyba úložiště build nezastaví.
try {
  const s3 = new S3Client({
    endpoint: process.env.STORAGE_ENDPOINT,
    region: process.env.STORAGE_REGION || "eu-central-1",
    credentials: { accessKeyId: process.env.STORAGE_ACCESS_KEY_ID, secretAccessKey: process.env.STORAGE_SECRET_ACCESS_KEY },
    forcePathStyle: true,
  });
  const Bucket = process.env.STORAGE_BUCKET || "pruvodcovstvi";
  const dir = new URL("../seed/photos/", import.meta.url);
  for (const name of await readdir(dir)) {
    const Key = `seed/${name}`;
    const exists = await s3.send(new HeadObjectCommand({ Bucket, Key })).then(() => true, () => false);
    if (exists) continue;
    await s3.send(new PutObjectCommand({ Bucket, Key, Body: await readFile(new URL(name, dir)), ContentType: "image/jpeg" }));
    console.log(`seed: nahráno ${Key}`);
  }
} catch (error) {
  console.warn("seed: fotky se nenahrály:", error);
}
console.log("seed: hotovo");
