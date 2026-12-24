import {
  create,
  deriveHmacKeySecret,
  randomInt,
  CappedMap,
} from "altcha-lib/frameworks/nextjs";

import { deriveKey } from "altcha-lib/algorithms/pbkdf2";

const HMAC_SECRET = process.env.ALTCHA_HMAC_SECRET;

if (!HMAC_SECRET) {
  throw new Error("ALTCHA_HMAC_SECRET is not configured");
}

const HMAC_KEY_SECRET = await deriveHmacKeySecret(HMAC_SECRET);
const store = new CappedMap<string, boolean>({
  maxSize: 1_000,
});

export const altcha = create({
  hmacSignatureSecret: HMAC_SECRET,

  hmacKeySignatureSecret: HMAC_KEY_SECRET,

  createChallengeParameters: () => ({
    algorithm: "PBKDF2/SHA-256",
    cost: 5_000,
    counter: randomInt(10_000, 5_000),
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
  }),

  deriveKey,

  store,
});

export async function verifyAltcha(payload: unknown) {
  const result = await altcha.verify(
    payload,
    deriveKey,
    HMAC_SECRET,
    HMAC_KEY_SECRET,
    store,
  );

  return result.error === null && result.verification?.verified === true;
}
