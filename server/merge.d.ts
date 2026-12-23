export interface Copy<T> { items: Record<string, T>; gone: Record<string, string> }
export function merge<T extends { id: string; at: string; edited?: string }>(a: Copy<T>, b: Copy<T>): Copy<T>;
