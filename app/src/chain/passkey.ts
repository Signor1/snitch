import { concat, keccak256, toBytes, toHex, type Hex } from "viem";

// A passkey (Face ID, fingerprint, screen lock) is the player's account. Passkeys sync through Apple,
// Google or the password manager, so the same passkey works on every device the player owns.
//
// The WebAuthn PRF extension gives back the same 32 secret bytes every time the same passkey is used
// with the same salt. The game wallet's private key is derived from those bytes, so the wallet (its
// address, its on-chain save, its decryption rights) comes back on any device that has the passkey.
// Nothing is stored on a server, and the passkey's secret never leaves the authenticator.

const SALT = toBytes("snitch/wallet/v1");
const LABEL = toBytes("snitch-wallet-v1");
const N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n; // secp256k1 order

export type PasskeyProblem = "unsupported" | "cancelled" | "no-prf" | "failed";
export class PasskeyError extends Error {
  problem: PasskeyProblem;
  constructor(problem: PasskeyProblem, message: string) {
    super(message);
    this.problem = problem;
  }
}

/** One passkey for the site and its preview deployments. */
export function rpId(): string {
  const env = import.meta.env.VITE_PASSKEY_RP_ID as string | undefined;
  if (env && (location.hostname === env || location.hostname.endsWith("." + env))) return env;
  return location.hostname;
}

const random = (n: number) => crypto.getRandomValues(new Uint8Array(n));

export function passkeysAvailable() {
  return typeof window !== "undefined" && "PublicKeyCredential" in window && !!navigator.credentials?.create && window.isSecureContext;
}

/** The private key for a PRF output: never zero, always below the curve order. */
export function keyFromSecret(secret: Uint8Array): Hex {
  let k = keccak256(concat([LABEL, secret]));
  while (BigInt(k) === 0n || BigInt(k) >= N) k = keccak256(k);
  return k;
}

type PrfResults = { enabled?: boolean; results?: { first?: ArrayBuffer | Uint8Array } };
const prfOf = (cred: PublicKeyCredential) => (cred.getClientExtensionResults() as { prf?: PrfResults }).prf;
const asBytes = (b: ArrayBuffer | Uint8Array) => (b instanceof Uint8Array ? b : new Uint8Array(b));

function problem(e: unknown): PasskeyError {
  if (e instanceof PasskeyError) return e;
  const name = (e as DOMException)?.name;
  if (name === "NotAllowedError" || name === "AbortError") return new PasskeyError("cancelled", "No passkey was used.");
  if (name === "NotSupportedError" || name === "SecurityError") return new PasskeyError("unsupported", "This browser can't use passkeys here.");
  return new PasskeyError("failed", (e as Error)?.message || "The passkey didn't work.");
}

async function evaluate(allow?: BufferSource): Promise<{ key: Hex; id: string }> {
  const cred = (await navigator.credentials.get({
    publicKey: {
      challenge: random(32),
      rpId: rpId(),
      userVerification: "required",
      timeout: 120_000,
      ...(allow ? { allowCredentials: [{ type: "public-key", id: allow }] } : {}),
      extensions: { prf: { eval: { first: SALT } } } as AuthenticationExtensionsClientInputs,
    },
  })) as PublicKeyCredential | null;
  if (!cred) throw new PasskeyError("cancelled", "No passkey was used.");
  const first = prfOf(cred)?.results?.first;
  if (!first) throw new PasskeyError("no-prf", "This passkey can't hold a game account. Your phone or password manager may need an update.");
  return { key: keyFromSecret(asBytes(first)), id: toHex(new Uint8Array(cred.rawId)) };
}

/** Makes a new passkey named after the player and returns the wallet key it unlocks. */
export async function createPasskey(name: string): Promise<{ key: Hex; id: string }> {
  if (!passkeysAvailable()) throw new PasskeyError("unsupported", "This browser can't make passkeys.");
  try {
    const label = `${name} · SNITCH`;
    const cred = (await navigator.credentials.create({
      publicKey: {
        challenge: random(32),
        rp: { name: "SNITCH", id: rpId() },
        user: { id: random(16), name: label, displayName: label },
        pubKeyCredParams: [
          { type: "public-key", alg: -7 },
          { type: "public-key", alg: -257 },
        ],
        authenticatorSelection: { residentKey: "required", requireResidentKey: true, userVerification: "required" },
        timeout: 120_000,
        extensions: { prf: { eval: { first: SALT } } } as AuthenticationExtensionsClientInputs,
      },
    })) as PublicKeyCredential | null;
    if (!cred) throw new PasskeyError("cancelled", "No passkey was made.");
    const prf = prfOf(cred);
    const first = prf?.results?.first;
    // Some authenticators only report PRF support when the passkey is made; ask for the value once.
    if (first) return { key: keyFromSecret(asBytes(first)), id: toHex(new Uint8Array(cred.rawId)) };
    if (prf?.enabled === false) throw new PasskeyError("no-prf", "This passkey can't hold a game account.");
    return await evaluate(cred.rawId);
  } catch (e) {
    throw problem(e);
  }
}

/** Signs in with a passkey made before, on this device or one it syncs with. */
export async function signInWithPasskey(): Promise<{ key: Hex; id: string }> {
  if (!passkeysAvailable()) throw new PasskeyError("unsupported", "This browser can't use passkeys.");
  try {
    return await evaluate();
  } catch (e) {
    throw problem(e);
  }
}
