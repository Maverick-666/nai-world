-- 只读。绑定完整键前缀，例如 funnel_v1:prod:v5.1.4:2026-12-23:（上海自然日）。
-- 以当日有打开记录的浏览器为分母。各阶段独立计数，不假设发生顺序。
-- entry 为首次打开链接的物种，scene 为当日首个就绪物种。未知旧值和未就绪分列。
WITH base(prefix) AS (VALUES (?1)),
opens AS (
  SELECT prefix, substr(key, length(prefix) + 6) AS browser,
         coalesce(json_extract(value, '$.device'),'unknown') AS device,
         coalesce(json_extract(value, '$.entry'),'unknown') AS entry
  FROM base JOIN kv_json ON key >= prefix || 'open:' AND key < prefix || 'open;'
)
SELECT o.device, o.entry,
       CASE WHEN s.key IS NULL THEN 'none'
            ELSE coalesce(json_extract(s.value, '$.species'),'unknown') END AS scene,
       count(*) AS opened, count(e.key) AS entered, count(s.key) AS ready,
       count(i.key) AS acted, count(f.key) AS feedback
FROM opens o
LEFT JOIN kv_json e ON e.key = o.prefix || 'enter:' || o.browser
LEFT JOIN kv_json s ON s.key = o.prefix || 'scene:' || o.browser
LEFT JOIN kv_json i ON i.key = o.prefix || 'input:' || o.browser
LEFT JOIN kv_json f ON f.key = o.prefix || 'feedback:' || o.browser
GROUP BY o.device, o.entry, scene
ORDER BY o.device, o.entry, scene;
