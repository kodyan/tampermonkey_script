// 提交前自动把 .user.js 的 @version 末段 +1（如 1.0.0 -> 1.0.1）
// 由 .githooks/pre-commit 调用：node scripts/bump-version.mjs <本次改动的文件...>
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const VERSION_RE = /^\/\/\s*@version\s+(\S+)/m;
const VERSION_LINE_RE = /^(\/\/\s*@version\s+)(\S+)/m;

function readVersion(text) {
  return text.match(VERSION_RE)?.[1] ?? null;
}

function bump(version) {
  const parts = version.split(".");
  if (parts.length < 3) {
    return null;
  }
  const last = parts[parts.length - 1];
  if (!/^\d+$/.test(last)) {
    return null;
  }
  parts[parts.length - 1] = String(Number(last) + 1);
  return parts.join(".");
}

for (const file of process.argv.slice(2)) {
  const current = readFileSync(file, "utf8");
  const version = readVersion(current);
  if (!version) {
    continue;
  }

  let headVersion = null;
  try {
    headVersion = readVersion(
      execFileSync("git", ["show", `HEAD:${file}`], {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      }),
    );
  } catch {
    continue; // 新增脚本，保留初始版本号
  }
  if (headVersion !== version) {
    continue; // 已经手动改过版本号，不再重复递增
  }

  const next = bump(version);
  if (!next) {
    continue;
  }

  writeFileSync(
    file,
    current.replace(VERSION_LINE_RE, (_, prefix) => prefix + next),
  );
  execFileSync("git", ["add", file]);
  console.log(`[bump-version] ${file}: ${version} -> ${next}`);
}
