import exifr from "exifr";

// 사진의 EXIF 메타데이터에서 촬영 날짜/시간을 추출한다.
// 실패하거나 EXIF가 없으면 null을 반환하며, 이 경우 사용자가 입력한 날짜를 사용한다.
export async function extractDateTime(filePath) {
  try {
    const data = await exifr.parse(filePath, ["DateTimeOriginal", "CreateDate"]);
    const dt = data?.DateTimeOriginal || data?.CreateDate;
    return dt ? new Date(dt) : null;
  } catch (err) {
    return null;
  }
}
