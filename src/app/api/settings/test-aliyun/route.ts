import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import zlib from "zlib";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentActor, isAdmin } from "@/lib/permissions";
import {
  DEFAULT_AIDGE_ENDPOINT,
  getEffectiveAidgeConfig,
  runAliyunAidgeMatting,
} from "@/lib/aliyun-cutout";

const TestAliyunSchema = z.object({
  aliyunAidgeApiKey: z.string().optional().nullable(),
  aliyunAidgeEndpoint: z.string().optional().nullable(),
  aliyunAccessKeyId: z.string().optional().nullable(),
  aliyunAccessKeySecret: z.string().optional().nullable(),
});

/**
 * Generate a valid 320x320 RGB PNG with a clear centered dark-navy silhouette on white
 * background (meets Aidge's >=256x256 resolution requirement for real round-trip testing).
 */
function buildTestSubjectPng320(): Buffer {
  const width = 320;
  const height = 320;
  const raw = Buffer.alloc((width * 3 + 1) * height);

  for (let y = 0; y < height; y++) {
    const rowStart = y * (width * 3 + 1);
    raw[rowStart] = 0;
    for (let x = 0; x < width; x++) {
      const idx = rowStart + 1 + x * 3;
      // Draw a simple centered silhouette (head circle + shoulder torso)
      const dxHead = x - 160;
      const dyHead = y - 110;
      const inHead = dxHead * dxHead + dyHead * dyHead <= 45 * 45;
      const dxBody = (x - 160) / 85;
      const dyBody = (y - 255) / 90;
      const inBody = y >= 165 && dxBody * dxBody + dyBody * dyBody <= 1;

      if (inHead || inBody) {
        raw[idx] = 28;
        raw[idx + 1] = 56;
        raw[idx + 2] = 98;
      } else {
        raw[idx] = 248;
        raw[idx + 1] = 248;
        raw[idx + 2] = 248;
      }
    }
  }

  function crc32(buf: Buffer): number {
    let crc = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
      crc ^= buf[i];
      for (let j = 0; j < 8; j++) {
        crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
      }
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function chunk(type: string, data: Buffer): Buffer {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const typeBuf = Buffer.from(type, "ascii");
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
    return Buffer.concat([len, typeBuf, data, crcBuf]);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const idat = zlib.deflateSync(raw);
  return Buffer.concat([
    signature,
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

export async function POST(req: NextRequest) {
  const actor = await getCurrentActor();
  if (!isAdmin(actor)) {
    return NextResponse.json({ error: "仅管理员可测试阿里云抠图配置" }, { status: 403 });
  }

  const parsed = TestAliyunSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "参数无效" }, { status: 400 });
  }

  const saved = await prisma.labSetting.findUnique({
    where: { id: "default" },
    select: {
      aliyunAidgeApiKey: true,
      aliyunAidgeEndpoint: true,
      aliyunAccessKeyId: true,
      aliyunAccessKeySecret: true,
    },
  });
  const effective = await getEffectiveAidgeConfig();

  const endpoint =
    parsed.data.aliyunAidgeEndpoint?.trim() ||
    saved?.aliyunAidgeEndpoint?.trim() ||
    effective?.endpoint ||
    DEFAULT_AIDGE_ENDPOINT;

  const apiKey =
    parsed.data.aliyunAidgeApiKey?.trim() ||
    saved?.aliyunAidgeApiKey?.trim() ||
    effective?.apiKey ||
    "";

  const accessKeyId =
    parsed.data.aliyunAccessKeyId?.trim() ||
    saved?.aliyunAccessKeyId?.trim() ||
    effective?.accessKeyId ||
    "";
  const accessKeySecret =
    parsed.data.aliyunAccessKeySecret?.trim() ||
    saved?.aliyunAccessKeySecret?.trim() ||
    effective?.accessKeySecret ||
    "";

  if (!apiKey && (!accessKeyId || !accessKeySecret)) {
    return NextResponse.json(
      { error: "请先填写 Aidge API Key（推荐），或填写阿里云 AccessKey ID 与 Secret" },
      { status: 400 }
    );
  }

  // Write a temporary 320x320 PNG into avatars/ so Aidge fetches it over our real public URL
  const uploadRoot = process.env.UPLOAD_DIR || "/app/uploads";
  const tempName = `_aidge-test-${crypto.randomUUID()}.png`;
  const tempPath = path.join(uploadRoot, "avatars", tempName);

  try {
    await fs.mkdir(path.dirname(tempPath), { recursive: true });
    await fs.writeFile(tempPath, buildTestSubjectPng320());

    const baseUrl = (
      process.env.NEXT_PUBLIC_SITE_URL ||
      req.nextUrl.origin ||
      "http://localhost:3000"
    ).replace(/\/$/, "");
    const publicTestUrl = `${baseUrl}/api/uploads/avatars/${tempName}`;

    const res = await runAliyunAidgeMatting(publicTestUrl, {
      endpoint,
      ...(apiKey ? { apiKey } : {}),
      ...(accessKeyId && accessKeySecret ? { accessKeyId, accessKeySecret } : {}),
    });

    return NextResponse.json({
      ok: true,
      authMode: res.authMode,
      endpoint: res.endpoint,
      message: `阿里云 Aidge 智能抠图连通成功（鉴权：${
        res.authMode === "apiKey" ? "Aidge API Key" : "RAM AccessKey"
      }，接入点：${res.endpoint}）！`,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "阿里云 Aidge 接口测试失败" },
      { status: 400 }
    );
  } finally {
    await fs.unlink(tempPath).catch(() => {});
  }
}
