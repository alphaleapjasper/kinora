"use client";

/**
 * "Connect with OpenRouter": OAuth PKCE (https://openrouter.ai/docs/guides/overview/auth/oauth).
 * The person signs in at OpenRouter and approves Kinora; OpenRouter returns a code
 * that we exchange for a key tied to their account. No client secret is involved.
 */

const VERIFIER = "kinora-or-verifier";
const STATE = "kinora-or-state";

const b64url = (bytes: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes))))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

export async function startOpenRouterConnect(returnPath = "/settings"): Promise<void> {
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(32)));
  const state = b64url(crypto.getRandomValues(new Uint8Array(16)));
  const challenge = b64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
  sessionStorage.setItem(VERIFIER, verifier);
  sessionStorage.setItem(STATE, state);
  const url = new URL("https://openrouter.ai/auth");
  url.searchParams.set("callback_url", `${window.location.origin}${returnPath}`);
  url.searchParams.set("code_challenge", challenge);
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set("key_label", "Kinora");
  url.searchParams.set("state", state);
  window.location.assign(url.toString());
}

/** On return from OpenRouter: trade the code for the person's key. Returns null when this isn't a callback. */
export async function finishOpenRouterConnect(params: URLSearchParams): Promise<string | null> {
  const code = params.get("code");
  if (!code) return null;
  const verifier = sessionStorage.getItem(VERIFIER);
  const state = sessionStorage.getItem(STATE);
  sessionStorage.removeItem(VERIFIER);
  sessionStorage.removeItem(STATE);
  if (!verifier) throw new Error("This sign-in link expired. Start “Connect with OpenRouter” again.");
  if (state && params.get("state") !== state) throw new Error("The OpenRouter sign-in didn't match this browser. Start again.");
  const res = await fetch("https://openrouter.ai/api/v1/auth/keys", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code, code_verifier: verifier, code_challenge_method: "S256" }),
  });
  if (!res.ok) throw new Error(res.status === 403 ? "OpenRouter's code expired or was already used. Start again." : `OpenRouter couldn't finish connecting (${res.status}).`);
  const { key } = (await res.json()) as { key?: string };
  if (!key) throw new Error("OpenRouter didn't return a key.");
  return key;
}
