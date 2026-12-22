import { NextRequest, NextResponse } from "next/server";
import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth";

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
  return handler.POST(req);
}
