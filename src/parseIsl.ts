// 读取 ISL 数据并解析成 IslEdge 数组
import type { IslEdge } from "./types";

export function parseIsl(text: string): IslEdge[] {
  return text
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((line) => {
      const [a, b] = line.split(/\s+/).map(Number);
      return { a, b };
    })
    .filter((e) => Number.isFinite(e.a) && Number.isFinite(e.b));
}
