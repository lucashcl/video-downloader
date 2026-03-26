import z from "zod";

export const downloadSchema = z.object({
   url: z.url(),
   type: z.enum(["video", "audio"]).default("video"),
})