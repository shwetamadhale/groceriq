import { env } from "../config/env";
import { AppError } from "./errors";

type GeminiResponse = {
  candidates?: { content?: { parts?: { text?: string }[] } }[];
};

export async function generateJson(prompt: string): Promise<unknown> {
  if (!env.GEMINI_API_KEY) {
    throw new AppError(503, "AI is not configured on the server");
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${env.GEMINI_MODEL}:generateContent`;

  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": env.GEMINI_API_KEY,
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.7 },
      }),
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    throw new AppError(504, "AI request timed out");
  }

  if (res.status === 429) {
    throw new AppError(429, "AI quota reached, please try again shortly");
  }
  if (!res.ok) {
    console.error("Gemini error", res.status, await res.text());
    throw new AppError(502, "AI service error");
  }

  const data = (await res.json()) as GeminiResponse;
  const text =
    data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";

  const cleaned = text.replace(/^```(?:json)?\s*|\s*```$/g, "").trim();
  return JSON.parse(cleaned);
}