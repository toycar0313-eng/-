import express from "express";
import path from "path";
import dotenv from "dotenv";
import photosRouter from "./routes/photos.js";
import categoriesRouter from "./routes/categories.js";
import searchRouter from "./routes/search.js";
import reportRouter from "./routes/report.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(process.cwd(), "public")));

app.use("/api/photos", photosRouter);
app.use("/api/categories", categoriesRouter);
app.use("/api/search", searchRouter);
app.use("/api/report", reportRouter);

app.get("/health", (req, res) => res.json({ ok: true }));

app.listen(PORT, () => {
  console.log(`현장 사진 AI 분류·검색 도구 실행 중: http://localhost:${PORT}`);
  if (!process.env.ANTHROPIC_API_KEY) {
    console.warn(
      "[경고] ANTHROPIC_API_KEY가 설정되지 않았습니다. AI 자동분류/AI 검색 기능이 비활성화됩니다."
    );
  }
});
