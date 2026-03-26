import { Worker } from "node:worker_threads";
import { WorkerPool } from "@/lib/workerPool.js";
import type { DownloadRequest } from "@/lib/types/downloadRequest.js";
import type { Job } from "@/lib/types/job.js";
import { DownloadRepository } from "./downloadRepository.js";
import { env } from "../../lib/env.js";

class DownloadService {
   private repository = new DownloadRepository()
   private wokerPool = new WorkerPool<DownloadRequest>({
      size: 3,
      factory: () => new Worker(new URL("./downloadWorker.ts", import.meta.url), { workerData: { DOWNLOADS_DIR: env.DOWNLOADS_DIR } })
   })

   constructor() {
      this.wokerPool.onMessage((message) => {

         this.repository.save(message)
      })
   }

   enqueueDownload(download: DownloadRequest) {
      const job: Job<DownloadRequest> = {
         id: crypto.randomUUID(),
         data: download,
         status: "pending",
         progress: 0,
         error: null,
         createdAt: new Date(),
         updatedAt: new Date(),
      }
      this.wokerPool.enqueueWork(job)
      return job
   }

   getDownloads(options: Parameters<DownloadRepository["findAll"]>[0] = {}) {
      return this.repository.findAll(options)
   }

   getDownloadById(id: string) {
      return this.repository.findById(id)
   }

   getStream(id: string) {
      let callback: ((message: Job<DownloadRequest>) => void) | null = null
      return new ReadableStream<Job<DownloadRequest>>({
         start: (controller) => {
            callback = async (message) => {
               const download = await this.repository.findById(message.id)
               if (!download) {
                  controller.close()
                  return
               }

               if (download.status === "completed" || download.status === "failed") {
                  controller.enqueue(download)
                  controller.close()
                  return
               }

               if (message.id !== id) {
                  return
               }

               controller.enqueue(message)
               if (message.status === "completed" || message.status === "failed") {
                  controller.close()
               }
            }
            this.wokerPool.onMessage(callback)
         },
         cancel: () => {
            if (callback) {
               this.wokerPool.offMessage(callback)
            }
         }
      })
   }
}

export const downloadService = new DownloadService()