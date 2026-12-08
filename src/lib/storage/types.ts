export type Bucket = "public" | "private";

export type ObjectInfo = { size: number; contentType: string | null };

export type ListedObject = { key: string; size: number; lastModified: Date };

export type SignedPut = { url: string; method: "PUT"; headers: Record<string, string> };

export interface StorageDriver {
  readonly name: "r2" | "local";
  signedPutUrl(bucket: Bucket, key: string, opts: { contentType: string; expiresIn?: number }): Promise<SignedPut>;
  signedGetUrl(bucket: Bucket, key: string, opts?: { expiresIn?: number; downloadName?: string }): Promise<string>;
  head(bucket: Bucket, key: string): Promise<ObjectInfo | null>;
  delete(bucket: Bucket, key: string): Promise<void>;
  /** Every object under a key prefix (for the unused-files sweep). */
  list(bucket: Bucket, prefix: string): AsyncIterable<ListedObject>;
  /** Public bucket only: a permanent URL. */
  publicUrl(key: string): string;
}

/** Paid files and slips are only ever handed out for this long (spec §5). */
export const PRIVATE_URL_TTL_SECONDS = 5 * 60;
export const UPLOAD_URL_TTL_SECONDS = 10 * 60;
