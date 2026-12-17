import { createCipheriv, createHash } from "node:crypto";
import { vaultSeedBytes } from "./vault-shared";

/** 服务端 / 构建脚本专用：不要把本文件导入任何 "use client" 组件。 */

function sha256(...parts: Array<string | Buffer>): Buffer {
  const hash = createHash("sha256");
  for (const part of parts) hash.update(typeof part === "string" ? Buffer.from(part, "utf8") : part);
  return hash.digest();
}

export function vaultTokenForRelease(releaseId: string, urls: string[]): string {
  return createHash("sha256")
    .update(Buffer.from(vaultSeedBytes()))
    .update("\0release\0")
    .update(releaseId)
    .update("\0")
    .update(urls.join("\n"))
    .digest("hex")
    .slice(0, 24);
}

export function mirrorVaultToken(): string {
  return createHash("sha256")
    .update(Buffer.from(vaultSeedBytes()))
    .update("\0mirrors\0")
    .digest("hex")
    .slice(0, 24);
}

/**
 * AES-256-GCM 加密：
 *   key = SHA256(seed | "|k|" | token)
 *   iv  = SHA256(seed | "|i|" | token)[0..12]
 *   aad = token
 * 输出 = ciphertext || tag(16)
 */
export function encryptVault(token: string, plaintext: string): Buffer {
  const seed = Buffer.from(vaultSeedBytes());
  const key = sha256(seed, "|k|", token);
  const iv = sha256(seed, "|i|", token).subarray(0, 12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(token, "utf8"));
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return Buffer.concat([encrypted, cipher.getAuthTag()]);
}