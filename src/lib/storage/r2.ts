import "server-only";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  NotFound,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { PRIVATE_URL_TTL_SECONDS, UPLOAD_URL_TTL_SECONDS, type Bucket, type StorageDriver } from "./types";

export type R2Config = {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  publicBucket: string;
  privateBucket: string;
  publicBaseUrl: string;
};

export function r2ConfigFromEnv(): R2Config | null {
  const c = {
    accountId: process.env.R2_ACCOUNT_ID ?? "",
    accessKeyId: process.env.R2_ACCESS_KEY_ID ?? "",
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY ?? "",
    publicBucket: process.env.R2_PUBLIC_BUCKET ?? "",
    privateBucket: process.env.R2_PRIVATE_BUCKET ?? "",
    publicBaseUrl: process.env.R2_PUBLIC_BASE_URL ?? "",
  };
  return Object.values(c).every(Boolean) ? c : null;
}

function encodeKey(key: string) {
  return key.split("/").map(encodeURIComponent).join("/");
}

/** Cloudflare R2 through the S3 API. Browser uploads need bucket CORS (docs/storage.md). */
export function createR2Driver(config: R2Config): StorageDriver {
  const client = new S3Client({
    region: "auto",
    endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey },
  });
  const bucketName = (b: Bucket) => (b === "public" ? config.publicBucket : config.privateBucket);

  return {
    name: "r2",
    async signedPutUrl(bucket, key, { contentType, expiresIn = UPLOAD_URL_TTL_SECONDS }) {
      const url = await getSignedUrl(
        client,
        new PutObjectCommand({ Bucket: bucketName(bucket), Key: key, ContentType: contentType }),
        { expiresIn, signableHeaders: new Set(["content-type"]) },
      );
      return { url, method: "PUT", headers: { "Content-Type": contentType } };
    },
    async signedGetUrl(bucket, key, { expiresIn = PRIVATE_URL_TTL_SECONDS, downloadName } = {}) {
      return getSignedUrl(
        client,
        new GetObjectCommand({
          Bucket: bucketName(bucket),
          Key: key,
          ...(downloadName
            ? { ResponseContentDisposition: `inline; filename*=UTF-8''${encodeURIComponent(downloadName)}` }
            : {}),
        }),
        { expiresIn },
      );
    },
    async head(bucket, key) {
      try {
        const res = await client.send(new HeadObjectCommand({ Bucket: bucketName(bucket), Key: key }));
        return { size: res.ContentLength ?? 0, contentType: res.ContentType ?? null };
      } catch (error) {
        if (error instanceof NotFound || (error as { name?: string }).name === "NotFound") return null;
        throw error;
      }
    },
    async delete(bucket, key) {
      await client.send(new DeleteObjectCommand({ Bucket: bucketName(bucket), Key: key }));
    },
    async *list(bucket, prefix) {
      let token: string | undefined;
      do {
        const page = await client.send(
          new ListObjectsV2Command({ Bucket: bucketName(bucket), Prefix: prefix, ContinuationToken: token }),
        );
        for (const o of page.Contents ?? []) {
          if (o.Key) yield { key: o.Key, size: o.Size ?? 0, lastModified: o.LastModified ?? new Date(0) };
        }
        token = page.IsTruncated ? page.NextContinuationToken : undefined;
      } while (token);
    },
    publicUrl(key) {
      return `${config.publicBaseUrl.replace(/\/$/, "")}/${encodeKey(key)}`;
    },
  };
}
