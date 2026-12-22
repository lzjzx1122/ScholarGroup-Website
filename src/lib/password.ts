import crypto from "crypto";

/**
 * Matches Better Auth 1.2.x exact credential password hashing:
 * scrypt(password.normalize("NFKC"), saltHex, dkLen=64, { N: 16384, r: 16, p: 1 })
 * formatted as `${saltHex}:${derivedKeyHex}`.
 */
export function hashCredentialPassword(password: string): Promise<string> {
  const N = 16384;
  const r = 16;
  const p = 1;
  const dkLen = 64;
  const salt = crypto.randomBytes(16).toString("hex");
  return new Promise((resolve, reject) => {
    crypto.scrypt(
      password.normalize("NFKC"),
      salt,
      dkLen,
      { N, r, p, maxmem: 128 * N * r * 2 },
      (err, derivedKey) => {
        if (err) reject(err);
        else resolve(`${salt}:${derivedKey.toString("hex")}`);
      }
    );
  });
}
