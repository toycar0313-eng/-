import fs from "fs";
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

// 사진 한 장을 분석해 주어진 공종 카테고리 목록 중 가장 적합한 카테고리를 예측한다.
// 사용자는 이 예측 결과를 화면에서 확인하고 최종 확정/수정할 수 있다.
export async function classifyImage(filePath, mimeType, categories) {
  const client = getClient();
  if (!client) {
    return {
      category: null,
      confidence: 0,
      reason: "ANTHROPIC_API_KEY가 설정되지 않아 AI 자동분류를 사용할 수 없습니다. 직접 선택 모드를 이용해주세요."
    };
  }

  const imageData = fs.readFileSync(filePath).toString("base64");
  const categoryList = categories.join(", ");

  try {
    const message = await client.messages.create({
      model: MODEL,
      max_tokens: 300,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "image",
              source: { type: "base64", media_type: mimeType, data: imageData }
            },
            {
              type: "text",
              text:
                `다음은 건설 현장에서 촬영한 사진입니다. 아래 공종 카테고리 목록 중 이 사진에 가장 적합한 ` +
                `카테고리 하나를 선택하세요.\n카테고리 목록: ${categoryList}\n\n` +
                `반드시 아래 JSON 형식으로만 답하세요 (다른 설명 문장 없이):\n` +
                `{"category": "카테고리 목록 중 하나", "confidence": 0과 1 사이 숫자, "reason": "선택 이유 한 문장(한국어)"}`
            }
          ]
        }
      ]
    });

    const text = message.content?.[0]?.text ?? "";
    const parsed = JSON.parse(extractJson(text));
    if (!categories.includes(parsed.category)) {
      parsed.category = "기타";
    }
    return parsed;
  } catch (err) {
    return {
      category: null,
      confidence: 0,
      reason: "AI 분류 중 오류가 발생했습니다: " + err.message
    };
  }
}
