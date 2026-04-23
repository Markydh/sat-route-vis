import type { IslEdge } from "./types";

export function buildGraph(edges: IslEdge[]): Map<number, number[]> {
  const g = new Map<number, number[]>();

  for (const { a, b } of edges) {
    if (!g.has(a)) g.set(a, []);
    if (!g.has(b)) g.set(b, []);
    g.get(a)!.push(b);
    g.get(b)!.push(a);
  }

  return g;
}

// 最短路径算法，返回从 src 到 dst 的路径
export function shortestPath(
  graph: Map<number, number[]>,
  src: number,
  dst: number
): number[] {
  const queue: number[] = [src];
  const prev = new Map<number, number | null>();
  prev.set(src, null);

  while (queue.length > 0) {
    const u = queue.shift()!;
    if (u === dst) break;

    for (const v of graph.get(u) ?? []) {
      if (!prev.has(v)) {
        prev.set(v, u);
        queue.push(v);
      }
    }
  }

  if (!prev.has(dst)) return [];

  const path: number[] = [];
  let cur: number | null = dst;

  while (cur !== null) {
    path.push(cur);
    cur = prev.get(cur) ?? null;
  }

  path.reverse();
  return path;
}
