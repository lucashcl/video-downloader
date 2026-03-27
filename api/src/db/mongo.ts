import { MongoClient } from "mongodb"
import { env } from "../lib/env.js"

export const client = new MongoClient(env.DATABASE_URL)

export const db = client.db()

client
   .connect()
   .then(() => console.log("Connected to MongoDB"))
   .catch((err) => {
      console.error("Failed to connect to MongoDB", err)
      process.exit(1)
   })
