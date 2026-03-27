import { Router, type NextFunction, type RequestHandler } from "express";
import { downloadService } from "./downloadService.js";
import { downloadSchema } from "./donwloadSchema.js";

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
      res.status(404).json({ error: "Download not found" })
   }
   return res.json(download)
})
