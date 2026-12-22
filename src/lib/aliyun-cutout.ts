import crypto from "crypto";
import OpenApiClient, { Config, OpenApiRequest, Params } from "@alicloud/openapi-client";
import { RuntimeOptions } from "@alicloud/tea-util";
import { prisma } from "./prisma";

export const DEFAULT_AIDGE_ENDPOINT = "aidge.cn-beijing.aliyuncs.com";
const AIDGE_API_VERSION = "2026-04-28";

export interface EffectiveAidgeConfig {
  endpoint: string;
  apiKey?: string;
  accessKeyId?: string;
  accessKeySecret?: string;
}

export async function getEffectiveAidgeConfig(): Promise<EffectiveAidgeConfig | null> {
  const setting = await prisma.labSetting.findUnique({
    where: { id: "default" },
    select: {
      aliyunAidgeApiKey: true,
      aliyunAidgeEndpoint: true,
      aliyunAccessKeyId: true,
      aliyunAccessKeySecret: true,
    },
  });

  const endpoint =
    setting?.aliyunAidgeEndpoint?.trim() ||
    process.env.ALIYUN_AIDGE_ENDPOINT?.trim() ||
    DEFAULT_AIDGE_ENDPOINT;

  const apiKey =
    setting?.aliyunAidgeApiKey?.trim() ||
    process.env.ALIYUN_AIDGE_API_KEY?.trim() ||
    "";

  const accessKeyId =
    setting?.aliyunAccessKeyId?.trim() ||
    process.env.ALIBABA_CLOUD_ACCESS_KEY_ID?.trim() ||
    "";
  const accessKeySecret =
    setting?.aliyunAccessKeySecret?.trim() ||
    process.env.ALIBABA_CLOUD_ACCESS_KEY_SECRET?.trim() ||
    "";

  if (!apiKey && (!accessKeyId || !accessKeySecret)) {
    return null;
  }

  return {
    endpoint,
    ...(apiKey ? { apiKey } : {}),
    ...(accessKeyId && accessKeySecret ? { accessKeyId, accessKeySecret } : {}),
  };
}

interface AidgeMattingResponse {
  Success?: boolean;
  Code?: string;
  Message?: string;
  RequestId?: string;
  Data?: {
    ImageUrl?: string;
    imageUrl?: string;
    Score?: number;
    Width?: number;
    Height?: number;
  };
}

async function callAidgeWithBearerToken(
  publicImageUrl: string,
  endpoint: string,
  apiKey: string
): Promise<AidgeMattingResponse> {
  const cleanHost = endpoint.replace(/^https?:\/\//i, "").replace(/\/+$/, "");
  const query = new URLSearchParams({
    Format: "JSON",
    ImageUrl: publicImageUrl,
    BackGroundType: "TRANSPARENT",
  });
  const url = `https://${cleanHost}/?${query.toString()}`;
  const acsDate = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");

  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "x-acs-action": "ImageMatting",
      "x-acs-version": AIDGE_API_VERSION,
      "x-acs-date": acsDate,
      "x-acs-signature-nonce": crypto.randomUUID(),
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(30000),
  });

  const text = await res.text();
  let json: AidgeMattingResponse;
  try {
    json = JSON.parse(text) as AidgeMattingResponse;
  } catch {
    throw new Error(`Aidge 返回非 JSON 响应（HTTP ${res.status}）：${text.slice(0, 180)}`);
  }

  if (!res.ok || json.Success === false) {
    throw new Error(
      `Aidge 智能抠图失败（HTTP ${res.status}${json.Code ? ` / ${json.Code}` : ""}）：${
        json.Message || text.slice(0, 200)
      }`
    );
  }

  return json;
}

async function callAidgeWithAccessKey(
  publicImageUrl: string,
  endpoint: string,
  accessKeyId: string,
  accessKeySecret: string
): Promise<AidgeMattingResponse> {
  const cleanHost = endpoint.replace(/^https?:\/\//i, "").replace(/\/+$/, "");
  const client = new OpenApiClient(
    new Config({
      accessKeyId,
      accessKeySecret,
      endpoint: cleanHost,
    })
  );

  const params = new Params({
    action: "ImageMatting",
    version: AIDGE_API_VERSION,
    protocol: "HTTPS",
    pathname: "/",
    method: "POST",
    authType: "AK",
    style: "RPC",
    reqBodyType: "formData",
    bodyType: "json",
  });

  const request = new OpenApiRequest({
    query: {
      ImageUrl: publicImageUrl,
      BackGroundType: "TRANSPARENT",
    },
  });

  const runtime = new RuntimeOptions({
    connectTimeout: 10000,
    readTimeout: 30000,
  });

  const response = await client.callApi(params, request, runtime);
  const body = (response?.body || {}) as AidgeMattingResponse;

  if (body.Success === false) {
    throw new Error(
      `Aidge 智能抠图失败（${body.Code || "ERROR"}）：${body.Message || "未知错误"}`
    );
  }

  return body;
}

export interface AidgeCutoutResult {
  pngBuffer: Buffer;
  authMode: "apiKey" | "accessKey";
  endpoint: string;
}

/**
 * Run Aliyun Aidge `ImageMatting` (BackGroundType=TRANSPARENT) against a publicly
 * reachable image URL, then download and return the resulting transparent PNG bytes.
 */
export async function runAliyunAidgeMatting(
  publicImageUrl: string,
  configOverride?: EffectiveAidgeConfig
): Promise<AidgeCutoutResult> {
  const cfg = configOverride ?? (await getEffectiveAidgeConfig());
  if (!cfg) {
    throw new Error("AIDGE_NOT_CONFIGURED");
  }

  let data: AidgeMattingResponse;
  let authMode: "apiKey" | "accessKey";

  if (cfg.apiKey) {
    authMode = "apiKey";
    data = await callAidgeWithBearerToken(publicImageUrl, cfg.endpoint, cfg.apiKey);
  } else if (cfg.accessKeyId && cfg.accessKeySecret) {
    authMode = "accessKey";
    data = await callAidgeWithAccessKey(
      publicImageUrl,
      cfg.endpoint,
      cfg.accessKeyId,
      cfg.accessKeySecret
    );
  } else {
    throw new Error("AIDGE_NOT_CONFIGURED");
  }

  const resultUrl = data.Data?.ImageUrl || data.Data?.imageUrl;
  if (!resultUrl) {
    throw new Error("Aidge 智能抠图成功返回但未包含结果图片 URL");
  }

  const downloadRes = await fetch(resultUrl, { signal: AbortSignal.timeout(25000) });
  if (!downloadRes.ok) {
    throw new Error(`下载 Aidge 抠图结果失败（HTTP ${downloadRes.status}）`);
  }

  const pngBuffer = Buffer.from(await downloadRes.arrayBuffer());
  if (pngBuffer.length < 64) {
    throw new Error("Aidge 返回的抠图文件无效");
  }

  return { pngBuffer, authMode, endpoint: cfg.endpoint };
}
