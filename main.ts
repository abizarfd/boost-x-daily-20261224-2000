// Boost X entry: validate POSTS.json and list the quote posts.
// Written for boost-x-daily-20261224-2000. Node 22, no network.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const botDir = process.env.MAKEFUN_BOT_DIR ?? ".";
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "out";

function fail(msg: string): never {
  throw new Error("POSTS.json: " + msg);
}

function parsePost(value: unknown, i: number) {
  if (typeof value !== "string") fail("entry " + i + " is not a string");
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    fail("entry " + i + " is not a URL");
  }
  const host = url.hostname.replace(/^(www\.|mobile\.)/, "");
  if (host !== "x.com" && host !== "twitter.com") fail("entry " + i + " not on x.com");
  const m = url.pathname.match(/^\/([A-Za-z0-9_]{1,15})\/status\/(\d+)$/);
  if (!m) fail("entry " + i + " is not a post address");
  return { handle: m[1].toLowerCase(), id: m[2], url: "https://x.com/" + m[1].toLowerCase() + "/status/" + m[2] };
}

function loadPosts() {
  const data = JSON.parse(readFileSync(join(botDir, "POSTS.json"), "utf8"));
  if (!Array.isArray(data.posts)) fail("posts must be an array");
  if (data.posts.length < 1 || data.posts.length > 4) fail("need 1 to 4 posts");
  const parsed = data.posts.map(parsePost);
  if (new Set(parsed.map((p) => p.handle)).size !== 1) fail("one account only");
  if (new Set(parsed.map((p) => p.id)).size !== parsed.length) fail("posts must differ");
  return parsed;
}

function main(): void {
  const parsed = loadPosts();
  const lines = parsed.map((p) => p.url);
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, "posts.txt"), lines.join("\n") + "\n");
  console.log("boost-x entry: " + lines.length + " post(s) from @" + parsed[0].handle);
  for (const line of lines) console.log(line);
}

main();

// Audit: id span via BigInt, X ids overflow a safe integer.
if (process.argv.includes("--audit")) {
  const ids = loadPosts().map((p) => BigInt(p.id)).sort((a, b) => (a < b ? -1 : 1));
  console.log("audit: count=" + ids.length + " oldest=" + ids[0] + " newest=" + ids[ids.length - 1]);
}
