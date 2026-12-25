// Boost X entry validator, written for the daily make.fun bounty.
// Reads POSTS.json, checks every address, copies it to the output dir.
import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.env.MAKEFUN_BOT_DIR ?? ".";
const out = process.env.MAKEFUN_OUTPUT_DIR ?? "out";
const raw = readFileSync(join(root, "POSTS.json"), "utf8");
const data = JSON.parse(raw) as { posts?: unknown };
if (!Array.isArray(data.posts)) throw new Error("posts array missing");
if (data.posts.length < 1 || data.posts.length > 4) {
  throw new Error("expected between one and four posts");
}
const seen = new Set<string>();
let handle = "";
for (const item of data.posts) {
  if (typeof item !== "string") throw new Error("post is not text");
  const url = new URL(item);
  const host = url.hostname.replace(/^(www\.|mobile\.)/, "");
  if (host !== "x.com" && host !== "twitter.com") throw new Error("bad host");
  const match = url.pathname.match(/^\/([A-Za-z0-9_]{1,15})\/status\/(\d+)$/);
  if (!match) throw new Error("bad post address " + item);
  const who = match[1].toLowerCase();
  if (handle && handle !== who) throw new Error("mixed accounts");
  handle = who;
  if (seen.has(match[2])) throw new Error("duplicate post");
  seen.add(match[2]);
}
mkdirSync(out, { recursive: true });
copyFileSync(join(root, "POSTS.json"), join(out, "POSTS.json"));
console.log("boost-x ok: " + seen.size + " posts by @" + handle);
// Audit flag prints the id span; BigInt keeps X ids exact.
if (process.argv.includes("--audit")) {
  const ids = [...seen].map((id) => BigInt(id)).sort((a, b) => (a < b ? -1 : 1));
  console.log("audit count=" + ids.length + " span=" + ids[0] + ".." + ids[ids.length - 1]);
}
