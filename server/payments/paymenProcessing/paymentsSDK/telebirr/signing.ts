import crypto from "node:crypto";
import fs from "node:fs";
// Use CommonJS-style require to correctly load CJS helper in compiled JS
import * as pmlib from "./sign-util-lib";
import console from "node:console";
// Fields not participating in signature (top-level); biz_content is handled separately
export const excludeFields: ReadonlyArray<string> = [
  "sign",
  "sign_type",
  "header",
  "refund_info",
  "openType",
  "raw_request",
  "biz_content",
];

export function buildSignOriginStr(requestObject: Record<string, any>): string {
  const fields: string[] = [];
  const fieldMap: Record<string, unknown> = {};

  for (const key of Object.keys(requestObject || {})) {
    const value = requestObject[key];
    if (excludeFields.includes(key)) continue;
    if (value === undefined || value === null) continue;
    fields.push(key);
    fieldMap[key] = value;
  }

  const biz = requestObject?.biz_content;
  if (biz && typeof biz === "object") {
    for (const key of Object.keys(biz)) {
      const value = biz[key];
      if (excludeFields.includes(key)) continue;
      if (value === undefined || value === null) continue;
      fields.push(key);
      fieldMap[key] = value;
    }
  }

  fields.sort();
  const signStrList = fields.map((k) => `${k}=${String((fieldMap as any)[k])}`);
  return signStrList.join("&");
}

// PSS helper kept for compatibility (SHA256withRSAandMGF1)
export function signString(text: string, privateKey: string): string {
  const sha256withrsa = new pmlib.rs.KJUR.crypto.Signature({
    alg: "SHA256withRSAandMGF1",
  });
  sha256withrsa.init(privateKey);
  sha256withrsa.updateString(text);
  const sign = pmlib.rs.hextob64(sha256withrsa.sign());
  return sign;
}

function normalizePem(pem: string): string {
  if (!pem) return pem;
  let s = pem.replace(/\\n/g, "\n");
  s = s.replace(/\r\n/g, "\n");
  return s.trim();
}

function readPrivateKeyFromEnvOrPath(privateKey: string, passphrase: string): { key?: string; passphrase?: string; source?: string } {
  // Check TELEBIRR_PRIVATE_KEY first (as per user)
  const keyFromDashboard = privateKey;
  if (keyFromDashboard && keyFromDashboard.includes("BEGIN")) {
    console.log("Using TELEBIRR_PRIVATE_KEY from environment (dashboard)");
    return { key: normalizePem(keyFromDashboard), passphrase, source: 'env-dashboard' };
  }
  // Then check TELEBIRR_PRIVATE_KEY_PEM
  const pem = privateKey;
  if (pem && pem.includes("BEGIN")) {
    return { key: normalizePem(pem), passphrase, source: 'env-pem' };
  }
  // Then check TELEBIRR_PRIVATE_KEY_PATH
  const path = privateKey;
  if (path) {
    try {
      const file = fs.readFileSync(path, "utf8");
      console.log("Using TELEBIRR_PRIVATE_KEY_PATH:", path);
      return { key: normalizePem(file), passphrase, source: 'file' };
    } catch (err) {
      console.error("Failed to read private key file:", path, err);
    }
  }
  return { key: undefined, passphrase, source: undefined };
}

export function signRequestObject(requestObject: any, privateKey: string) {
  const signOriginStr = buildSignOriginStr(requestObject);
  return signString(signOriginStr, privateKey);
}



/**
 * Verify a SHA256withRSA/PKCS1 or SHA256withRSAandMGF1 signature over a given string.
 */
export function verifySignatureString(text: string, signatureBase64: string, publicKeyPem: string): boolean {
  if (!publicKeyPem) return false;
  const normalized = normalizePem(publicKeyPem);
  // Try RSA-PSS (Telebirr docs often refer to SHA256WithRSAandMGF1)
  const verifyPss = crypto.createVerify("sha256");
  verifyPss.update(text, "utf8");
  verifyPss.end();
  try {
    if (
      verifyPss.verify(
        {
          key: normalized,
          padding: crypto.constants.RSA_PKCS1_PSS_PADDING,
          saltLength: crypto.constants.RSA_PSS_SALTLEN_DIGEST,
        },
        Buffer.from(signatureBase64, "base64"),
      )
    ) {
      return true;
    }
  } catch (e) {
    // fall through to PKCS1 try
  }

  // Fallback to PKCS1 v1.5 (SHA256WithRSA)
  const verifyPkcs1 = crypto.createVerify("sha256");
  verifyPkcs1.update(text, "utf8");
  verifyPkcs1.end();
  try {
    return verifyPkcs1.verify(
      {
        key: normalized,
        padding: crypto.constants.RSA_PKCS1_PADDING,
      },
      Buffer.from(signatureBase64, "base64"),
    );
  } catch (e) {
    console.error("[telebirr] Webhook signature verification failed:", (e as Error).message);
    return false;
  }
}

