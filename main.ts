// Boost X entry validator, written for boost-x-daily-20261224-2000.
// Reads POSTS.json beside this program, checks that it names between one
// and four distinct X post addresses from a single account, and writes a
// plain-text list of those addresses to the output directory.
// Node 22, standard library only, no network, deterministic output.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const botDir = process.env.MAKEFUN_BOT_DIR ?? ".";
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "out";

interface PostsFile {
  posts: unknown;
}

function fail(message: string): never {
  throw new Error(`POSTS.json: ${message}`);
}

function parsePostAddress(value: unknown, index: number): { handle: string; id: string; url: string } {
  if (typeof value !== "string") fail(`entry ${index} is not a string`);
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    fail(`entry ${index} is not a URL: ${value}`);
  }
  const host = url.hostname.replace(/^(www\.|mobile\.)/, "");
  if (host !== "x.com" && host !== "twitter.com") {
    fail(`entry ${index} is not on x.com: ${value}`);
  }
  const match = url.pathname.match(/^\/([A-Za-z0-9_]{1,15})\/status\/(\d+)$/);
  if (!match) fail(`entry ${index} is not a post address: ${value}`);
  const handle = match[1].toLowerCase();
  const id = match[2];
  return { handle, id, url: `https://x.com/${handle}/status/${id}` };
}

function main(): void {
  const raw = readFileSync(join(botDir, "POSTS.json"), "utf8");
  const data = JSON.parse(raw) as PostsFile;
  if (!Array.isArray(data.posts)) fail("posts must be an array");
  if (data.posts.length < 1 || data.posts.length > 4) {
    fail(`posts must name 1 to 4 posts, found ${data.posts.length}`);
  }
  const parsed = data.posts.map((post, i) => parsePostAddress(post, i));
  const handles = new Set(parsed.map((p) => p.handle));
  if (handles.size !== 1) fail(`posts must come from one account, found ${[...handles].join(", ")}`);
  const ids = new Set(parsed.map((p) => p.id));
  if (ids.size !== parsed.length) fail("posts must be distinct");
  const lines = parsed.map((p) => p.url);
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, "posts.txt"), lines.join("\n") + "\n");
  console.log(`boost-x entry: ${lines.length} post(s) from @${parsed[0].handle}`);
  for (const line of lines) console.log(line);
}

// Audit helper: summarise the handed-in list for a human checking the
// entry by eye. Pure and deterministic; ids sorted as numbers via BigInt
// because X ids overflow a safe integer.
function auditPosts(urls: string[]): string {
  const ids = urls.map((u) => BigInt(u.split("/status/")[1]));
  const sorted = [...ids].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const span = sorted.length > 1 ? (sorted[sorted.length - 1] - sorted[0]).toString() : "0";
  return `audit: count=${urls.length} oldest=${sorted[0]} newest=${sorted[sorted.length - 1]} id-span=${span}`;
}

main();
if (process.argv.includes("--audit")) {
  const raw = readFileSync(join(botDir, "POSTS.json"), "utf8");
  const data = JSON.parse(raw) as PostsFile;
  const urls = (data.posts as unknown[]).map((p, i) => parsePostAddress(p, i).url);
  console.log(auditPosts(urls));
}
