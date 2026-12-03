import { env } from "../config/env";
import { AppError } from "./errors";

type GeminiResponse = {
  candidates?: { content?: { parts?: { text?: string }[] } }[];
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Overload or transient server problems: worth trying the same model again
const RETRYABLE = new Set([500, 502, 503, 504]);

export async function generateJson(prompt: string): Promise<unknown> {
  if (!env.GEMINI_API_KEY) {
    throw new AppError(503, "AI is not configured on the server");
  }

  const models = [env.GEMINI_MODEL, env.GEMINI_FALLBACK_MODEL].filter(
    (m): m is string => Boolean(m)
  );
  let lastStatus = 0;
  let blockedByLocation = false;

  for (const model of models) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

    for (let attempt = 0; attempt < 3; attempt++) {
      if (attempt > 0) await sleep(1000 * 2 ** (attempt - 1)); // waits 1s, then 2s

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
          signal: AbortSignal.timeout(20_000),
        });
      } catch {
        lastStatus = 504;
        continue; // timed out: try again
      }

      if (res.ok) {
        const data = (await res.json()) as GeminiResponse;
        const text =
          data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
        const cleaned = text.replace(/^```(?:json)?\s*|\s*```$/g, "").trim();
        return JSON.parse(cleaned);
      }

      lastStatus = res.status;
      const errorText = (await res.text()).slice(0, 300);
      console.error(`Gemini ${model} error`, res.status, errorText);
      if (errorText.includes("location is not supported")) blockedByLocation = true;


      // Retry the same model only for temporary problems; otherwise move to the next model
      if (!RETRYABLE.has(res.status)) break;
    }
  }

  if (blockedByLocation) {
    throw new AppError(503, "AI isn't available from this server's region right now");
  }

  if (lastStatus === 429) {
    throw new AppError(429, "AI quota reached, please try again shortly");
  }
  if (lastStatus >= 500) {
    throw new AppError(503, "AI is busy right now, please try again in a moment");
  }
  throw new AppError(502, "AI service error");
}