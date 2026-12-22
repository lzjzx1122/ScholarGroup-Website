import crypto from "crypto";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// Matches Better Auth's exact credential password hashing (scrypt N=16384, r=16, p=1, dkLen=64)
function hashBetterAuthPassword(password) {
  const N = 16384;
  const r = 16;
  const p = 1;
  const dkLen = 64;
  const salt = crypto.randomBytes(16).toString("hex");
  return new Promise((resolve, reject) => {
    crypto.scrypt(
      password.normalize("NFKC"),
      salt,
      dkLen,
      { N, r, p, maxmem: 128 * N * r * 2 },
      (err, derivedKey) => {
        if (err) reject(err);
        else resolve(`${salt}:${derivedKey.toString("hex")}`);
      }
    );
  });
}

async function main() {
  const adminEmail = process.env.ADMIN_EMAIL || "admin@cicg.lab";
  const adminPassword = process.env.ADMIN_PASSWORD || "ChangeMe_2026!";
  const adminName = process.env.ADMIN_NAME || "研究组管理员";

  await prisma.labSetting.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      labName: "司辰",
      labEnglishName: "Cloud and Intelligence Computing Group",
      tagline: "面向异构计算平台资源实时隔离与高效调度的智能系统研究组",
      aboutText:
        "司辰研究组长期致力于异构计算系统、云系统架构及智能 Agent 研究，欢迎对科研充满热情的本科生、硕士生、博士生与博士后加入。",
      researchTopics: [],
      recruitmentText:
        "研究组常年招收博士生、硕士生及优秀本科实习生。请将个人简历、成绩单及代表作发送至研究组联系邮箱。",
      contactEmail: adminEmail,
      address: "信息科技大楼（请在后台「研究组设置」中修改地址与简介）",
    },
  });

  const existingAdmin = await prisma.user.findUnique({ where: { email: adminEmail } });
  let adminUserId;

  if (!existingAdmin) {
    const passwordHash = await hashBetterAuthPassword(adminPassword);
    const createdUser = await prisma.user.create({
      data: {
        name: adminName,
        email: adminEmail,
        emailVerified: true,
        role: "ADMIN",
        isActive: true,
      },
    });
    adminUserId = createdUser.id;
    await prisma.account.create({
      data: {
        id: crypto.randomUUID(),
        accountId: adminUserId,
        providerId: "credential",
        userId: adminUserId,
        password: passwordHash,
      },
    });
    console.log(`Created initial admin account: ${adminEmail}`);
  } else {
    adminUserId = existingAdmin.id;
    if (existingAdmin.role !== "ADMIN") {
      await prisma.user.update({
        where: { id: adminUserId },
        data: { role: "ADMIN" },
      });
    }
    console.log(`Admin account already exists: ${adminEmail}`);
  }

  const memberCount = await prisma.member.count();
  if (memberCount === 0) {
    const pi = await prisma.member.create({
      data: {
        slug: "zhang-wei",
        name: "张伟",
        englishName: "Wei Zhang",
        category: "FACULTY",
        title: "教授 / 博士生导师",
        researchAreas: ["人工智能", "大模型系统", "多模态推理"],
        email: adminEmail,
        bio: "研究组负责人，长期从事智能计算与大模型方向研究（示例数据，可在后台修改或删除）。",
        sortOrder: 1,
        userId: adminUserId,
      },
    });

    await prisma.publication.create({
      data: {
        slug: "sample-paper-2026",
        title: "Efficient Reasoning and Multimodal Alignment for Academic Intelligence",
        authorsText: "Wei Zhang, San Li, Si Wang",
        venue: "IEEE/CVF Conference on Computer Vision and Pattern Recognition (CVPR)",
        venueShort: "CVPR",
        venueType: "CONFERENCE",
        year: 2026,
        ccfRank: "A",
        tags: ["多模态推理", "大模型"],
        abstract:
          "这是一篇用于演示研究组网站展示与 BibTeX 一键复制功能的示例论文。登录后台即可通过粘贴 BibTeX、输入 DOI 或 arXiv ID 自动导入真实论文并上传 PDF。",
        doi: "10.0000/cicg.sample.2026",
        featured: true,
        status: "PUBLISHED",
        publishedAt: new Date(),
        submittedById: adminUserId,
        reviewedById: adminUserId,
        authors: {
          create: [{ memberId: pi.id, authorOrder: 1, isCorresponding: true }],
        },
      },
    });

    await prisma.news.create({
      data: {
        slug: "cicg-website-launch",
        title: "司辰研究组新版官方网站正式上线",
        summary:
          "新版官网支持成员主页自助维护、论文 BibTeX/DOI 自动导入、PDF 在线阅读及草稿审核发布流程。",
        contentHtml:
          "<p>欢迎访问 <strong>司辰研究组</strong>新版官方网站！</p><p>新版平台支持以下核心能力：</p><ul><li>团队成员主页展示与个人发表论文自动聚合；</li><li>论文支持按年份/方向检索、在线内嵌 PDF 预览、一键复制 BibTeX；</li><li>后台支持多角色协作：组内成员可更新个人简介并提交论文/新闻草稿，经管理员审核后即时发布。</li></ul>",
        category: "NEWS",
        isPinned: true,
        status: "PUBLISHED",
        publishedAt: new Date(),
        submittedById: adminUserId,
        reviewedById: adminUserId,
      },
    });

    console.log("Seeded initial sample member, publication, and news.");
  }
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
