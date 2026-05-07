import { readFile, writeFile, mkdir, appendFile } from "fs/promises";
import { join } from "path";
import { homedir } from "os";
import type { SessionData } from "./types.js";

const SESSION_DIR = join(homedir(), ".yapi-mcp");
const SESSION_FILE = join(SESSION_DIR, "session.json");
const LOG_FILE = join(SESSION_DIR, "debug.log");

export async function log(msg: string): Promise<void> {
  const line = `${new Date().toISOString()} ${msg}\n`;
  console.error(line.trimEnd());
  try {
    await mkdir(SESSION_DIR, { recursive: true });
    await appendFile(LOG_FILE, line);
  } catch {
    // 日志写入失败不影响主流程
  }
}

export async function loadCookie(): Promise<string | null> {
  try {
    const raw = await readFile(SESSION_FILE, "utf-8");
    const data: SessionData = JSON.parse(raw);
    return data.cookie ?? null;
  } catch {
    return null;
  }
}

export async function saveCookie(cookie: string): Promise<void> {
  await mkdir(SESSION_DIR, { recursive: true });
  const data: SessionData = { cookie };
  await writeFile(SESSION_FILE, JSON.stringify(data, null, 2), "utf-8");
}

export async function login(baseUrl: string, email: string, password: string): Promise<string> {
  const url = `${baseUrl}/api/user/login`;
  await log(`[YApi] POST /api/user/login email=${email}`);

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });

  const setCookie = res.headers.get("set-cookie");
  if (!setCookie) {
    const body = await res.json() as { errmsg?: string };
    throw new Error(`Login failed: ${body.errmsg ?? "no cookie returned"}`);
  }

  // YApi 返回多个 cookie（_yapi_token 和 _yapi_uid），用逗号分隔
  // 提取所有 cookie 的 name=value 部分，用分号拼接
  const cookies = setCookie
    .split(",")
    .map(c => c.trim().split(";")[0])
    .join("; ");

  await saveCookie(cookies);
  await log(`[YApi] Login successful, cookie saved`);
  return cookies;
}
