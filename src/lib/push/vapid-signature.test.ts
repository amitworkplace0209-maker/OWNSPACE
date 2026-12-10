import { createECDH, generateKeyPairSync, verify } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { bytesToBase64Url } from "@/lib/push/vapid";

const originalPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
const originalPrivateKey = process.env.VAPID_PRIVATE_KEY;
const originalSubject = process.env.VAPID_SUBJECT;

afterEach(() => {
  vi.unstubAllGlobals();
  if (originalPublicKey === undefined) delete process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  else process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = originalPublicKey;
  if (originalPrivateKey === undefined) delete process.env.VAPID_PRIVATE_KEY;
  else process.env.VAPID_PRIVATE_KEY = originalPrivateKey;
  if (originalSubject === undefined) delete process.env.VAPID_SUBJECT;
  else process.env.VAPID_SUBJECT = originalSubject;
});

describe("VAPID JWT signature encoding", () => {
  it("sends an RFC 7515 P-256 signature that a push service can verify", async () => {
    const pair = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
    const jwk = pair.publicKey.export({ format: "jwk" });
    if (!jwk.x || !jwk.y) throw new Error("Generated public key has no coordinates.");

    const publicBytes = Buffer.concat([
      Buffer.from([0x04]),
      Buffer.from(jwk.x, "base64url"),
      Buffer.from(jwk.y, "base64url"),
    ]);
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = bytesToBase64Url(publicBytes);
    process.env.VAPID_PRIVATE_KEY = Buffer.from(
      pair.privateKey.export({ format: "der", type: "pkcs8" })
    ).toString("base64url");
    process.env.VAPID_SUBJECT = "mailto:test@example.com";

    const receiver = createECDH("prime256v1");
    receiver.generateKeys();
    let authorization = "";
    const mockFetch = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      authorization = new Headers(init?.headers).get("authorization") ?? "";
      return new Response(null, { status: 201 });
    });
    vi.stubGlobal("fetch", mockFetch as typeof fetch);

    const { sendPush } = await import("@/lib/push/send");
    const result = await sendPush(
      {
        id: "signature-test",
        endpoint: "https://push.example.test/send",
        p256dh: bytesToBase64Url(Buffer.from(receiver.getPublicKey())),
        auth: bytesToBase64Url(Buffer.alloc(16, 9)),
      },
      { title: "Test" }
    );

    expect(result).toEqual({ ok: true });
    const token = authorization.match(/^vapid t=([^,]+), k=/)?.[1];
    expect(token).toBeTruthy();

    const [header, claims, signature] = token!.split(".");
    expect(Buffer.from(signature, "base64url")).toHaveLength(64);
    expect(
      verify(
        "sha256",
        Buffer.from(`${header}.${claims}`),
        { key: pair.publicKey, dsaEncoding: "ieee-p1363" },
        Buffer.from(signature, "base64url")
      )
    ).toBe(true);
  });
});
