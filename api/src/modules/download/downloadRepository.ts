import { ObjectId } from "mongodb";
import { db } from "../../db/mongo.js";
import { Pagination, type Paginated } from "../../lib/pagination.js";
import type { DownloadRequest } from "../../lib/types/downloadRequest.js";
import type { Job } from "../../lib/types/job.js";

type FindAllOptions = {
   page?: number;
   pageSize?: number;
   status?: Job["status"][];
}

export class DownloadRepository {
   private db = db
   private collection = this.db.collection<Omit<Job, "id">>("downloads")
   constructor() {
      this.collection.createIndex({ status: 1 })
      this.collection.createIndex({ url: 1, type: 1 }, { unique: true })
   }
   private mapToJob(doc: Omit<Job, "id"> & { _id: ObjectId }): Job {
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
   }: FindAllOptions = {}): Promise<Paginated<Job>> {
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

   async create(job: Omit<Job, "id" | "createdAt" | "updatedAt" | "error" | "status" | "progress" | "outputPath">): Promise<Job> {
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

   async update(job: Job): Promise<Job> {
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

   async findById(id: string): Promise<Job | null> {
      const doc = await this.collection.findOne({ _id: new ObjectId(id) })
      if (!doc) return null
      return this.mapToJob(doc)
   }

   async findByUrlAndType({ url, type }: { url: string, type: DownloadRequest["type"] }): Promise<Job | null> {
      const doc = await this.collection.findOne({ url, type })
      if (!doc) return null
      return this.mapToJob(doc)
   }

   async remove(id: string): Promise<void> {
      await this.collection.deleteOne({ _id: new ObjectId(id) })
   }
}
