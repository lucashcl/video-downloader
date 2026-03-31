import { Worker } from "node:worker_threads";
import { WorkerPool } from "../../lib/workerPool.js";
import type { DownloadRequest } from "../../lib/types/downloadRequest.js";
import type { Job } from "../../lib/types/job.js";
import { DownloadRepository } from "./downloadRepository.js";
import { env } from "../../lib/env.js";
import { extname } from "node:path";
import { fileURLToPath } from "node:url";
import { HttpError } from "../../lib/httpError.js";

const workerPath = "./downloadWorker" + extname(fileURLToPath(import.meta.url))

class DownloadService {
   private repository = new DownloadRepository()
   private wokerPool = new WorkerPool<DownloadRequest>({
      size: 3,
      factory: () => new Worker(new URL(workerPath, import.meta.url), { workerData: { DOWNLOADS_DIR: env.DOWNLOADS_DIR } })
   })

   constructor() {
      this.wokerPool.onMessage(async (download) => {
         await this.repository.update(download)
      })

      this.resumePendingDownloads()
   }

   private async resumePendingDownloads() {
      const pendingDownloads = await this.repository.findAll({ status: ["pending", "progress"], pageSize: 100 })
      pendingDownloads.data.forEach(download => {
         this.wokerPool.enqueueWork(download)
      })
   }

   async enqueueDownload(download: DownloadRequest) {
      // ensure idempotency
      const existingJob = await this.repository.findByUrlAndType(download)
      if (existingJob) {
         return existingJob
      }

      const createdJob = await this.repository.create({
         data: download
      })
      this.wokerPool.enqueueWork(createdJob)
      return createdJob
   }

   async retry(id: string) {
      const download = await this.repository.findById(id)
      if (!download) {
         return null
      }
      if (download.status !== "failed") {
         throw new HttpError({ message: "Only failed downloads can be retried", code: 400 })
      }
      const resetDownload = await this.repository.update({
         ...download,
         status: "pending",
         progress: 0,
         outputPath: null,
      })
      this.wokerPool.enqueueWork(resetDownload)
      return resetDownload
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
