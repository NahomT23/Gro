import https from "node:https";
import fs from "node:fs";
import process from "node:process";
import crypto from "node:crypto";
import {signRequestObject} from "./signing";
import console from "node:console";

export function buildSecureAgentFromEnv(privateKey:string): https.Agent | undefined {
  const caPath = privateKey;
  if (caPath) {
    try {
      const ca = fs.readFileSync(caPath, "utf8");
      return new https.Agent({ ca });
    } catch (e) {
      console.warn(`[telebirr] Failed to read CA cert at ${caPath}: ${(e as Error).message}`);
    }
  }
  return undefined;
}

export function getPrimaryAgent(explicitInsecure: boolean,privateKey:string): https.Agent | undefined {
  return explicitInsecure ? new https.Agent({ rejectUnauthorized: false }) : buildSecureAgentFromEnv(privateKey);
}

export function createTimeStamp(): string {
  return Math.floor(Date.now() / 1000).toString();
}

export function createNonceStr(length = 32): string {
  const chars = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  let out = "";
  for (let i = 0; i < length; i++) {
    out += chars[crypto.randomInt(0, chars.length)];
  }
  return out;
}

export function createMerchantOrderId(): string {
  const suffix = crypto.randomBytes(8).toString("hex");
  return `${Date.now()}-${suffix}`;
}



function createRawRequest(prepayId:string,appId:string,shortCode:string,privateKey:string) : string {
  let map = {
    appid: appId,
    merch_code: shortCode,
    nonce_str: createNonceStr(),
    prepay_id: prepayId,
    timestamp: createTimeStamp(),
  };
  let sign = signRequestObject(map,privateKey);
  // order by ascii in array
  let rawRequest = [
    "appid=" + map.appid,
    "merch_code=" + map.merch_code,
    "nonce_str=" + map.nonce_str,
    "prepay_id=" + map.prepay_id,
    "timestamp=" + map.timestamp,
    "sign=" + sign,
    "sign_type=SHA256WithRSA",
  ].join("&");
  return rawRequest;
}


export function createCheckoutUrl(prepayId:string,baseUrl:string,appId:string,shortCode:string,privateKey:string) : string {
  let rawRequest = createRawRequest(prepayId,appId,shortCode,privateKey);
  baseUrl = `${baseUrl}payment/web/paygate?`
  return baseUrl + rawRequest + "&version=1.0&trade_type=Checkout"
}


