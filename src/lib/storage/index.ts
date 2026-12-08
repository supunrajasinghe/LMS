import "server-only";
import { createLocalDriver } from "./local";
import { createR2Driver, r2ConfigFromEnv } from "./r2";
import type { StorageDriver } from "./types";

export * from "./types";

const globalForStorage = globalThis as unknown as { __lmsStorage?: StorageDriver };

function appUrl() {
  return (process.env.NEXT_PUBLIC_APP_URL ?? process.env.BETTER_AUTH_URL ?? `http://localhost:${process.env.PORT ?? 4500}`).replace(/\/$/, "");
}

/**
 * R2 when all R2_* variables are set; otherwise the local folder driver,
 * which production refuses unless STORAGE_DRIVER=local is set on purpose.
 */
export function storage(): StorageDriver {
  if (globalForStorage.__lmsStorage) return globalForStorage.__lmsStorage;
  const r2 = r2ConfigFromEnv();
  let driver: StorageDriver;
  if (r2 && process.env.STORAGE_DRIVER !== "local") driver = createR2Driver(r2);
  else {
    if (process.env.NODE_ENV === "production" && process.env.STORAGE_DRIVER !== "local") {
      throw new Error("R2 is not configured (R2_* variables) and STORAGE_DRIVER is not 'local'");
    }
    driver = createLocalDriver(appUrl());
  }
  return (globalForStorage.__lmsStorage = driver);
}
