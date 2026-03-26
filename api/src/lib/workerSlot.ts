import type { Worker } from "node:worker_threads"
import type { Job } from "./types/job.js"

export class WorkerSlot<T> {
   worker: Worker
   request: Job<T> | null

   constructor(worker: Worker) {
      this.worker = worker
      this.request = null
   }

   get id() {
      return this.worker.threadId
   }

   asign(request: Job<T>) {
      this.request = request
      this.worker.postMessage(request)
   }

   free() {
      this.request = null
   }

   get isBusy() {
      return this.request !== null
   }

   onMessage(callback: (message: Job<T>) => void) {
      this.worker.on("message", (message: Job<T>) => {
         const data = message as Job<T>
         callback(data)
      })
   }

   offMessage(callback: (message: Job<T>) => void) {
      this.worker.removeListener("message", callback)
   }
}