/**
 * 爬取日志行 → 输入框上方那一行进度文本。
 * 只做纯字符串转换，不碰 ui，便于单测。
 */

const BAR_CELLS = 10;

/** 10 格进度条：▕████░░░░░░▏ */
export function bar(done: number, total: number): string {
  const ratio = total > 0 ? done / total : 0;
  const filled = Math.min(BAR_CELLS, Math.max(0, Math.round(ratio * BAR_CELLS)));
  return `▕${"█".repeat(filled)}${"░".repeat(BAR_CELLS - filled)}▏`;
}

/** 280 → "4m40s"，0/非法值 → "0s" */
export function fmtEta(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "0s";
  const s = Math.round(seconds);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m${s % 60}s`;
  return `${Math.floor(m / 60)}h${m % 60}m`;
}

/** 返回 null 表示这行不上屏（噪音日志） */
export function formatProgress(raw: string): string | null {
  const line = raw.replace(/\r/g, "").trim();
  if (!line) return null;

  // 详情页：42% 420/1000  2.1/s  ←280s  失败3
  const detail = /^(\d+)%\s+(\d+)\/(\d+)\s+([\d.]+)\/s\s+←(\d+)s\s+失败(\d+)$/.exec(line);
  if (detail) {
    const [, pct, done, total, speed, eta, failed] = detail;
    const tail = Number(failed) > 0 ? ` · 失败 ${failed}` : "";
    return `🌐 详情 ${bar(Number(done), Number(total))} ${pct}% ${done}/${total} · ${speed}/s · 剩余 ${fmtEta(Number(eta))}${tail}`;
  }

  // 列表页：列表页 12/60  (620 包)
  const pages = /^列表页\s+(\d+)\/(\d+)\s+\((\d+)\s*包\)/.exec(line);
  if (pages) return `📋 列表 ${bar(Number(pages[1]), Number(pages[2]))} ${pages[1]}/${pages[2]} 页 · ${pages[3]} 包`;

  // 列表规模：发现 640 个包，共 32 页
  const found = /^发现\s+(\d+)\s+个包，共\s+(\d+)\s+页/.exec(line);
  if (found) return `📋 列表：${found[1]} 个包 · ${found[2]} 页`;

  // 增量对比：🔍 阶段 B: 增量对比 — 新增 12 / 更新 3 / 消失 0，需爬 420 个详情页
  const diff = /增量对比\s*—\s*新增\s*(\d+)\s*\/\s*更新\s*(\d+)\s*\/\s*消失\s*(\d+)，需爬\s*(\d+)\s*个/.exec(line);
  if (diff) return `🔍 增量对比：新增 ${diff[1]} / 更新 ${diff[2]}，需爬 ${diff[4]} 个`;

  // 本轮规模
  const retryNeed = /^需补漏\s+(\d+)\s+个包/.exec(line);
  if (retryNeed) return `🔧 补漏：${retryNeed[1]} 个包`;
  const retryInline = /^🔄\s*补漏:\s*(\d+)\s*个包/.exec(line);
  if (retryInline) return `🔄 补漏：${retryInline[1]} 个包重试`;
  const descNeed = /^需补描述\s+(\d+)\s+个包/.exec(line);
  if (descNeed) return `📝 补描述：${descNeed[1]} 个包`;
  const descInline = /^📝\s*补描述:\s*(\d+)\s*个包/.exec(line);
  if (descInline) return `📝 补描述：${descInline[1]} 个包`;

  // 阶段头：第一帧还没拿到数字时的占位
  if (line.startsWith("📋 阶段 A")) return "📋 列表：扫描中…";
  if (line.startsWith("🌐 阶段 C")) return "🌐 详情：准备中…";
  if (line.startsWith("🔧 补漏模式")) return "🔧 补漏：定位中…";
  if (line.startsWith("🔧 补描述模式")) return "📝 补描述：定位中…";
  if (line.startsWith("🔧 全量模式")) return "🔧 全量：准备中…";
  if (line.startsWith("✨")) return line;

  return null;
}
