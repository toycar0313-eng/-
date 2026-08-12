import express from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import { randomUUID } from "crypto";
import { STAGING_DIR, PHOTOS_DIR, ensureDirs, moveToCategory } from "../services/storage.js";
import { extractDateTime } from "../services/exif.js";
import { classifyImage } from "../services/classifier.js";
import { getCategories, addPhoto, getPhotos, getPhotoById, deletePhoto } from "../db.js";

ensureDirs();

const router = express.Router();

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, STAGING_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || ".jpg";
    cb(null, `${randomUUID()}${ext}`);
  }
});
const upload = multer({ storage, limits: { fileSize: 25 * 1024 * 1024 } });

// 1단계: 사진 업로드 + (선택) AI 자동분류 예측. 아직 최종 저장은 하지 않고
// 스테이징 영역에 두어 사용자가 화면에서 확인/수정한 뒤 확정하게 한다.
router.post("/stage", upload.array("photos", 50), async (req, res) => {
  try {
    const { date, shift, site, memo, uploader, mode, category } = req.body;
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: "사진 파일이 없습니다." });
    }
    const categories = getCategories();
    const isAiMode = mode === "ai";
    const results = [];

    for (const file of req.files) {
      const exifDate = await extractDateTime(file.path);
      let suggestedCategory = category || categories[0];
      let aiConfidence = 0;
      let aiReason = "";

      if (isAiMode) {
        const result = await classifyImage(file.path, file.mimetype, categories);
        suggestedCategory = result.category || "기타";
        aiConfidence = result.confidence || 0;
        aiReason = result.reason || "";
      }

      results.push({
        stagingFilename: file.filename,
        originalName: file.originalname,
        exifDatetime: exifDate ? exifDate.toISOString() : null,
        suggestedCategory,
        suggestedCategoryWasAi: isAiMode,
        aiConfidence,
        aiReason,
        date,
        shift,
        site,
        memo,
        uploader
      });
    }

    res.json({ items: results });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.get("/staging-file/:filename", (req, res) => {
  const filePath = path.join(STAGING_DIR, req.params.filename);
  if (!fs.existsSync(filePath)) return res.status(404).end();
  res.sendFile(filePath);
});

// 2단계: 사용자가 확인/수정한 최종 카테고리로 파일을 이동하고 메타데이터를 저장한다.
router.post("/confirm", (req, res) => {
  try {
    const items = req.body.items || [];
    const saved = [];
    for (const item of items) {
      const stagingPath = path.join(STAGING_DIR, item.stagingFilename);
      if (!fs.existsSync(stagingPath)) continue;
      const ext = path.extname(item.stagingFilename) || ".jpg";
      const finalFilename = `${randomUUID()}${ext}`;
      moveToCategory(stagingPath, item.category, finalFilename);

      const record = {
        id: randomUUID(),
        filename: finalFilename,
        category: item.category,
        date: item.date,
        shift: item.shift,
        site: item.site || "",
        memo: item.memo || "",
        uploader: item.uploader || "",
        originalName: item.originalName,
        exifDatetime: item.exifDatetime || null,
        aiCategory: item.suggestedCategoryWasAi ? item.suggestedCategory : null,
        aiConfidence: item.aiConfidence || 0,
        aiReason: item.aiReason || "",
        uploadedAt: new Date().toISOString()
      };
      addPhoto(record);
      saved.push(record);
    }
    res.json({ saved });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.get("/", (req, res) => {
  const { category, uploader, site, dateFrom, dateTo, shift } = req.query;
  const list = getPhotos({ category, uploader, site, dateFrom, dateTo, shift });
  res.json({ photos: list });
});

router.get("/file/:id", (req, res) => {
  const photo = getPhotoById(req.params.id);
  if (!photo) return res.status(404).end();
  const filePath = path.join(PHOTOS_DIR, photo.category, photo.filename);
  if (!fs.existsSync(filePath)) return res.status(404).end();
  res.sendFile(filePath);
});

router.delete("/:id", (req, res) => {
  const photo = deletePhoto(req.params.id);
  if (photo) {
    const filePath = path.join(PHOTOS_DIR, photo.category, photo.filename);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  }
  res.json({ ok: true });
});

export default router;
