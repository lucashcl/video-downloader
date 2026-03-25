export type Paginated<T> = {
   data: T[]
   total: number;
   page: number;
   pageSize: number;
   hasNextPage: boolean;
}

export class Pagination {
   static offset(page: number, pageSize: number): number {
      return (page - 1) * pageSize;
   }

   static paginate<T>({ data, page, pageSize, total }: { data: T[]; page: number; pageSize: number; total: number }): Paginated<T> {
      const offset = this.offset(page, pageSize);
      const items = data.slice(offset, offset + pageSize);
      const hasNextPage = offset + items.length < total;

      return {
         data: items,
         total,
         page,
         pageSize,
         hasNextPage
      };
   }
}