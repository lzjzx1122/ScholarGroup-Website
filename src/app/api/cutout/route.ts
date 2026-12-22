import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentActor } from "@/lib/permissions";
import { getEffectiveAidgeConfig, runAliyunAidgeMatting } from "@/lib/aliyun-cutout";

const CutoutRequestSchema = z.object({
  imageUrl: z.string().min(1, "缺少原图路径"),
});

// Strict allowlist: only permit images already uploaded into our own avatars directory (prevents SSRF)
const SAFE_AVATAR_URL_RE = /^\/api\/uploads\/avatars\/[a-zA-Z0-9._-]+\.(?:jpg|jpeg|png|webp)$/i;

export async function POST(req: NextRequest) {
  const actor = await getCurrentActor();
  if (!actor) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  const cfg = await getEffectiveAidgeConfig();
  if (!cfg) {
    return NextResponse.json(
      { fallback: true, reason: "not_configured", error: "尚未配置阿里云 Aidge 智能抠图凭证" },
      { status: 503 }
    );
  }

  try {
    const parsed = CutoutRequestSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "请求参数无效" }, { status: 400 });
    }

    const relativeUrl = parsed.data.imageUrl.trim();
    if (!SAFE_AVATAR_URL_RE.test(relativeUrl)) {
      return NextResponse.json({ error: "仅支持对本站已上传的头像进行抠图" }, { status: 400 });
    }

    const baseUrl = (
      process.env.NEXT_PUBLIC_SITE_URL ||
      req.nextUrl.origin ||
      "http://localhost:3000"
    ).replace(/\/$/, "");
    const publicImageUrl = `${baseUrl}${relativeUrl}`;

    const { pngBuffer, authMode } = await runAliyunAidgeMatting(publicImageUrl, cfg);

    return new NextResponse(new Uint8Array(pngBuffer), {
      status: 200,
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "no-store",
        "X-Cutout-Provider": `aliyun-aidge-${authMode}`,
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        fallback: true,
        error: err instanceof Error ? err.message : "阿里云 Aidge 智能抠图失败",
      },
      { status: 502 }
    );
  }
}
