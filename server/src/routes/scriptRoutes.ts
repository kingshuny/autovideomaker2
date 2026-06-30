import { Router, Request, Response } from "express";
import prisma from "../config/prisma";

const router = Router();

router.get("/", async (req: Request, res: Response) => {
  try {
    const scripts = await prisma.script.findMany({
      orderBy: { createdAt: "desc" },
    });
    res.json(scripts);
  } catch (error) {
    res.status(500).json({ error: "데이터 조회 실패." });
  }
});

router.post("/", async (req: Request, res: Response) => {
  try {
    const { originalText, gemId, title, generatedScript } = req.body;
    const newScript = await prisma.script.create({
      data: { originalText, gemId, title, generatedScript, status: "대기" },
    });
    res.json(newScript);
  } catch (error) {
    res.status(500).json({ error: "데이터 생성 실패." });
  }
});

router.delete("/:id", async (req: Request, res: Response) => {
  try {
    const scriptId = parseInt(req.params.id as string, 10);
    const deletedScript = await prisma.script.delete({
      where: { id: scriptId },
    });
    res.json(deletedScript);
  } catch (error) {
    res.status(500).json({ error: "삭제 실패." });
  }
});

export default router;
