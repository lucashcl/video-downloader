import type { Worker } from "node:worker_threads"
import type { Job } from "./types/job.js"

export class WorkerSlot {
   worker: Worker
   request: Job | null

   constructor(worker: Worker) {
      this.worker = worker
      this.request = null
   }

   get id() {
      return this.worker.threadId
   }

   asign(request: Job) {
      this.request = request
      this.worker.postMessage(request)
   }

   free() {
      this.request = null
   }

   get isBusy() {
      return this.request !== null
   }

   onMessage(callback: (message: Job) => void) {
      this.worker.on("message", (message: Job) => {
         const data = message as Job
         callback(data)
      })
   }

   offMessage(callback: (message: Job) => void) {
      this.worker.removeListener("message", callback)
   }
}
