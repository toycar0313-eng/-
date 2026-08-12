import express from "express";
import { getAllPhotos } from "../db.js";
import { searchPhotos } from "../services/search.js";

const router = express.Router();

router.post("/", async (req, res) => {
  try {
    const { query } = req.body || {};
    if (!query || !query.trim()) {
      return res.status(400).json({ error: "검색어를 입력하세요." });
    }
    const photos = getAllPhotos();
    const result = await searchPhotos(query, photos);
    const matchedIds = new Set(result.matchedIds || []);
    const matches = photos.filter((p) => matchedIds.has(p.id));
    res.json({ answer: result.answer, matches });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

export default router;
