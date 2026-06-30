import { Router, Request, Response } from "express";
import prisma from "../config/prisma";

const router = Router();

router.get("/", async (req: Request, res: Response) => {
  try {
    const gems = await prisma.gem.findMany({ orderBy: { createdAt: "desc" } });
    res.json(gems);
  } catch (error) {
    res.status(500).json({ error: "데이터를 가져오는데 실패했습니다." });
  }
});

router.post("/", async (req: Request, res: Response) => {
  try {
    const { name, prompt } = req.body;
    const newGem = await prisma.gem.create({ data: { name, prompt } });
    res.json(newGem);
  } catch (error) {
    res.status(500).json({ error: "데이터 생성에 실패했습니다." });
  }
});

router.put("/:id", async (req: Request, res: Response) => {
  try {
    const gemId = parseInt(req.params.id as string, 10);
    const { name, prompt } = req.body;
    const updatedGem = await prisma.gem.update({
      where: { id: gemId },
      data: { name, prompt },
    });
    res.json(updatedGem);
  } catch (error) {
    res.status(500).json({ error: "젬스 수정에 실패했습니다." });
  }
});

router.delete("/:id", async (req: Request, res: Response) => {
  try {
    const gemId = parseInt(req.params.id as string, 10);
    await prisma.gem.delete({ where: { id: gemId } });
    res.json({ success: true, message: "깔끔하게 삭제되었습니다." });
  } catch (error) {
    res.status(500).json({ error: "젬스 삭제에 실패했습니다." });
  }
});

export default router;
