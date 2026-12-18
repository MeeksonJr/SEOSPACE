import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { checkAndConsumeServerQuota } from "@/lib/auth/session";

export async function POST(req: NextRequest) {
  try {
    const quota = checkAndConsumeServerQuota(req, "byok");
    if (!quota.allowed) {
      return NextResponse.json(
        { ok: false, error: quota.error, code: quota.code },
        { status: quota.status }
      );
    }

    const body = await req.json();
    const { provider, apiKey } = body || {};

    if (!apiKey || typeof apiKey !== "string" || apiKey.trim().length < 8) {
      return NextResponse.json(
        { ok: false, error: "API key must be at least 8 characters long." },
        { status: 400 }
      );
    }

    const cleanKey = apiKey.trim();
    const start = Date.now();

    if (provider === "gemini") {
      try {
        const ai = new GoogleGenAI({ apiKey: cleanKey });
        const modelsToTest = [
          "gemini-3.5-flash",
          "gemini-3.5-flash-lite",
          "gemini-3.8-flash",
          "gemini-3.1-flash-lite",
        ];

        let verified = false;
        let lastError = "";

        for (const model of modelsToTest) {
          try {
            const res = await ai.models.generateContent({
              model,
              contents: "Respond with the word: PONG",
            });
            if (res.text && res.text.length > 0) {
              verified = true;
              break;
            }
          } catch (err: unknown) {
            lastError = err instanceof Error ? err.message : String(err);
          }
        }

        if (verified) {
          return NextResponse.json({
            ok: true,
            provider: "gemini",
            latencyMs: Date.now() - start,
            message: "Gemini API key is active, valid, and connected.",
          });
        }

        return NextResponse.json(
          {
            ok: false,
            error:
              lastError ||
              "Could not verify Gemini key. Check permissions or billing tier.",
          },
          { status: 400 }
        );
      } catch (err: unknown) {
        return NextResponse.json(
          {
            ok: false,
            error: err instanceof Error ? err.message : "Invalid Gemini key",
          },
          { status: 400 }
        );
      }
    }

    if (provider === "openai") {
      try {
        const res = await fetch("https://api.openai.com/v1/models", {
          headers: {
            Authorization: `Bearer ${cleanKey}`,
          },
          signal: AbortSignal.timeout(6000),
        });

        if (res.ok) {
          return NextResponse.json({
            ok: true,
            provider: "openai",
            latencyMs: Date.now() - start,
            message: "OpenAI API key verified successfully.",
          });
        }

        const errData = await res.json().catch(() => ({}));
        return NextResponse.json(
          {
            ok: false,
            error:
              errData?.error?.message ||
              `OpenAI verification failed with status ${res.status}`,
          },
          { status: 400 }
        );
      } catch (err: unknown) {
        return NextResponse.json(
          {
            ok: false,
            error:
              err instanceof Error
                ? err.message
                : "Failed to connect to OpenAI endpoint",
          },
          { status: 400 }
        );
      }
    }

    return NextResponse.json(
      { ok: false, error: "Unsupported provider. Choose 'gemini' or 'openai'." },
      { status: 400 }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Internal verification error",
      },
      { status: 500 }
    );
  }
}
