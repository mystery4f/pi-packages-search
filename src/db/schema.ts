import type { DatabaseDriver } from "./driver";

export function initSchema(db: DatabaseDriver): void {
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA busy_timeout = 5000;");

  db.exec(`
    CREATE TABLE IF NOT EXISTS packages (
      id                  INTEGER PRIMARY KEY,
      name                TEXT UNIQUE NOT NULL,
      description         TEXT,
      readme              TEXT,
      types               TEXT,
      author              TEXT,
      version             TEXT,
      license             TEXT,
      size                TEXT,
      dependencies_count  INTEGER,
      downloads_monthly   INTEGER,
      downloads_weekly    INTEGER,
      published_at        TEXT,
      updated_at          TEXT,
      install_cmd         TEXT,
      npm_url             TEXT,
      repo_url            TEXT,
      detail_url          TEXT,
      manifest            TEXT,
      archived            INTEGER DEFAULT 0,
      crawled_at          TEXT,
      detail_source       TEXT,
      keywords            TEXT
    );
  `);
  db.exec("CREATE INDEX IF NOT EXISTS idx_packages_types ON packages(types);");
  db.exec("CREATE INDEX IF NOT EXISTS idx_packages_downloads ON packages(downloads_monthly DESC);");

  db.exec(`
    CREATE VIRTUAL TABLE IF NOT EXISTS packages_fts USING fts5(
      name, description, readme, types, manifest_tools, keywords,
      content='packages',
      content_rowid='id',
      tokenize = 'unicode61 remove_diacritics 2'
    );
  `);

  // ── 轻量迁移：为老库补列（CREATE TABLE IF NOT EXISTS 不会更新既有表结构）──
  addColumnIfNotExists(db, "packages", "detail_source", "TEXT");
  addColumnIfNotExists(db, "packages", "desc_attempted", "INTEGER DEFAULT 0");
  addColumnIfNotExists(db, "packages", "keywords", "TEXT");
  rebuildFtsMissingKeywords(db);
}

/** 只接受普通 SQL 标识符（表名/列名无法参数绑定） */
const IDENT = /^[A-Za-z_][A-Za-z0-9_]*$/;
/** 仅当列不存在时 ALTER TABLE ADD COLUMN（SQLite 不支持 ADD COLUMN IF NOT EXISTS）*/
function addColumnIfNotExists(db: DatabaseDriver, table: string, column: string, definition: string): void {
  // 表名/列名是标识符不能绑定参数，只接受字面量形式，杜绝拼串注入。
  if (!IDENT.test(table) || !IDENT.test(column)) throw new Error(`非法标识符: ${table}.${column}`);
  // 表名走 IDENT 白名单，无外部输入；DDL 标识符无法参数绑定
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]; // pi-lens-ignore: sql-injection -- 已校验 IDENT
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition};`); // pi-lens-ignore: sql-injection -- 已校验 IDENT，definition 为代码内字面量
  }
}

/** FTS5 虚拟表不支持 ALTER：老库缺 keywords 列就重建并回填索引 */
function rebuildFtsMissingKeywords(db: DatabaseDriver): void {
  const cols = db.prepare("PRAGMA table_info(packages_fts)").all() as { name: string }[];
  if (cols.some((c) => c.name === "keywords")) return;
  db.exec("DROP TABLE IF EXISTS packages_fts;");
  db.exec(`
    CREATE VIRTUAL TABLE packages_fts USING fts5(
      name, description, readme, types, manifest_tools, keywords,
      content='packages',
      content_rowid='id',
      tokenize = 'unicode61 remove_diacritics 2'
    );
  `);
  // 'rebuild' 会按 FTS 列名回读 content 表，manifest_tools 在主表不存在 → 报错；显式重灌。
  db.exec(`
    INSERT INTO packages_fts(rowid, name, description, readme, types, manifest_tools, keywords)
    SELECT id, name, description, readme, types, manifest, keywords FROM packages;
  `);
}
