// SEC-016 (Informational): jsrsasign is a legacy RSA/JWT library with a large attack surface
// and no active maintenance. Telebirr's SDK requires it today; migrate to jose or node:crypto
// native RSA when the Telebirr SDK is updated or replaced.
import * as jsrsasign from 'jsrsasign';
import { randomBytes } from "node:crypto";

// -- Type Definitions --

type Algorithm = 'RS256' | 'HS256' | 'PS256' | 'ES256' | string;

interface JwsHeader {
    typ?: string;
    alg?: string;
    kid?: string;
    [key: string]: any;
}

interface JwsPayload {
    iat?: number;
    nbf?: number;
    exp?: number;
    jti?: string;
    sub?: string;
    iss?: string;
    aud?: string;
    [key: string]: any;
}

interface PkceChallenge {
    code_verifier: string;
    code_challenge: string;
    code_challenge_method: string;
}

interface VerificationResult {
    header: object;
    payload: object;
}

// -- Helpers --

/**
 * Generates a cryptographically random ID string.
 */
export const nanoid = (size: number = 21): string => {
    const alphabet = "useandom-26T198340PX75pxJACKVERYMINDBUSHWOLF_GQZbfghjklqvwyzrict";
    const bytes = randomBytes(size);
    let id = "";
    for (let i = 0; i < size; i++) {
        id += alphabet[bytes[i]! % alphabet.length];
    }
    return id;
};

/**
 * Runtime type validation helper (ported from original source)
 */
const validateField = (value: any, fieldName: string, allowedTypes: string[]) => {
    if (!allowedTypes.includes(typeof value) || value === null) {
        throw new Error(`Field ${fieldName} should be of type ${allowedTypes.join(' or ')}`);
    }
};

const validators = {
    valString: (val: any, fieldName: string) => validateField(val, fieldName, ["string"]),
    valObject: (val: any, fieldName: string) => validateField(val, fieldName, ["object"]),
    valNumber: (val: any, fieldName: string) => validateField(val, fieldName, ["number"]),
    valStringOrObject: (val: any, fieldName: string) => validateField(val, fieldName, ["string", "object"]),
};

// -- Core Functions --

/**
 * Creates a JWS (JSON Web Signature)
 */
export const createJws = (
    key: string | jsrsasign.RSAKey | jsrsasign.KJUR.crypto.DSA | jsrsasign.KJUR.crypto.ECDSA,
    payload: JwsPayload,
    header: JwsHeader,
    expiresInSeconds: number,
    algorithm: Algorithm,
    kid?: string
): string => {
    validators.valObject(payload, "payload");
    validators.valObject(header, "header");
    validators.valNumber(expiresInSeconds, "exp");

    const now = Math.ceil(new Date().getTime() / 1e3);
    const expiry = now + expiresInSeconds;

    const headerObj = {
        typ: "JWT",
        ...header,
        alg: algorithm,
        kid: kid
    };

    const payloadObj = {
        iat: now - 5, // 5 seconds leeway
        nbf: now - 5,
        exp: expiry,
        jti: nanoid(),
        ...payload
    };

    const sHeader = JSON.stringify(headerObj);
    const sPayload = JSON.stringify(payloadObj);

    return jsrsasign.KJUR.jws.JWS.sign(algorithm, sHeader, sPayload, key as any);
};

/**
 * Signs a JWT using a JWK (JSON Web Key) or Private Key.
 */
export const jwtSign = (
        key: any = "",
    payload: JwsPayload = {},
    header: JwsHeader = {},
    expiresInSeconds: number = 600,
    algorithm: Algorithm = "RS256"
): string => {
    try {
        validators.valStringOrObject(key, "jwk");

        // jsrsasign.KEYUTIL.getKey can accept JWK objects or PEM strings
        const privateKey = jsrsasign.KEYUTIL.getKey(key);

        // Extract kid from the key object if it exists (common in JWK)
        const kid = key.kid;

        return createJws(privateKey, payload, header, expiresInSeconds, algorithm, kid);
    } catch (e: any) {
        const msg = typeof e === "string" ? e : e.message;
        throw new Error("[jwtSign] " + msg);
    }
};

