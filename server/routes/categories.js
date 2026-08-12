import express from "express";
import { getCategories, addCategory } from "../db.js";

const router = express.Router();

router.get("/", (req, res) => {
  res.json({ categories: getCategories() });
});

router.post("/", (req, res) => {
  const { name } = req.body || {};
  if (!name || !name.trim()) {
    return res.status(400).json({ error: "카테고리 이름을 입력하세요." });
  }
  const categories = addCategory(name.trim());
  res.json({ categories });
});

export default router;
