import { type RequestHandler } from "express"
import { env } from "../lib/env.js"

export const auth: RequestHandler = (req, res, next) => {
   const apiKey = req.headers["x-api-key"]
   if (!apiKey) {
      return res.status(400).json({ error: "API key is required" })
   }
   if (apiKey !== env.API_KEY) {
      return res.status(401).json({ error: "Unauthorized" })
   }

   next()
}