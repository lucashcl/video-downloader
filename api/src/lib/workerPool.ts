import type { Worker } from "node:worker_threads"
import type { Job } from "./types/job.js"
import { WorkerSlot } from "./workerSlot.js"

type WorkerOptions = {
   factory: (id: string) => Worker,
   size: number
}

export class WorkerPool {
   private queue: Job[] = []
   private pool: WorkerSlot[]
   constructor({ factory, size }: WorkerOptions) {
      this.pool = Array.from(
         { length: size }, (_, index) => {
            const id = `worker-${index + 1}`
            const worker = factory(id)
            return new WorkerSlot(worker)
         }
      )
      // Listen for download request updates from the worker and free up the worker slot when a request is completed or failed
      this.pool.forEach(slot => {
         slot.onMessage((message) => {
            if (message.status === "completed" || message.status === "failed") {
               slot.free()
               this.dispatch()
            }
         })
      })
   }

   get size() {
      return this.pool.length
   }

   get activeWorkers() {
      return this.pool.filter(w => w.isBusy).length
   }

   get pendingWork() {
      return this.queue.length
   }

   enqueueWork(request: Job) {
      const availableWorker = this.getAvailableWorkerSlot()
      if (availableWorker) {
         availableWorker.asign(request)
         return
      }
      this.queue.push(request)
   }

   private getAvailableWorkerSlot(): WorkerSlot | null {
      return this.pool.find(w => !w.isBusy) ?? null
   }

   private dispatch() {
      while (this.queue.length > 0) {
         const slot = this.getAvailableWorkerSlot()
         if (!slot) return

         const request = this.queue.shift()
         if (!request) return
         slot.asign(request)
      }
   }

   onStatus(status: Job["status"], callback: (message: Job) => void) {
      this.pool.forEach(slot => {
         slot.onMessage((message) => {
            if (message.status === status) {
               callback(message)
            }
         })
      })
   }

   onMessage(callback: (message: Job) => void) {
      this.pool.forEach((slot) => {
         slot.onMessage(callback)
      })
   }

   offMessage(callback: (message: Job) => void) {
      this.pool.forEach((slot) => {
         slot.offMessage(callback)
      })
   }
}
