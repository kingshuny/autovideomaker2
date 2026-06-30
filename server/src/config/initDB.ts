import { execSync } from "child_process";
import prisma from "./prisma";

export async function initDB() {
  try {
    await prisma.gem.findFirst();
    const gemCount = await prisma.gem.count();

    if (gemCount === 0) {
      await prisma.gem.create({
        data: {
          name: "시니어 드라마 작가",
          prompt:
            "50대 이상이 좋아하는 구수한 사투리와 묵직한 감성을 담아 대본을 써줘.",
        },
      });
    }
  } catch (error: any) {
    try {
      execSync("npx prisma db push", { stdio: "inherit" });
    } catch (err) {
      process.exit(1);
    }
  }
}
