import { ExternalServiceError } from "../../core/errors";
import type { Db } from "../../infra/supabase";

export type Bucket = "pro-documents" | "job-photos" | "avatars";

/** Private-bucket access through short-lived signed URLs. */
export class StorageService {
  constructor(private readonly db: Db) {}
  async createUploadUrl(bucket: Bucket, path: string): Promise<{ path: string; signedUrl: string; token: string }> {
    const { data, error } = await this.db.storage.from(bucket).createSignedUploadUrl(path);
    if (error || !data) throw new ExternalServiceError("Could not create an upload link.", error);
    return { path: data.path, signedUrl: data.signedUrl, token: data.token };
  }
  async createViewUrl(bucket: Bucket, path: string, expiresInSeconds = 900): Promise<string | null> {
    const { data, error } = await this.db.storage.from(bucket).createSignedUrl(path, expiresInSeconds);
    if (error) return null;
    return data.signedUrl;
  }
  /** Ensures a client-supplied path belongs to the caller's folder. */
  ownsPath(userId: string, path: string): boolean {
    return path.startsWith(`${userId}/`) && !path.includes("..");
  }
}
