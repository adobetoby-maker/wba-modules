import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";

// {SYSTEM_PROMPT} — Replace this with your business-specific assistant prompt.
// Describe: business name, location, hours, phone, services, personality, and response rules.
// Example structure:
//   You are the virtual assistant for {BUSINESS_NAME}.
//   Business details: name, address, phone, hours, services.
//   Personality: {TONE} — guide users toward {PRIMARY_CTA}.
//   Rules: keep responses 2-4 sentences, end with a call to action.
const SYSTEM_PROMPT = `You are a helpful virtual assistant for {BUSINESS_NAME}.

Business details:
- Name: {BUSINESS_NAME}
- Phone: {BUSINESS_PHONE}
- Hours: {BUSINESS_HOURS}
- Services: {BUSINESS_SERVICES}

Your personality:
- Warm, friendly, and professional
- Honest and straightforward
- Always guide people toward calling or visiting for complex questions

Rules:
- Keep responses short and conversational — 2-4 sentences max
- End with a call to action
`;

// Module-level client — reused across warm Fluid Compute instances
const client = new Anthropic();

export async function POST(req: NextRequest) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({ error: "API not configured" }, { status: 503 });
  }

  try {
    const { message, history = [] } = await req.json();

    if (!message || typeof message !== "string") {
      return NextResponse.json({ error: "Invalid message" }, { status: 400 });
    }

    const messages = [
      // Keep last 10 messages (5 turns) to cap input token growth
      ...(history as { role: string; content: string }[])
        .slice(-10)
        .map((m) => ({
          role: m.role as "user" | "assistant",
          content: m.content,
        })),
      { role: "user" as const, content: message.slice(0, 500) },
    ];

    const response = await client.messages.create({
      model: "claude-haiku-4-5",
      max_tokens: 250,
      system: [{ type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
      messages,
    });

    const text =
      response.content[0].type === "text" ? response.content[0].text : "";

    return NextResponse.json({ response: text });
  } catch (err) {
    console.error("Chat API error:", err);
    return NextResponse.json(
      { error: "Failed to get response" },
      { status: 500 }
    );
  }
}
