import z from "zod"

export const env = z.object({
   PORT: z.string().default("3000")
      .transform(value => Number.parseInt(value))
      .refine(value => !Number.isNaN(value)),
   NODE_ENV: z.enum(["development", "production"]).default("development"),
   DOWNLOADS_DIR: z.string().default("~/downloads"),
   DATABASE_URL: z.string(),
   API_KEY: z.string(),
}).parse({
   PORT: process.env.PORT,
   NODE_ENV: process.env.NODE_ENV,
   DOWNLOADS_DIR: process.env.DOWNLOADS_DIR,
   DATABASE_URL: process.env.DATABASE_URL,
   API_KEY: process.env.API_KEY,
})
