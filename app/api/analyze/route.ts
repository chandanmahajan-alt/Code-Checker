import { NextResponse } from "next/server";
import { GoogleGenAI, Type, Schema } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const analysisSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    quality_score: { type: Type.INTEGER },
    summary: { type: Type.STRING },
    issues: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          category: {
            type: Type.STRING,
            enum: ["Syntax", "Bug", "Security", "Performance", "Best Practice"],
          },
          severity: {
            type: Type.STRING,
            enum: ["High", "Medium", "Low"],
          },
          start_line: { type: Type.INTEGER },
          end_line: { type: Type.INTEGER },
          title: { type: Type.STRING },
          simple_explanation: { type: Type.STRING },
          fix_suggestion: { type: Type.STRING },
        },
        required: [
          "id",
          "category",
          "severity",
          "start_line",
          "end_line",
          "title",
          "simple_explanation",
          "fix_suggestion",
        ],
      },
    },
    improved_code: { type: Type.STRING },
  },
  required: ["quality_score", "summary", "issues", "improved_code"],
};

export async function POST(req: Request) {
  try {
    const { code, language, mode } = await req.json();

    if (!code || !code.trim()) {
      return NextResponse.json({ error: "Code cannot be empty" }, { status: 400 });
    }

    const numberedCode = code
      .split("\n")
      .map((line: string, idx: number) => `${idx + 1}: ${line}`)
      .join("\n");

    const toneInstruction =
      mode === "beginner"
        ? "Explain every issue in very simple, jargon-free language suitable for a complete beginner."
        : "Provide concise, technical explanations suitable for a software developer.";

    const prompt = `
Analyze the following ${language} code for syntax errors, logical bugs, security vulnerabilities, and code quality issues.
${toneInstruction}

Grading Rubric for quality_score (0 to 100):
- 90-100: Clean, secure, handles edge cases.
- 70-89: Functional with minor improvements needed.
- 40-69: Logical bugs, missing error handling, or moderate security risks.
- 0-39: Syntax errors (won't run) or critical security flaws.

Code (with line numbers):
\`\`\`${language}
${numberedCode}
\`\`\`
`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: analysisSchema,
        temperature: 0.2,
      },
    });

    const result = JSON.parse(response.text || "{}");
    return NextResponse.json(result);
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to analyze code" },
      { status: 500 }
    );
  }
}