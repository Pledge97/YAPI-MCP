import { loadCookie, login, log } from "./auth.js";
import type { YApiResponse } from "./types.js";

export class YApiClient {
  private baseUrl: string;
  private email: string;
  private password: string;
  private cookie: string | null = null;

  constructor(baseUrl: string, email: string, password: string) {
    this.baseUrl = baseUrl.replace(/\/$/, "");
    this.email = email;
    this.password = password;
  }

  async init(): Promise<void> {
    this.cookie = await loadCookie();
  }

  async request(
    method: string,
    path: string,
    params?: Record<string, unknown>,
    body?: unknown,
    isRetry = false
  ): Promise<unknown> {
    let url = `${this.baseUrl}${path}`;
    if (params && Object.keys(params).length > 0) {
      const qs = new URLSearchParams(
        Object.entries(params)
          .filter(([, v]) => v != null)
          .map(([k, v]) => [k, String(v)])
      ).toString();
      url = `${url}?${qs}`;
    }

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (this.cookie) {
      headers["Cookie"] = this.cookie;
    }

    const isSensitivePath = path === "/api/user/login";
    const logBody = body && !isSensitivePath ? ` body=${JSON.stringify(body)}` : "";
    const logParams = params ? ` params=${JSON.stringify(params)}` : "";
    await log(`[YApi] ${method} ${path}${logParams}${logBody}`);

    let res: Response;
    try {
      res = await fetch(url, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch (err) {
      await log(`[YApi] FETCH ERROR ${(err as Error).message}`);
      throw err;
    }

    if (!res.ok) {
      const text = await res.text().catch(() => "(unreadable body)");
      await log(`[YApi] HTTP ${res.status} ${method} ${path}: ${text}`);
      throw new Error(`HTTP ${res.status}: ${text}`);
    }

    const json = await res.json() as YApiResponse;

    if (json.errcode === 40011) {
      if (isRetry) {
        await log(`[YApi] errcode 40011 after retry, authentication failed`);
        throw new Error("Authentication failed after retry");
      }
      await log(`[YApi] errcode 40011 → re-login → retry`);
      this.cookie = await login(this.baseUrl, this.email, this.password);
      return this.request(method, path, params, body, true);
    }

    if (json.errcode !== 0) {
      await log(`[YApi] ERROR ${json.errcode} ${json.errmsg}`);
      throw new Error(json.errmsg);
    }

    await log(`[YApi] ${res.status} ${method} ${path}`);
    return json.data;
  }

  async get(path: string, params?: Record<string, unknown>): Promise<unknown> {
    return this.request("GET", path, params);
  }

  async post(path: string, body?: unknown): Promise<unknown> {
    return this.request("POST", path, undefined, body);
  }
}
