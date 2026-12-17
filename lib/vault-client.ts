import { vaultSeedBytes, type ReleaseVault, type VaultMirrorRegistry } from "./vault-shared";

const BASE_PATH = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/\/+$/, "");
const encoder = new TextEncoder();
const decoder = new TextDecoder();

const releaseCache = new Map<string, Promise<ReleaseVault>>();
let mirrorCache: Promise<VaultMirrorRegistry> | null = null;

function concatBytes(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

async function sha256(...parts: Uint8Array[]): Promise<Uint8Array> {
  const digest = await crypto.subtle.digest("SHA-256", toArrayBuffer(concatBytes(parts)));
  return new Uint8Array(digest);
}

async function decryptVault<T>(token: string): Promise<T> {
  if (typeof window === "undefined" || !window.crypto?.subtle) {
    throw new Error("Web Crypto unavailable");
  }
  const res = await fetch(`${BASE_PATH}/vault/${token}.dat`, {
    cache: "no-store",
    credentials: "omit",
  });
  if (!res.ok) throw new Error(`vault fetch failed: ${res.status}`);
  const packed = new Uint8Array(await res.arrayBuffer());
  if (packed.byteLength < 17) throw new Error("vault payload damaged");

  const seed = vaultSeedBytes();
  const tokenBytes = encoder.encode(token);
  const keyBytes = await sha256(seed, encoder.encode("|k|"), tokenBytes);
  const iv = (await sha256(seed, encoder.encode("|i|"), tokenBytes)).slice(0, 12);
  const key = await crypto.subtle.importKey("raw", toArrayBuffer(keyBytes), { name: "AES-GCM" }, false, [
    "decrypt",
  ]);
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv, additionalData: tokenBytes, tagLength: 128 },
    key,
    packed,
  );
  return JSON.parse(decoder.decode(plain)) as T;
}

export function loadReleaseVault(token: string): Promise<ReleaseVault> {
  const hit = releaseCache.get(token);
  if (hit) return hit;
  const task = decryptVault<ReleaseVault>(token).catch((error) => {
    releaseCache.delete(token);
    throw error;
  });
  releaseCache.set(token, task);
  return task;
}

export function loadMirrorRegistry(token: string): Promise<VaultMirrorRegistry> {
  if (mirrorCache) return mirrorCache;
  const task = decryptVault<VaultMirrorRegistry>(token).catch((error) => {
    mirrorCache = null;
    throw error;
  });
  mirrorCache = task;
  return task;
}

/** 点击时再打开真实地址：HTTP(S) 走新标签页，ed2k / magnet 交给本机协议处理器 */
export function openVaultUrl(url: string) {
  if (typeof document === "undefined" || !url) return;
  if (/^https?:/i.test(url)) {
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.target = "_blank";
    anchor.rel = "noopener noreferrer";
    anchor.style.display = "none";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    return;
  }
  window.location.href = url;
}