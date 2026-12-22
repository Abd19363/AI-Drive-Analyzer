/**
 * Normalizes NEXT_PUBLIC_BACKEND_URL so missing protocol prefixes (e.g.
 * "my-app.up.railway.app") do not resolve as relative paths against the frontend domain.
 */
export function normalizeBackendUrl(rawUrl) {
  const value = (rawUrl || "").trim().replace(/\/+$/, "");
  if (!value) {
    return "http://localhost:8000";
  }
  if (/^https?:\/\//i.test(value)) {
    return value;
  }
  const isLocal = /^(localhost|127\.0\.0\.1)(:|\/|$)/i.test(value);
  return `${isLocal ? "http" : "https"}://${value}`;
}

export const BACKEND_URL = normalizeBackendUrl(process.env.NEXT_PUBLIC_BACKEND_URL);

