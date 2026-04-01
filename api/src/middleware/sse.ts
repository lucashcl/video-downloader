import type { RequestHandler, Response, Request, NextFunction } from "express"

export const sse: RequestHandler = (req: Request, res: Response, next: NextFunction) => {
   res.setHeader("Content-Type", "text/event-stream")
   res.setHeader("Cache-Control", "no-cache")
   res.setHeader("Connection", "keep-alive")
   res.flushHeaders()
   next()
}