/**
 * Verify a Cloudflare Turnstile token.
 * Docs: https://developers.cloudflare.com/turnstile/get-started/server-side-validation/
 */
export async function verifyTurnstile(token, ip) {
  if (!token || typeof token !== "string") return false;

  const body = new URLSearchParams({
    secret: process.env.TURNSTILE_SECRET,
    response: token
  });
  if (ip) body.append("remoteip", ip);

  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body
    });
    const data = await res.json();
    if (!data.success) {
      console.warn("Turnstile failed:", data["error-codes"]);
    }
    return data.success === true;
  } catch (err) {
    console.error("Turnstile request error:", err);
    return false;
  }
}
