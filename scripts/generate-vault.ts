import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { getReleaseLinks, getReleaseVaultToken, releases } from "../lib/data";
import { getToolRawLinks, getToolVaultToken, toolRecords } from "../lib/tools";
import { encryptVault, mirrorVaultToken } from "../lib/vault-token";
import type { ReleaseVault, VaultMirrorRegistry } from "../lib/vault-shared";

/**
 * 构建期生成加密的按需下载数据：
 *   public/vault/<token>.dat  每个 release 一个分片，仅含该 release 的 linkId -> url
 *   public/vault/<mirrors>.dat 镜像站注册表模板（避免把站点域名和前缀写进 JS）
 *
 * 使用 .dat 而非 .bin：部分用户装有 IDM 等下载器扩展，会拦截 .bin 请求导致 fetch 拿不到内容。
 * 文件名 token 由密钥 + release id + URL 列表内容哈希派生，URL 更新后自动换名并使用 no-store 拉取。
 */

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "public", "vault");
const MIRRORS_FILE = path.join(ROOT, "data", "site", "mirrors.json");

// 只清空旧分片、不删除目录本身：Windows 下 dev server 可能占用 public/vault 目录句柄，
// 直接 rmSync 目录再重建会触发 EPERM。
mkdirSync(OUT_DIR, { recursive: true });
for (const file of readdirSync(OUT_DIR)) {
  if (file.endsWith(".dat") || file.endsWith(".bin")) {
    rmSync(path.join(OUT_DIR, file), { force: true });
  }
}

let fileCount = 0;
let rawBytes = 0;
let packedBytes = 0;

for (const release of releases) {
  const links = getReleaseLinks(release.id);
  if (!links.length) continue;
  const payload: ReleaseVault = {};
  for (const link of links) payload[link.id] = link.url;
  const json = JSON.stringify(payload);
  const token = getReleaseVaultToken(release.id);
  const packed = encryptVault(token, json);
  writeFileSync(path.join(OUT_DIR, `${token}.dat`), packed);
  fileCount += 1;
  rawBytes += Buffer.byteLength(json, "utf8");
  packedBytes += packed.byteLength;
}

let toolShardCount = 0;
for (const tool of toolRecords) {
  const links = getToolRawLinks(tool.slug).filter((link) => Boolean(link.url));
  if (!links.length) continue;
  const payload: ReleaseVault = {};
  for (const link of links) payload[link.id] = link.url;
  const json = JSON.stringify(payload);
  const token = getToolVaultToken(tool.slug);
  const packed = encryptVault(token, json);
  writeFileSync(path.join(OUT_DIR, `${token}.dat`), packed);
  fileCount += 1;
  toolShardCount += 1;
  rawBytes += Buffer.byteLength(json, "utf8");
  packedBytes += packed.byteLength;
}

const mirrorsRaw = JSON.parse(readFileSync(MIRRORS_FILE, "utf8")) as VaultMirrorRegistry & {
  updated?: string;
};
const mirrorsPayload: VaultMirrorRegistry = {
  regions: mirrorsRaw.regions ?? [],
  sites: mirrorsRaw.sites ?? [],
};
const mirrorsJson = JSON.stringify(mirrorsPayload);
const mirrorsPacked = encryptVault(mirrorVaultToken(), mirrorsJson);
writeFileSync(path.join(OUT_DIR, `${mirrorVaultToken()}.dat`), mirrorsPacked);
fileCount += 1;
rawBytes += Buffer.byteLength(mirrorsJson, "utf8");
packedBytes += mirrorsPacked.byteLength;

console.log(
  `vault: ${fileCount} 个加密分片（${releases.length} 个 release + ${toolShardCount} 个工具 + 镜像注册表），` +
    `${(rawBytes / 1024).toFixed(1)} KB → ${(packedBytes / 1024).toFixed(1)} KB`,
);