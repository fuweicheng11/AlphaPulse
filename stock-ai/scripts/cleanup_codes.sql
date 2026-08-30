-- ════════════════════════════════════════════════════════════════
-- cleanup_codes.sql —— 一次性把所有股票表的 code 列规范成 6 位字符串
-- ════════════════════════════════════════════════════════════════
-- 背景：stock_list / stock_daily 等表里深市股票 code 被存成裸数字
--       （'1'/'858'/'2001'）丢了前导 0，造成前端按 '000001' 永远查不到。
-- 处理：在所有相关表上用 LPAD(code, 6, '0') 补齐前导零。
-- 注意：
--   1. 跑之前先 mysqldump 一次（agri_ai 全库），保留 rollback 余地
--   2. 跑完后可以把 main.py 里的 candidates 双查兼容逻辑拆掉
--   3. 如果表里 code 列有 INDEX，UPDATE 时 InnoDB 会重建索引，OK
--   4. 如果 code 列是 INT 类型而不是 VARCHAR，需要先 ALTER COLUMN 改类型
--
-- 跑法：mysql -h 192.168.56.101 -u agri -p agri_ai < cleanup_codes.sql
-- ════════════════════════════════════════════════════════════════

USE agri_ai;

-- ──────────────────────────────────────────────────────────────
-- Step 0. 诊断（先打印每张表的脏行数，看到底有多少要改）
-- ──────────────────────────────────────────────────────────────
SELECT 'stock_list dirty rows' AS metric, COUNT(*) AS cnt
FROM stock_list WHERE LENGTH(code) < 6;

SELECT 'stock_daily dirty rows' AS metric, COUNT(*) AS cnt
FROM stock_daily WHERE LENGTH(code) < 6;

SELECT 'stock_feature dirty rows' AS metric, COUNT(*) AS cnt
FROM stock_feature WHERE LENGTH(code) < 6;

SELECT 'stock_predict dirty rows' AS metric, COUNT(*) AS cnt
FROM stock_predict WHERE LENGTH(code) < 6;

-- 若你的库还有 stock_report 表（带 code）：
SELECT 'stock_report dirty rows' AS metric, COUNT(*) AS cnt
FROM stock_report WHERE LENGTH(code) < 6;

-- ──────────────────────────────────────────────────────────────
-- Step 1. 如果 code 列类型是 INT，先改成 VARCHAR(10)
-- ──────────────────────────────────────────────────────────────
-- 通过 information_schema 看下，再决定是否取消注释下面这几行：
-- SELECT TABLE_NAME, COLUMN_NAME, DATA_TYPE, COLUMN_TYPE
-- FROM information_schema.COLUMNS
-- WHERE TABLE_SCHEMA = 'agri_ai' AND COLUMN_NAME = 'code';
--
-- 如果上面查出 DATA_TYPE 是 int，则跑下面这五行：
-- ALTER TABLE stock_list    MODIFY code VARCHAR(10) NOT NULL;
-- ALTER TABLE stock_daily   MODIFY code VARCHAR(10) NOT NULL;
-- ALTER TABLE stock_feature MODIFY code VARCHAR(10) NOT NULL;
-- ALTER TABLE stock_predict MODIFY code VARCHAR(10) NOT NULL;
-- ALTER TABLE stock_report  MODIFY code VARCHAR(10) NOT NULL;

-- ──────────────────────────────────────────────────────────────
-- Step 2. 补零（核心修复）
--   - LPAD(code, 6, '0') 将 '1' → '000001'
--   - WHERE LENGTH(code) < 6 跳过已经 6 位的（茅台 600519 等不动）
--   - 只对纯数字 code 做，跳过任何带后缀的（'600519.SH'）
-- ──────────────────────────────────────────────────────────────
UPDATE stock_list
SET code = LPAD(code, 6, '0')
WHERE LENGTH(code) < 6
  AND code REGEXP '^[0-9]+$';

UPDATE stock_daily
SET code = LPAD(code, 6, '0')
WHERE LENGTH(code) < 6
  AND code REGEXP '^[0-9]+$';

UPDATE stock_feature
SET code = LPAD(code, 6, '0')
WHERE LENGTH(code) < 6
  AND code REGEXP '^[0-9]+$';

UPDATE stock_predict
SET code = LPAD(code, 6, '0')
WHERE LENGTH(code) < 6
  AND code REGEXP '^[0-9]+$';

UPDATE stock_report
SET code = LPAD(code, 6, '0')
WHERE LENGTH(code) < 6
  AND code REGEXP '^[0-9]+$';

-- ──────────────────────────────────────────────────────────────
-- Step 3. 同步修复 exchange 列（→ SH/SZ/BJ）
-- 备注：原本想用 LIKE '%上海%' 等中文匹配，但 stock_list.exchange
-- 列是 gbk_chinese_ci，跟 utf8mb4 字面量 collation 冲突，
-- 改为完全用 code 前缀推断，绕开 collation 问题。
-- 完整规则：
--   6 / 9       → SH（上海主板 / 科创板）
--   0 / 3       → SZ（深圳主板 / 创业板）
--   4 / 8       → BJ（北交所）
-- 用 NOT IN ('SH','SZ','BJ') 跳过已经规范的行。
-- ──────────────────────────────────────────────────────────────
UPDATE stock_list
SET exchange = 'SH'
WHERE code REGEXP '^(6|9)'
  AND (exchange IS NULL OR exchange NOT IN ('SH','SZ','BJ'));

UPDATE stock_list
SET exchange = 'SZ'
WHERE code REGEXP '^(0|3)'
  AND (exchange IS NULL OR exchange NOT IN ('SH','SZ','BJ'));

UPDATE stock_list
SET exchange = 'BJ'
WHERE code REGEXP '^(4|8)'
  AND (exchange IS NULL OR exchange NOT IN ('SH','SZ','BJ'));

-- ──────────────────────────────────────────────────────────────
-- Step 4. 验收
-- ──────────────────────────────────────────────────────────────
SELECT 'After cleanup' AS phase, COUNT(*) AS total_rows,
       SUM(CASE WHEN LENGTH(code)=6 THEN 1 ELSE 0 END) AS clean_rows,
       SUM(CASE WHEN LENGTH(code)<6 THEN 1 ELSE 0 END) AS still_dirty
FROM stock_list;

SELECT 'sample rows' AS phase, code, name, exchange
FROM stock_list
WHERE code IN ('000001','000002','000858','600519','002594','600036')
ORDER BY code;

-- ──────────────────────────────────────────────────────────────
-- Step 5. （可选）跑完后回去清理 main.py
--   - normalize_code / normalize_exchange / normalize_stock_row 可以保留作为入口卫兵
--   - 但所有 SQL 里的 candidates = {补零版, 裸数字版} 双查兼容可以拆掉
-- ──────────────────────────────────────────────────────────────
