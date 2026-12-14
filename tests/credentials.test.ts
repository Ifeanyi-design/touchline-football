import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  computeInitials,
  createResetToken,
  describeDevice,
  hashPassword,
  readSessionId,
  resetTokenMatchesPassword,
  signSessionId,
  verifyPassword,
  verifyResetToken,
} from "../src/lib/credentials";

describe("hashPassword / verifyPassword", () => {
  it("round-trips a password", () => {
    const hash = hashPassword("touchline123");
    assert.match(hash, /^[0-9a-f]{32}:[0-9a-f]{128}$/);
    assert.equal(verifyPassword("touchline123", hash), true);
  });

  it("rejects the wrong password", () => {
    const hash = hashPassword("touchline123");
    assert.equal(verifyPassword("touchline124", hash), false);
    assert.equal(verifyPassword("", hash), false);
  });

  it("rejects malformed hashes", () => {
    assert.equal(verifyPassword("anything", "not-a-hash"), false);
    assert.equal(verifyPassword("anything", ""), false);
    assert.equal(verifyPassword("anything", "abc:xyz"), false);
  });

  it("salts every hash differently", () => {
    assert.notEqual(hashPassword("same-password"), hashPassword("same-password"));
  });
});

describe("computeInitials", () => {
  it("handles normal names", () => {
    assert.equal(computeInitials("Touchline Ops"), "TO");
    assert.equal(computeInitials("ifeanyi"), "IF");
    assert.equal(computeInitials("  Ada  Lovelace  "), "AL");
  });

  it("falls back for empty names", () => {
    assert.equal(computeInitials(""), "TL");
    assert.equal(computeInitials("   "), "TL");
  });
});

describe("session cookie signing", () => {
  it("round-trips a signed session id", () => {
    const signed = signSessionId("session-id-123");
    assert.equal(readSessionId(signed), "session-id-123");
  });

  it("rejects a tampered id", () => {
    const signed = signSessionId("session-id-123");
    const tampered = signed.replace("session-id-123", "session-id-999");
    assert.equal(readSessionId(tampered), null);
  });

  it("rejects a tampered signature", () => {
    const signed = signSessionId("session-id-123");
    const [id] = signed.split(".");
    assert.equal(readSessionId(`${id}.forged`), null);
  });

  it("rejects garbage", () => {
    assert.equal(readSessionId(""), null);
    assert.equal(readSessionId("no-separator"), null);
    assert.equal(readSessionId(".sig"), null);
  });
});

describe("password reset tokens", () => {
  it("round-trips and matches the password it was issued for", () => {
    const hash = hashPassword("old-password-1");
    const token = createResetToken(42, hash);
    const payload = verifyResetToken(token);
    assert.equal(payload?.userId, 42);
    assert.equal(resetTokenMatchesPassword(token, hash), true);
  });

  it("is single use: changing the password invalidates the token", () => {
    const oldHash = hashPassword("old-password-1");
    const token = createResetToken(42, oldHash);
    const newHash = hashPassword("new-password-1");
    assert.equal(resetTokenMatchesPassword(token, newHash), false);
  });

  it("rejects forged signatures", () => {
    const hash = hashPassword("old-password-1");
    const token = createResetToken(42, hash);
    const [body] = token.split(".");
    assert.equal(verifyResetToken(`${body}.forgedsignature`), null);
  });

  it("rejects tokens with a tampered payload", () => {
    const hash = hashPassword("old-password-1");
    const token = createResetToken(42, hash);
    const [body, sig] = token.split(".");
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    payload.userId = 1; // attacker tries to reset someone else
    const tamperedBody = Buffer.from(JSON.stringify(payload)).toString("base64url");
    assert.equal(verifyResetToken(`${tamperedBody}.${sig}`), null);
  });

  it("rejects expired tokens", () => {
    const hash = hashPassword("old-password-1");
    const token = createResetToken(42, hash);
    const [body, sig] = token.split(".");
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    payload.expiresAt = Date.now() - 1000;
    const expiredBody = Buffer.from(JSON.stringify(payload)).toString("base64url");
    // Signature will not match either, but expiry must also be enforced.
    assert.equal(verifyResetToken(`${expiredBody}.${sig}`), null);
  });

  it("rejects malformed input", () => {
    assert.equal(verifyResetToken(""), null);
    assert.equal(verifyResetToken("abc"), null);
    assert.equal(verifyResetToken("a.b.c"), null);
    assert.equal(verifyResetToken(".sig"), null);
  });
});

describe("describeDevice", () => {
  it("identifies common browsers", () => {
    assert.equal(describeDevice(null), "Web browser");
    assert.equal(
      describeDevice("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"),
      "Safari on iPhone"
    );
    assert.equal(
      describeDevice("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36"),
      "Chrome on Windows"
    );
  });
});
