import { NextRequest, NextResponse } from "next/server";
import { getCurrentActor, isAdmin } from "@/lib/permissions";
import { saveUploadedFile, type UploadBucket } from "@/lib/uploads";
import { extractFundingFromPdf } from "@/lib/funding";

export async function POST(req: NextRequest) {
  const actor = await getCurrentActor();
  if (!actor) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const bucket = String(formData.get("bucket") || "papers") as UploadBucket;

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "未选择文件" }, { status: 400 });
    }
    if (!["papers", "avatars", "news", "brand"].includes(bucket)) {
      return NextResponse.json({ error: "不支持的上传目录" }, { status: 400 });
    }
    if (bucket === "brand" && !isAdmin(actor)) {
      return NextResponse.json({ error: "仅管理员可上传研究组图标" }, { status: 403 });
    }

    const result = await saveUploadedFile(file, bucket);
    let extractedGrants: string[] = [];
    if (bucket === "papers") {
      extractedGrants = await extractFundingFromPdf(result.fullPath);
    }

    return NextResponse.json(
      {
        relativePath: result.relativePath,
        publicUrl: result.publicUrl,
        size: result.size,
        extractedGrants,
      },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "上传失败" },
      { status: 400 }
    );
  }
}
