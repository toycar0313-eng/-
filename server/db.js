import fs from "fs";
import path from "path";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_FILE = path.join(DATA_DIR, "db.json");

const DEFAULT_CATEGORIES = [
  "터파기",
  "가설공사",
  "철근공사",
  "콘크리트공사",
  "거푸집공사",
  "방수공사",
  "조적공사",
  "마감공사",
  "안전관리",
  "기타"
];

function ensureDb() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(
      DB_FILE,
      JSON.stringify({ photos: [], categories: DEFAULT_CATEGORIES }, null, 2)
    );
  }
}

function readDb() {
  ensureDb();
  return JSON.parse(fs.readFileSync(DB_FILE, "utf-8"));
}

function writeDb(db) {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

export function getCategories() {
  return readDb().categories;
}

export function addCategory(name) {
  const db = readDb();
  if (!db.categories.includes(name)) {
    db.categories.push(name);
    writeDb(db);
  }
  return db.categories;
}

export function addPhoto(record) {
  const db = readDb();
  db.photos.push(record);
  writeDb(db);
  return record;
}

export function getPhotos(filters = {}) {
  const db = readDb();
  let list = db.photos;
  if (filters.category) list = list.filter((p) => p.category === filters.category);
  if (filters.uploader) list = list.filter((p) => p.uploader === filters.uploader);
  if (filters.site) list = list.filter((p) => (p.site || "").includes(filters.site));
  if (filters.dateFrom) list = list.filter((p) => p.date >= filters.dateFrom);
  if (filters.dateTo) list = list.filter((p) => p.date <= filters.dateTo);
  if (filters.shift) list = list.filter((p) => p.shift === filters.shift);
  return [...list].sort((a, b) => (b.date + b.shift).localeCompare(a.date + a.shift));
}

export function getAllPhotos() {
  return readDb().photos;
}

export function getPhotoById(id) {
  return readDb().photos.find((p) => p.id === id);
}

export function deletePhoto(id) {
  const db = readDb();
  const idx = db.photos.findIndex((p) => p.id === id);
  if (idx === -1) return null;
  const [removed] = db.photos.splice(idx, 1);
  writeDb(db);
  return removed;
}
