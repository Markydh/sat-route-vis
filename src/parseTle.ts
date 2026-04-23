// 读取 TLE 数据并解析成 SatRecord 数组
import type { SatRecord } from "./types";

export function parseTle(text: string): SatRecord[] {
  const lines = text
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);

  const sats: SatRecord[] = [];
  const startIndex = /^\d+\s+\d+$/.test(lines[0] ?? "") ? 1 : 0;

  for (let i = startIndex; i + 2 < lines.length; i += 3) {
    const name = lines[i];
    const line1 = lines[i + 1];
    const line2 = lines[i + 2];

    const match = name.match(/(\d+)$/);
    const id = match ? Number(match[1]) : sats.length;

    sats.push({ id, name, line1, line2 });
  }

  return sats;
}
