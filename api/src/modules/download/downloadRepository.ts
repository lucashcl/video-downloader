import { ObjectId } from "mongodb";
import { db } from "../../db/mongo.js";
import { Pagination, type Paginated } from "../../lib/pagination.js";
import type { DownloadRequest } from "../../lib/types/downloadRequest.js";
import type { Job } from "../../lib/types/job.js";

type FindAllOptions = {
   page?: number;
   pageSize?: number;
   status?: Job<DownloadRequest>["status"][];
}

export class DownloadRepository {
   private db = db
   private collection = this.db.collection<Omit<Job<DownloadRequest>, "id">>("downloads")
   constructor() {
      this.collection.createIndex({ status: 1 })
      this.collection.createIndex({ "data.url": 1, "data.type": 1 }, { unique: true })
   }
   private mapToJob(doc: Omit<Job<DownloadRequest>, "id"> & { _id: ObjectId }): Job<DownloadRequest> {
      const { _id, outputPath = null, ...rest } = doc
      return {
         id: _id.toString(),
         ...rest,
         outputPath,
      }
   }
   async findAll({
      status,
      page = 1,
      pageSize = 10
   }: FindAllOptions = {}): Promise<Paginated<Job<DownloadRequest>>> {
      const offset = Pagination.offset(page, pageSize)
      const query = status ? { status: { $in: status } } : {}
      const [result, total] = await Promise.all([this.collection.find(query)
         .sort({ createdAt: -1 })
         .skip(offset)
         .limit(pageSize)
         .toArray(), this.collection.countDocuments(query)])
      const data = result.map(doc => this.mapToJob(doc))
      const paginatedItems = Pagination.paginate({ data, page, pageSize, total })
      return paginatedItems
   }

   async create(job: Omit<Job<DownloadRequest>, "id" | "createdAt" | "updatedAt" | "error" | "status" | "progress" | "outputPath">): Promise<Job<DownloadRequest>> {
      const now = new Date()
      const insertJob = {
         ...job,
         error: null,
         outputPath: null,
         status: "pending" as const,
         progress: 0,
         createdAt: now,
         updatedAt: now,
      }
      const result = await this.collection.insertOne({
         _id: new ObjectId(),
         ...insertJob,
      }, { forceServerObjectId: true })
      return {
         id: result.insertedId.toString(),
         ...insertJob
      }
   }

   async update(job: Job<DownloadRequest>): Promise<Job<DownloadRequest>> {
      const { id, ...rest } = job
      const updatedJob = {
         ...rest,
         updatedAt: new Date(),
      }
      const result = await this.collection.updateOne({ _id: new ObjectId(id) }, { $set: updatedJob })
      return {
         id,
         ...updatedJob,
      }
   }

   async findById(id: string): Promise<Job<DownloadRequest> | null> {
      const doc = await this.collection.findOne({ _id: new ObjectId(id) })
      if (!doc) return null
      return this.mapToJob(doc)
   }

   async findByUrlAndType({ url, type }: { url: string, type: DownloadRequest["type"] }): Promise<Job<DownloadRequest> | null> {
      const doc = await this.collection.findOne({ "data.url": url, "data.type": type })
      if (!doc) return null
      return this.mapToJob(doc)
   }

   async remove(id: string): Promise<void> {
      await this.collection.deleteOne({ _id: new ObjectId(id) })
   }
}
