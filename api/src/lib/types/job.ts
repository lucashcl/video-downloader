export type Job<T> = {
   id: string;
   data: T;
   status: "pending" | "progress" | "completed" | "cancelled" | "failed";
   progress: number;
   error: string | null;
   createdAt: Date;
   updatedAt: Date;
}
