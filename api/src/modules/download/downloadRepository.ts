import { Pagination, type Paginated } from "../../lib/pagination.js";
import type { DownloadRequest } from "../../lib/types/downloadRequest.js";
import type { Job } from "../../lib/types/job.js";

type FindAllOptions = {
   page?: number;
   pageSize?: number;
   status?: Job<DownloadRequest>["status"][];
}

type JobUpsert<T> = Partial<Omit<Job<T>, "id" | "createdAt" | "updatedAt">> & Pick<Job<T>, "id">

export class DownloadRepository {
   private data: Map<string, Job<DownloadRequest>> = new Map()

   async findAll({
      status,
      page = 1,
      pageSize = 10
   }: FindAllOptions = {}): Promise<Paginated<Job<DownloadRequest>>> {
      let items = Array.from(this.data.values())
      if (status) {
         items = items.filter(item => status.includes(item.status))
      }
      const total = items.length
      const offset = Pagination.offset(page, pageSize)
      const paginatedItems = Pagination.paginate({ data: items.slice(offset, offset + pageSize), page, pageSize, total })
      return paginatedItems
   }

   async save(job: JobUpsert<DownloadRequest>): Promise<Job<DownloadRequest>> {
      const existing = this.data.get(job.id)
      const updated: Job<DownloadRequest> = {
         ...existing,
         ...job,
         updatedAt: new Date(),
      } as Job<DownloadRequest>
      this.data.set(job.id, updated)
      return updated
   }

   async findById(id: string): Promise<Job<DownloadRequest> | null> {
      const job = this.data.get(id)
      return job ?? null
   }

   async remove(id: string): Promise<void> {
      this.data.delete(id)
   }
}