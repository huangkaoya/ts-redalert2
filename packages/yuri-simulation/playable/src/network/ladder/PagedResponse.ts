export interface PagedResponse<T> {
  results: T[];
  total?: number;
  start?: number;
  count?: number;
}
