import Logger from "./Logger";

export const translateText = async (
  text: string,
  targetLanguages: string[],
  model: string = "gpt-4.1-mini",
): Promise<Record<string, string> | undefined> => {
  try {
    if (!text || targetLanguages.length === 0) {
      return undefined;
    }
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.EXPO_PUBLIC_OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: "system",
            content:
              "You are a professional translation engine. Return translation only, no explanation.",
          },
          {
            role: "user",
            content: `Translate the following text into multiple languages.\n\nText: "${text}"\n\nTarget languages: ${targetLanguages.join(
              ", ",
            )}\n\nReturn JSON with language_code: translated_text.`,
          },
        ],
      }),
    });

    if (!response.ok) {
      throw new Error(`OpenAI translation API error: ${response.status}`);
    }

    const result = await response.json();

    const content = result?.choices?.[0]?.message?.content;
    if (typeof content !== "string") {
      Logger.error("api/translate.ts:translateText: Invalid response content", {
        rawResult: result,
        contentType: typeof content,
      });
      return undefined;
    }

    let jsonString = content;

    // Handle case where OpenAI returns JSON in markdown code block
    // Example: ```json\n{...}\n``` or ```\n{...}\n```
    const codeBlockMatch = jsonString.match(/```(?:json)?\s*\n([\s\S]*?)\n```/);
    if (codeBlockMatch) {
      jsonString = codeBlockMatch[1].trim();
    } else {
      // If no code block, trim whitespace
      jsonString = jsonString.trim();
    }

    return JSON.parse(jsonString);
  } catch (error) {
    Logger.error("api/translate.ts:translateText:", error);
    return undefined;
  }
};
