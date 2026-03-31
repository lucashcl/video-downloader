import { type FormatOptions, type QualityOptions, type VideoProgress, YtDlp } from "ytdlp-nodejs"
import { parentPort, threadId, workerData } from "node:worker_threads"
import type { DownloadRequest } from "../../lib/types/downloadRequest.js"
import type { Job } from "../../lib/types/job.js"

const ytdlp = new YtDlp()

const { DOWNLOADS_DIR } = workerData

function log(id: string, message: string, level: "info" | "error" = "info") {
   const threadLabel = `\x1b[36m[Thread ${threadId}]\x1b[0m`
   const idLabel = `\x1b[33m[${id}]\x1b[0m`
   const messageColor = level === "error" ? "\x1b[31m" : "\x1b[32m"
   const messageLabel = `${messageColor}${message}\x1b[0m`
   const formattedMessage = `${threadLabel} ${idLabel} ${messageLabel}`

   if (level === "error") {
      console.error(formattedMessage)
      return
   }

   console.log(formattedMessage)
}

const options = {
   "video": {
      mergeOutputFormat: "mp4",
      remuxVideo: "mp4",
      formatSort: ["vcodec:h264", "lang", "quality", "res", "fps", "hdr:12", "acodec:aac"]
   },
   "audio": {
      format: "ba[acodec^=aac]/ba[acodec^=mp4a.40.]/ba/b",
      extractAudio: true,
      audioFormat: "mp3"
   }
} as {
   "video": FormatOptions<keyof QualityOptions>,
   "audio": FormatOptions<keyof QualityOptions>
}

function throttle<T extends (...args: any[]) => void>(fn: T, delay: number): T {
   let lastCall = 0
   return function (...args: Parameters<T>) {
      const now = Date.now()
      if (now - lastCall >= delay) {
         lastCall = now
         fn(...args)
      }
   } as T
}

function handleProgress(progress: VideoProgress, request: Job<DownloadRequest>) {
   const percentage = progress.percentage ?? 0
   const roundedPercentage = Math.floor(percentage)

   log(request.id, `Download progress: ${roundedPercentage}%`)
   parentPort?.postMessage({
      ...request,
      status: "progress",
      progress: percentage,
   })
}

parentPort?.on("message", async (event: Job<DownloadRequest>) => {
   let downloadRequest = event as Job<DownloadRequest>
   log(downloadRequest.id, `Received download request: ${downloadRequest.data.url} (${downloadRequest.data.type})`)
   parentPort?.postMessage({
      ...downloadRequest,
      status: "pending",
      progress: 0,
   })
   try {
      // use getFileAsync to upload to S3
      log(downloadRequest.id, "Starting download")
      const result = await ytdlp.downloadAsync(downloadRequest.data.url, {
         ...options[downloadRequest.data.type],
         noPlaylist: true,
         concurrentFragments: 4,
         output: `${DOWNLOADS_DIR}/%(title)s.%(ext)s`,
         onProgress: throttle((progress) => handleProgress(progress, downloadRequest), 1000)
      })
      const outputPath = result.filePaths[0]
      if (!outputPath) {
         log(downloadRequest.id, "Download completed without an output file path", "error")
         parentPort?.postMessage({
            ...downloadRequest,
            status: "failed",
            error: "Download completed but no output file path was provided",
            outputPath: null,
         })
         return
      }
      log(downloadRequest.id, "Download completed")
      parentPort?.postMessage({
         ...downloadRequest,
         status: "completed",
         progress: 100,
         outputPath,
      })
   } catch (error) {
      log(downloadRequest.id, "Error processing job", "error")
      console.error(error)
      parentPort?.postMessage({
         ...downloadRequest,
         status: "failed",
         error: error instanceof Error ? error.message : String(error),
         outputPath: null,
      })
   }
})