/**
 * Verifies a JWT signature.
 */
// ... inside sign-util-lib.ts

/**
 * Verifies a JWT signature.
 */
export const jwtVerify = (
    jwt: string,
    pubKey: string | object,
    algorithm: Algorithm = "RS256"
): VerificationResult => {
    try {
        validators.valString(jwt, "jwt");
        validators.valStringOrObject(pubKey, "pubKey");

        const keyObj = jsrsasign.KEYUTIL.getKey(pubKey as any);

        // Cast keyObj to 'any' to bypass restrictive type definitions
        const isValid = jsrsasign.KJUR.jws.JWS.verifyJWT(jwt, keyObj as any, {
            alg: [algorithm],
            gracePeriod: 5
        });

        if (!isValid) {
            throw new Error("Invalid JWT");
        }

        const parsed = jsrsasign.KJUR.jws.JWS.parse(jwt);

        return {
            // headerObj implies it's parsed JSON, fallback to empty if missing
            header: parsed.headerObj || {},
            // FIX: Use '|| {}' to ensure 'undefined' becomes an empty object
            payload: parsed.payloadObj || {}
        };
    } catch (e: any) {
        const msg = typeof e === "string" ? e : e.message;
        throw new Error("[jwtVerify] " + msg);
    }
};

/**
 * Generates PKCE Challenge and Verifier.
 */
export const pkceChallenge = (): PkceChallenge => {
    // Generate random 32 bytes
    const randomHex = jsrsasign.KJUR.crypto.Util.getRandomHexOfNbytes(32);

    // Convert to Base64URL (Code Verifier)
    const codeVerifier = jsrsasign.hextob64u(randomHex);

    // Hash the Verifier (SHA256)
    const hashedVerifier = jsrsasign.KJUR.crypto.Util.hashString(codeVerifier, "sha256");

    // Convert Hash to Base64URL (Code Challenge)
    const codeChallenge = jsrsasign.hextob64u(hashedVerifier);

    return {
        code_verifier: codeVerifier,
        code_challenge: codeChallenge,
        code_challenge_method: "S256",
    };
};

/**
 * Helper to hash a string using SHA256.
 */
export const sha256 = (str: string): string => {
    return jsrsasign.KJUR.crypto.Util.hashString(str, "sha256");
};

/**
 * Generates a Client Assertion using a Private Key.
 */
export const clientAssertPrivateKey = (
        key: any,
    issAndSub: string,
    aud: string,
    expiresInSeconds: number = 600,
    algorithm: Algorithm = "RS256"
): string => {
    return jwtSign(
        key,
        { sub: issAndSub, iss: issAndSub, aud: aud },
        {},
        expiresInSeconds,
        algorithm
    );
};

/**
 * Generates a Client Assertion using a Client Secret (HMAC).
 */
export const clientAssertSecret = (
        secret: string,
    issAndSub: string,
    aud: string,
    expiresInSeconds: number = 600,
    algorithm: Algorithm = "HS256"
): string => {
    try {
        validators.valString(secret, "secret");
        return createJws(
            secret, // For HS256, the key is the string secret itself
            { sub: issAndSub, iss: issAndSub, aud: aud },
            {},
            expiresInSeconds,
            algorithm
        );
    } catch (e: any) {
        throw new Error("[clientAssertSecret] " + e.message);
    }
};

// Export the raw library for backward compatibility if needed
export const rs = jsrsasign;

const pmlib = {
    pkceChallenge,
    createJws,
    jwtSign,
    jwtVerify,
    sha256,
    clientAssertPrivateKey,
    clientAssertSecret,
    rs,
    nanoid
};

export default pmlib;