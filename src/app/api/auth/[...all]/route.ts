import { NextRequest, NextResponse } from "next/server";
import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const handler = toNextJsHandler(auth);

export async function GET(req: NextRequest) {
  return handler.GET(req);
}

export async function POST(req: NextRequest) {
  const pathname = req.nextUrl.pathname;
  if (pathname.includes("/sign-up")) {
    return NextResponse.json(
      { error: "本站关闭公开注册，请由研究组管理员创建账号或使用邀请链接激活。" },
      { status: 403 }
    );
  }
  if (pathname.includes("/sign-in")) {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`signin:${ip}`, 15, 10 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `登录尝试过于频繁，请 ${rl.retryAfterSec} 秒后再试。` },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }
  }
  return handler.POST(req);
}
