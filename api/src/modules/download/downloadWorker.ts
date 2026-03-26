import { type FormatOptions, type QualityOptions, type VideoProgress, YtDlp } from "ytdlp-nodejs"
import { parentPort, threadId, workerData } from "node:worker_threads"
import type { DownloadRequest } from "@/lib/types/downloadRequest.js"
import type { Job } from "@/lib/types/job.js"

const ytdlp = new YtDlp()

const { DOWNLOADS_DIR } = workerData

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

function handleProgress(progress: VideoProgress, request: Job<DownloadRequest>) {
   const percentage = progress.percentage ?? 0
   const roundedPercentage = Math.floor(percentage)
   // console.log(`[${threadId}] Download progress: ${roundedPercentage}%`)
   console.log(`\x1b[36m[Thread ${threadId}]\x1b[0m \x1b[32mDownload progress\x1b[0m for job \x1b[33m${request.id}\x1b[0m: \x1b[34m${roundedPercentage}%\x1b[0m`)
   parentPort?.postMessage({
      ...request,
      status: "progress",
      progress: percentage,
   })
}

parentPort?.on("message", async (event: Job<DownloadRequest>) => {
   let downloadRequest = event as Job<DownloadRequest>
   console.log(`\x1b[36m[Thread ${threadId}]\x1b[0m \x1b[32mReceived download request\x1b[0m: \x1b[33m${downloadRequest.data.url}\x1b[0m (\x1b[34m${downloadRequest.data.type}\x1b[0m)`)
   parentPort?.postMessage({
      ...downloadRequest,
      status: "pending",
      progress: 0,
   })
   try {
      // use getFileAsync to upload to S3
      console.log(`\x1b[36m[Thread ${threadId}]\x1b[0m \x1b[32mStarting download\x1b[0m for job \x1b[33m${downloadRequest.id}\x1b[0m`)
      await ytdlp.downloadAsync(downloadRequest.data.url, {
         ...options[downloadRequest.data.type],
         concurrentFragments: 4,
         output: `${DOWNLOADS_DIR}/%(title)s.%(ext)s`,
         onProgress: (progress) => handleProgress(progress, downloadRequest)
      })
      console.log(`\x1b[36m[Thread ${threadId}]\x1b[0m \x1b[32mDownload completed\x1b[0m for job \x1b[33m${downloadRequest.id}\x1b[0m`)
      parentPort?.postMessage({
         ...downloadRequest,
         status: "completed",
         progress: 100,
      })

      console.log(`\x1b[36m[Thread ${threadId}]\x1b[0m \x1b[32mUpload completed\x1b[0m for job \x1b[33m${downloadRequest.id}\x1b[0m`)
   } catch (error) {
      console.error(`\x1b[36m[Thread ${threadId}]\x1b[0m \x1b[31mError processing job ${downloadRequest.id}\x1b[0m`)
      console.error(error)
      parentPort?.postMessage({
         ...downloadRequest,
         status: "failed",
         error: error instanceof Error ? error.message : String(error),
      })
   }
})


