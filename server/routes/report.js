import express from "express";
import PDFDocument from "pdfkit";
import path from "path";
import fs from "fs";
import { getPhotos } from "../db.js";
import { PHOTOS_DIR } from "../services/storage.js";

const router = express.Router();

function shiftLabel(shift) {
  return { AM: "오전", PM: "오후", FULL: "종일" }[shift] || shift || "";
}

// 감사/점검용 증빙자료 리포트를 PDF로 생성한다. (기간/공종 필터 적용)
router.get("/", (req, res) => {
  const { category, dateFrom, dateTo } = req.query;
  const photos = getPhotos({ category, dateFrom, dateTo });

  const doc = new PDFDocument({ margin: 40 });
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", 'attachment; filename="site-photo-report.pdf"');
  doc.pipe(res);

  doc.fontSize(18).text("현장 사진 증빙자료 리포트", { align: "center" });
  doc.moveDown();
  doc.fontSize(10).text(`생성일: ${new Date().toISOString().slice(0, 10)}`);
  doc.text(`필터: 공종=${category || "전체"}, 기간=${dateFrom || "전체"} ~ ${dateTo || "전체"}`);
  doc.text(`총 ${photos.length}장`);

  if (photos.length === 0) {
    doc.moveDown();
    doc.text("조건에 맞는 사진이 없습니다.");
  }

  for (const photo of photos) {
    doc.addPage();
    doc.fontSize(13).text(`공종: ${photo.category}`);
    doc.fontSize(11).text(`날짜: ${photo.date} (${shiftLabel(photo.shift)})`);
    if (photo.site) doc.text(`현장/구역: ${photo.site}`);
    if (photo.uploader) doc.text(`업로더: ${photo.uploader}`);
    if (photo.memo) doc.text(`메모: ${photo.memo}`);
    doc.moveDown();

    const filePath = path.join(PHOTOS_DIR, photo.category, photo.filename);
    if (fs.existsSync(filePath)) {
      try {
        doc.image(filePath, { fit: [500, 500], align: "center" });
      } catch (err) {
        doc.text("(이미지를 표시할 수 없습니다)");
      }
    }
  }

  doc.end();
});

export default router;
