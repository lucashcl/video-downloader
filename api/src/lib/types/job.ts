import type { DownloadRequest } from "./downloadRequest.js"

export type Job = DownloadRequest & {
   id: string;
   status: "pending" | "progress" | "completed" | "cancelled" | "failed";
   progress: number;
   error: string | null;
   outputPath: string | null;
   createdAt: Date;
   updatedAt: Date;
}
