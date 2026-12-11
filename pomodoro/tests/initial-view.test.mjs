import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const page = readFileSync(new URL("../web/index.html", import.meta.url), "utf8");

test("初回は作業の待機状態で残り25分を表示する", () => {
  assert.match(page, />\s*作業（待機中）\s*</u);
  assert.match(page, />\s*25:00\s*</u);
});

test("JavaScriptの初期化前は開始とリセットを操作できない", () => {
  assert.match(page, /<button\b[^>]*\sdisabled(?=[\s=>])[^>]*>\s*開始\s*<\/button>/u);
  assert.match(page, /<button\b[^>]*\sdisabled(?=[\s=>])[^>]*>\s*リセット\s*<\/button>/u);
});

test("今日の進捗は完了0件、集中時間0分を表示する", () => {
  assert.match(page, /<dt>\s*完了\s*<\/dt>\s*<dd\b[^>]*>\s*0\s*<\/dd>/u);
  assert.match(page, /<dt>\s*集中時間\s*<\/dt>\s*<dd\b[^>]*>\s*0分\s*<\/dd>/u);
});
