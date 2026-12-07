declare module 'jsrsasign' {
    export class RSAKey {
        constructor();
    }

    export const KEYUTIL: {
        getKey: (key: string) => RSAKey | any;
        getPEM: (key: any, type: string) => string;
    };

    export namespace KJUR {
        namespace crypto {
            class Signature {
                constructor(options: { alg: string });
                init(key: any): void;
                updateString(data: string): void;
                sign(): string;
                verify(sig: string): boolean;
            }
            class DSA {
                constructor();
            }
            class ECDSA {
                constructor();
            }
            namespace Util {
                function hashString(data: string, alg: string): string;
                function getRandomHexOfNbytes(n: number): string;
            }
        }
        namespace jws {
            namespace JWS {
                function sign(alg: string | null, header: any, payload: any, key: any): string;
                function verify(token: string, key: any, acceptAlgs?: string[]): boolean;
                function verifyJWT(token: string, key: any, options?: { alg?: string[]; gracePeriod?: number }): boolean;
                function parse(token: string): { headerObj?: any; payloadObj?: any; headerPP?: string; payloadPP?: string; sigHex?: string };
                function readSafeJSONString(str: string): any;
            }
        }
    }

    export function hextob64(hex: string): string;
    export function hextob64u(hex: string): string;
    export function b64tohex(b64: string): string;
    export function b64utohex(b64u: string): string;
    export function utf8tob64(str: string): string;
    export function utf8tob64u(str: string): string;
    export function b64toutf8(b64: string): string;
    export function b64utoutf8(b64u: string): string;
    export function hextoutf8(hex: string): string;
    export function utf8tohex(str: string): string;
}
