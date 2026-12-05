// NEXT_PUBLIC_* 必须在前端源码里以字面量出现，Next 才会在构建时内联。
export const BFF_URL = process.env.NEXT_PUBLIC_BFF_URL ?? "http://127.0.0.1:4000"
