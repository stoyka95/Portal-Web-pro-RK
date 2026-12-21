import "server-only";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

/** Veřejné fotky nabídek a soukromé dokumenty. Soukromé nikdy nejdou do public/. */
export type Bucket = "media" | "documents";

export interface StorageProvider {
  put(bucket: Bucket, key: string, data: Uint8Array): Promise<void>;
  get(bucket: Bucket, key: string): Promise<Uint8Array | null>;
  remove(bucket: Bucket, key: string): Promise<void>;
}

/** Klíč smí obsahovat jen bezpečné znaky a nesmí opustit kořen úložiště. */
export function safeKey(key: string): string {
  if (!/^[a-zA-Z0-9][a-zA-Z0-9/_.-]*$/.test(key) || key.includes("..") || key.includes("//")) {
    throw new Error("Neplatná cesta v úložišti.");
  }
  return key;
}

/** Lokální disk: ./storage (na Vercelu dočasné /tmp, přežije jen do restartu instance). */
export function localStorageProvider(root: string): StorageProvider {
  const full = (bucket: Bucket, key: string) => {
    const base = path.join(root, bucket === "documents" ? "" : "media");
    const p = path.resolve(base, safeKey(key));
    if (!p.startsWith(path.resolve(base) + path.sep)) throw new Error("Neplatná cesta v úložišti.");
    return p;
  };
  return {
    async put(bucket, key, data) {
      const p = full(bucket, key);
      await mkdir(path.dirname(p), { recursive: true });
      await writeFile(p, data);
    },
    async get(bucket, key) {
      try {
        return new Uint8Array(await readFile(full(bucket, key)));
      } catch {
        return null;
      }
    },
    async remove(bucket, key) {
      await rm(full(bucket, key), { force: true });
    },
  };
}

export function storageRoot(): string {
  if (process.env.STORAGE_DIR) return process.env.STORAGE_DIR;
  return process.env.VERCEL ? "/tmp/rk-storage" : path.join(process.cwd(), "storage");
}

let instance: StorageProvider | null = null;
export function getStorage(): StorageProvider {
  instance ??= localStorageProvider(storageRoot());
  return instance;
}
