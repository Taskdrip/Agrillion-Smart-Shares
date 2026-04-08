/**
 * VTU.ng Token Manager
 *
 * Manages authentication tokens for VTU.ng API:
 * - Loads the initial token from the VTU_NG_TOKEN env secret
 * - Persists the token + expiry in the kv_store DB table
 * - Auto-refreshes every 7 days by logging in with VTU_NG_PASSWORD
 * - All VTU.ng API calls should use getVtuToken() to get the current bearer token
 */

import { db } from "@workspace/db";
import { kvStoreTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { logger } from "./logger.js";

// VTU.ng is a WordPress site — the REST API lives at /wp-json/
// JWT auth:   POST https://vtu.ng/wp-json/jwt-auth/v1/token   { username, password }
// VTU API:    https://vtu.ng/wp-json/vtu-api/v1/<endpoint>
const VTU_BASE_URL = "https://vtu.ng";
const VTU_EMAIL    = process.env.VTU_NG_EMAIL || "agrilliongloballlc@gmail.com";
const VTU_PASSWORD = process.env.VTU_NG_PASSWORD || "";

// The env secret may be the raw JWT string OR a JSON object like:
// {"token":"eyJ...","user_email":"..."}
// Parse it safely so we always get just the token string.
function extractRawToken(raw: string): string {
  if (!raw) return "";
  const trimmed = raw.trim();
  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed);
      return parsed.token || parsed.access_token || parsed.data?.token || "";
    } catch {
      return "";
    }
  }
  return trimmed;
}

const INITIAL_TOKEN = extractRawToken(process.env.VTU_NG_TOKEN || "");

const KV_TOKEN_KEY     = "vtu_ng_token";
const KV_EXPIRY_KEY    = "vtu_ng_token_expiry";

const TOKEN_TTL_MS     = 7 * 24 * 60 * 60 * 1000; // 7 days
const REFRESH_LEAD_MS  = 30 * 60 * 1000;            // refresh 30 min before expiry

let _token: string    = "";
let _expiresAt: number = 0;
let _refreshTimer: ReturnType<typeof setTimeout> | null = null;

// ─── Public API ───────────────────────────────────────────────────────────────

export function getVtuToken(): string {
  return _token;
}

export function isVtuEnabled(): boolean {
  return Boolean(_token);
}

/** Called once on server startup */
export async function initVtuToken(): Promise<void> {
  await loadTokenFromDb();

  const now = Date.now();
  if (!_token || _expiresAt - now < REFRESH_LEAD_MS) {
    logger.info("VTU.ng: token missing or near expiry, refreshing…");
    await refreshToken();
  } else {
    const minutesLeft = Math.round((_expiresAt - now) / 60_000);
    logger.info({ minutesLeft }, "VTU.ng: loaded existing token from DB");
    scheduleRefresh(_expiresAt - now - REFRESH_LEAD_MS);
  }
}

// ─── Internal ─────────────────────────────────────────────────────────────────

async function loadTokenFromDb(): Promise<void> {
  try {
    const [tokRow] = await db
      .select()
      .from(kvStoreTable)
      .where(eq(kvStoreTable.key, KV_TOKEN_KEY))
      .limit(1);

    const [expRow] = await db
      .select()
      .from(kvStoreTable)
      .where(eq(kvStoreTable.key, KV_EXPIRY_KEY))
      .limit(1);

    if (tokRow?.value) {
      _token     = tokRow.value;
      _expiresAt = expRow?.value ? parseInt(expRow.value, 10) : 0;
    } else if (INITIAL_TOKEN) {
      // First time: seed from env secret and store with 7-day expiry
      _token     = INITIAL_TOKEN;
      _expiresAt = Date.now() + TOKEN_TTL_MS;
      await persistToken(_token, _expiresAt);
      logger.info("VTU.ng: seeded initial token from environment secret");
    }
  } catch (err) {
    logger.error({ err }, "VTU.ng: failed to load token from DB");
    if (INITIAL_TOKEN) {
      _token     = INITIAL_TOKEN;
      _expiresAt = Date.now() + TOKEN_TTL_MS;
    }
  }
}

async function refreshToken(): Promise<void> {
  if (!VTU_PASSWORD) {
    logger.warn("VTU.ng: VTU_NG_PASSWORD not set — cannot refresh token, using existing");
    if (INITIAL_TOKEN && !_token) {
      _token     = INITIAL_TOKEN;
      _expiresAt = Date.now() + TOKEN_TTL_MS;
      await persistToken(_token, _expiresAt);
    }
    scheduleRefresh(TOKEN_TTL_MS - REFRESH_LEAD_MS);
    return;
  }

  try {
    logger.info("VTU.ng: attempting token refresh via WP JWT login…");
    // VTU.ng uses WordPress JWT Authentication plugin
    // POST /wp-json/jwt-auth/v1/token  with { username, password }
    const res = await fetch(`${VTU_BASE_URL}/wp-json/jwt-auth/v1/token`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "AG-SmartShares/1.0",
      },
      body: JSON.stringify({ username: VTU_EMAIL, password: VTU_PASSWORD }),
      signal: AbortSignal.timeout(30_000),
    });

    const data: any = await res.json();

    // WP JWT response: { token, user_email, user_display_name, ... }
    const newToken: string | undefined =
      data?.token ?? data?.data?.token ?? data?.access_token;

    if (!newToken) {
      throw new Error(`Unexpected response: ${JSON.stringify(data).slice(0, 300)}`);
    }

    _token     = newToken;
    _expiresAt = Date.now() + TOKEN_TTL_MS;
    await persistToken(_token, _expiresAt);

    logger.info("VTU.ng: token refreshed successfully, next refresh in 7 days");
    scheduleRefresh(TOKEN_TTL_MS - REFRESH_LEAD_MS);
  } catch (err) {
    logger.error({ err }, "VTU.ng: token refresh failed — will retry in 1 hour");
    scheduleRefresh(60 * 60 * 1000);
  }
}

async function persistToken(token: string, expiresAt: number): Promise<void> {
  try {
    await db
      .insert(kvStoreTable)
      .values({ key: KV_TOKEN_KEY, value: token, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: kvStoreTable.key,
        set: { value: token, updatedAt: new Date() },
      });

    await db
      .insert(kvStoreTable)
      .values({ key: KV_EXPIRY_KEY, value: String(expiresAt), updatedAt: new Date() })
      .onConflictDoUpdate({
        target: kvStoreTable.key,
        set: { value: String(expiresAt), updatedAt: new Date() },
      });
  } catch (err) {
    logger.error({ err }, "VTU.ng: failed to persist token to DB");
  }
}

function scheduleRefresh(delayMs: number): void {
  if (_refreshTimer) clearTimeout(_refreshTimer);
  const safeDelay = Math.max(delayMs, 5_000); // never less than 5 s
  _refreshTimer = setTimeout(() => {
    refreshToken().catch((err) =>
      logger.error({ err }, "VTU.ng: scheduled refresh error")
    );
  }, safeDelay);
  logger.info(
    { nextRefreshMinutes: Math.round(safeDelay / 60_000) },
    "VTU.ng: next token refresh scheduled"
  );
}
