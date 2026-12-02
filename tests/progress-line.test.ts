import { describe, test, expect } from "bun:test";
import { bar, fmtEta, formatProgress } from "../src/extension/progress-line";

describe("progress-line 进度条", () => {
  test("按比例填充格子", () => {
    expect(bar(0, 100)).toBe("▕░░░░░░░░░░▏");
    expect(bar(42, 100)).toBe("▕████░░░░░░▏");
    expect(bar(100, 100)).toBe("▕██████████▏");
  });
  test("total 为 0 不留半格", () => {
    expect(bar(3, 0)).toBe("▕░░░░░░░░░░▏");
  });
});

describe("progress-line 剩余时间", () => {
  test("分秒换算", () => {
    expect(fmtEta(45)).toBe("45s");
    expect(fmtEta(280)).toBe("4m40s");
    expect(fmtEta(3700)).toBe("1h1m");
    expect(fmtEta(0)).toBe("0s");
  });
});

describe("progress-line 日志转换", () => {
  test("详情页进度（crawler 原样输出带 \\r 与尾随空格）", () => {
    expect(formatProgress("\r   42% 420/1000  2.1/s  ←280s  失败3    \r"))
      .toBe("🌐 详情 ▕████░░░░░░▏ 42% 420/1000 · 2.1/s · 剩余 4m40s · 失败 3");
  });
  test("无失败时不显示失败段", () => {
    expect(formatProgress("   100% 8/8  0.5/s  ←0s  失败0    \r"))
      .toBe("🌐 详情 ▕██████████▏ 100% 8/8 · 0.5/s · 剩余 0s");
  });
  test("列表页进度", () => {
    expect(formatProgress("\r   列表页 12/60  (620 包)      \r"))
      .toBe("📋 列表 ▕██░░░░░░░░▏ 12/60 页 · 620 包");
  });
  test("列表规模", () => {
    expect(formatProgress("   发现 640 个包，共 32 页\n"))
      .toBe("📋 列表：640 个包 · 32 页");
  });
  test("增量对比", () => {
    expect(formatProgress("🔍 阶段 B: 增量对比 — 新增 12 / 更新 3 / 消失 1，需爬 15 个详情页\n"))
      .toBe("🔍 增量对比：新增 12 / 更新 3，需爬 15 个");
  });
  test("补漏与补描述的待爬数量", () => {
    expect(formatProgress("   需补漏 8 个包\n")).toBe("🔧 补漏：8 个包");
    expect(formatProgress("   🔄 补漏: 3 个包上次失败/缺失，本次重试\n")).toBe("🔄 补漏：3 个包重试");
    expect(formatProgress("   需补描述 12 个包\n")).toBe("📝 补描述：12 个包");
    expect(formatProgress("   📝 补描述: 5 个包描述为空，本次一并补齐\n")).toBe("📝 补描述：5 个包");
  });
  test("阶段头占位", () => {
    expect(formatProgress("📋 阶段 A: 爬取列表页...\n")).toBe("📋 列表：扫描中…");
    expect(formatProgress("🌐 阶段 C: 爬取详情页 (并发 8)...\n")).toBe("🌐 详情：准备中…");
    expect(formatProgress("🔧 补漏模式：仅重试失败/缺失的包\n")).toBe("🔧 补漏：定位中…");
    expect(formatProgress("✨ 无需更新，所有包已是最新\n")).toBe("✨ 无需更新，所有包已是最新");
  });
  test("噪音日志不上屏", () => {
    expect(formatProgress("\n")).toBeNull();
    expect(formatProgress("🛑 已中止，保存已完成的部分...\n")).toBeNull();
    expect(formatProgress("   定位到 3 个待爬包\n")).toBeNull();
  });
});
