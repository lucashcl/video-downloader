import { basename } from "node:path";
import { existsSync } from "node:fs";
import { Router } from "express";
import { downloadService } from "./downloadService.js";
import { downloadSchema } from "./donwloadSchema.js";
import { HttpError } from "../../lib/httpError.js";
import { sse } from "../../middleware/sse.js";

export const downloadRoute = Router()

downloadRoute.get("/", async (_req, res) => {
   const downloads = await downloadService.getDownloads()
   res.json(downloads)
})

downloadRoute.post("/", async (req, res) => {
   const { data, success, error } = downloadSchema.safeParse(req.body)
   if (!success) {
      return res.status(400).json({ error: error.message })
   }

   const job = await downloadService.enqueueDownload(data)
   return res.status(202).json(job)
})

downloadRoute.get("/:id", async (req, res) => {
   const { id } = req.params
   const download = await downloadService.getDownloadById(id)
   if (!download) {
      return res.status(404).json({ error: "Download not found" })
   }
   return res.json(download)
})

downloadRoute.get("/:id/sse", sse, async (req, res) => {
   const { id } = req.params
   if (typeof id !== "string") {
      return res.status(400).json({ error: "Invalid download ID" })
   }
   const stream = downloadService.getStream(id)
   if (!stream) {
      return res.status(404).json({ error: "Download not found" })
   }

   for await (const update of stream) {
      res.write(`data: ${JSON.stringify(update)}\n\n`)
   }

   res.on("close", async () => {
      await stream.cancel()
   })
})

downloadRoute.get("/:id/file", async (req, res) => {
   const { id } = req.params
   const download = await downloadService.getDownloadById(id)
   if (!download) {
      return res.status(404).json({ error: "Download not found" })
   }
   if (download.status !== "completed" || !download.outputPath) {
      return res.status(409).json({ error: "Download file is not available yet" })
   }
   if (!existsSync(download.outputPath)) {
      return res.status(404).json({ error: "Download file not found" })
   }

   return res.download(download.outputPath, basename(download.outputPath))
})

downloadRoute.post("/:id/retry", async (req, res) => {
   const { id } = req.params
   try {
      const download = await downloadService.retry(id)
      if (!download) {
         return res.status(404).json({ error: "Download not found" })
      }
      return res.json(download)
   } catch (error) {
      if (error instanceof HttpError) {
         res.status(error.code).json({ error: error.message })
         return
      }
      res.status(500).json({ error: "An unexpected error occurred" })
      console.error(error)
   }
})
