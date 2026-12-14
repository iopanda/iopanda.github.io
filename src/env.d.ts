/// <reference types="vite/client" />

/** 由 vite.config.ts 的 define 注入 */
declare const __GIT_SHA__: string;

declare module 'virtual:posts-meta' {
  export const postMeta: Record<string, { data: Record<string, string | string[] | boolean>; readingMinutes: number }>;
}
