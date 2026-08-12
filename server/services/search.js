import Anthropic from "@anthropic-ai/sdk";

const MODEL = "claude-sonnet-5";

function extractJson(text) {
  const match = text.match(/\{[\s\S]*\}/);
  return match ? match[0] : text;
}

function getClient() {
  if (!process.env.ANTHROPIC_API_KEY) return null;
  return new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
}

// 저장된 모든 사진의 메타데이터(공종/날짜/현장/메모 등)를 바탕으로
// 자연어 질문에 맞는 사진을 AI가 골라주고 요약 답변을 생성한다.
export async function searchPhotos(query, photos) {
  const client = getClient();
  if (!client) {
    return {
      answer:
        "ANTHROPIC_API_KEY가 설정되지 않아 AI 검색을 사용할 수 없습니다. 갤러리 화면의 카테고리/날짜 필터를 이용해주세요.",
      matchedIds: []
    };
  }

  const compact = photos.map((p) => ({
    id: p.id,
    category: p.category,
    date: p.date,
    shift: p.shift,
    site: p.site || "",
    memo: p.memo || "",
    uploader: p.uploader || "",
    aiReason: p.aiReason || ""
  }));

  try {
    const message = await client.messages.create({
      model: MODEL,
      max_tokens: 1024,
      messages: [
        {
          role: "user",
          content:
            `당신은 건설 현장 사진 아카이브 검색 도우미입니다. 아래는 저장된 사진들의 메타데이터 목록(JSON)입니다.\n\n` +
            `${JSON.stringify(compact)}\n\n` +
            `오늘 날짜: ${new Date().toISOString().slice(0, 10)}\n` +
            `사용자 질문: "${query}"\n\n` +
            `이 질문에 가장 부합하는 사진들을 목록에서 골라 아래 JSON 형식으로만 답하세요 (다른 설명 문장 없이):\n` +
            `{"answer": "사용자에게 보여줄 한국어 요약 답변", "matchedIds": ["id1", "id2", ...]}\n` +
            `조건에 맞는 사진이 없으면 matchedIds는 빈 배열로 답하세요.`
        }
      ]
    });

    const text = message.content?.[0]?.text ?? "";
    return JSON.parse(extractJson(text));
  } catch (err) {
    return {
      answer: "AI 검색 중 오류가 발생했습니다: " + err.message,
      matchedIds: []
    };
  }
}
