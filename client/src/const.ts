/** Where a guest lands when the page they asked for needs an account. */
export const SAFE_GUEST_FALLBACK = "/builder/target";
/** Where signing in lands when no page was asked for: the Today screen. */
export const HOME_AFTER_LOGIN = "/dashboard";

/** An in-app path, never another site. */
function localPathname(path: string): string | null {
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) {
    return null;
  }
  return (path.split(/[?#]/)[0] || "/").replace(/\/+$/, "").toLowerCase() || "/";
}

/**
 * Whether `path` is a safe in-app destination for guests.
 * Auth-gated account/admin routes and auth pages themselves are rejected.
 */
export function isSafeGuestRedirect(path: string): boolean {
  if (!path || typeof path !== "string") return false;
  const lower = localPathname(path.trim());
  if (!lower || lower === "/") return false;
  if (lower === "/login" || lower.startsWith("/login/")) return false;
  if (lower === "/register" || lower.startsWith("/register/")) return false;
  if (lower === "/dashboard" || lower.startsWith("/dashboard/")) return false;
  if (lower === "/admin" || lower.startsWith("/admin")) return false;
  if (lower === "/url" || lower.startsWith("/url")) return false;

  return true;
}

/**
 * Safe post-auth-page destination for "Continue as guest".
 * Auth-gated account/admin routes would bounce a guest back to /login.
 * Default destination is /builder/target (guests can fill the form, sign-in
 * is gated at build time only).
 */
export function guestHref(redirect: string): string {
  return isSafeGuestRedirect(redirect) ? redirect.trim() : SAFE_GUEST_FALLBACK;
}

/** Where to go after signing in: any in-app page except the auth pages. */
export function postLoginHref(redirect: string): string {
  const path = redirect.trim();
  const lower = localPathname(path);
  if (!lower || lower === "/" || /^\/(login|register|url)(\/|$)/.test(lower)) {
    return HOME_AFTER_LOGIN;
  }
  return path;
}

/** Sign-in page that returns to `returnTo`. */
export function getLoginUrl(returnTo?: string): string {
  return returnTo
    ? `/login?redirect=${encodeURIComponent(returnTo)}`
    : "/login";
}
