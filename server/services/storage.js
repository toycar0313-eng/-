import fs from "fs";
import path from "path";

const DATA_DIR = path.join(process.cwd(), "data");
export const STAGING_DIR = path.join(DATA_DIR, "staging");
export const PHOTOS_DIR = path.join(DATA_DIR, "photos");

export function ensureDirs() {
  for (const dir of [DATA_DIR, STAGING_DIR, PHOTOS_DIR]) {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  }
}

export function categoryDir(category) {
  const dir = path.join(PHOTOS_DIR, category);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

// 스테이징에 임시 저장된 원본 파일을 확정된 공종 폴더로 이동한다.
// (원본 파일 데이터는 그대로 유지되며 위치만 이동한다 — 훼손 없음)
export function moveToCategory(stagingPath, category, filename) {
  const dir = categoryDir(category);
  const dest = path.join(dir, filename);
  fs.renameSync(stagingPath, dest);
  return dest;
}