/**
 * Rebuilds the canonical sign string for a webhook payload and verifies it
 * using the provided Telebirr public key.
 */
export function verifyWebhookSignaturePayload(
  payload: any,
  publicKeyPem: string,
): boolean {
  if (!payload || typeof payload !== "object") return false;
  const signature = payload.sign as string | undefined;
  if (!signature) return false;

  const signOriginStr = buildSignOriginStr(payload);
  return verifySignatureString(signOriginStr, signature, publicKeyPem);
}

/*let privateKey = `
-----BEGIN PRIVATE KEY-----
MIIEvgIBADANBgkqhkiG9w0BAQEFAASCBKgwggSkAgEAAoIBAQC/ZcoOng1sJZ4C
egopQVCw3HYqqVRLEudgT+dDpS8fRVy7zBgqZunju2VRCQuHeWs7yWgc9QGd4/8k
RSLY+jlvKNeZ60yWcqEY+eKyQMmcjOz2Sn41fcVNgF+HV3DGiV4b23B6BCMjnpEF
Ib9d99/TsjsFSc7gCPgfl2yWDxE/Y1B2tVE6op2qd63YsMVFQGdre/CQYvFJENpQ
aBLMq4hHyBDgluUXlF0uA1X7UM0ZjbFC6ZIB/Hn1+pl5Ua8dKYrkVaecolmJT/s7
c/+/1JeN+ja8luBoONsoODt2mTeVJHLF9Y3oh5rI+IY8HukIZJ1U6O7/JcjH3aRJ
TZagXUS9AgMBAAECggEBALBIBx8JcWFfEDZFwuAWeUQ7+VX3mVx/770kOuNx24HY
t718D/HV0avfKETHqOfA7AQnz42EF1Yd7Rux1ZO0e3unSVRJhMO4linT1XjJ9ScM
ISAColWQHk3wY4va/FLPqG7N4L1w3BBtdjIc0A2zRGLNcFDBlxl/CVDHfcqD3CXd
Lukm/friX6TvnrbTyfAFicYgu0+UtDvfxTL3pRL3u3WTkDvnFK5YXhoazLctNOFr
NiiIpCW6dJ7WRYRXuXhz7C0rENHyBtJ0zura1WD5oDbRZ8ON4v1KV4QofWiTFXJp
bDgZdEeJJmFmt5HIi+Ny3P5n31WwZpRMHGeHrV23//0CgYEA+2/gYjYWOW3JgMDL
X7r8fGPTo1ljkOUHuH98H/a/lE3wnnKKx+2ngRNZX4RfvNG4LLeWTz9plxR2RAqq
OTbX8fj/NA/sS4mru9zvzMY1925FcX3WsWKBgKlLryl0vPScq4ejMLSCmypGz4Vg
LMYZqT4NYIkU2Lo1G1MiDoLy0CcCgYEAwt77exynUhM7AlyjhAA2wSINXLKsdFFF
1u976x9kVhOfmbAutfMJPEQWb2WXaOJQMvMpgg2rU5aVsyEcuHsRH/2zatrxrGqL
qgxaiqPz4ELINIh1iYK/hdRpr1vATHoebOv1wt8/9qxITNKtQTgQbqYci3KV1lPs
OrBAB5S57nsCgYAvw+cagS/jpQmcngOEoh8I+mXgKEET64517DIGWHe4kr3dO+FF
bc5eZPCbhqgxVJ3qUM4LK/7BJq/46RXBXLvVSfohR80Z5INtYuFjQ1xJLveeQcuh
UxdK+95W3kdBBi8lHtVPkVsmYvekwK+ukcuaLSGZbzE4otcn47kajKHYDQKBgDbQ
yIbJ+ZsRw8CXVHu2H7DWJlIUBIS3s+CQ/xeVfgDkhjmSIKGX2to0AOeW+S9MseiT
E/L8a1wY+MUppE2UeK26DLUbH24zjlPoI7PqCJjl0DFOzVlACSXZKV1lfsNEeriC
61/EstZtgezyOkAlSCIH4fGr6tAeTU349Bnt0RtvAoGBAObgxjeH6JGpdLz1BbMj
8xUHuYQkbxNeIPhH29CySn0vfhwg9VxAtIoOhvZeCfnsCRTj9OZjepCeUqDiDSoF
znglrKhfeKUndHjvg+9kiae92iI6qJudPCHMNwP8wMSphkxUqnXFR3lr9A765GA9
80818UWZdrhrjLKtIIZdh+X1
-----END PRIVATE KEY-----`*/;
