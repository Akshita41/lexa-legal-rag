// ============================================================================
//  POST /api/chat  — the RAG answer endpoint (Server-Sent Events stream).
//
//  Flow:
//    1. Rate limit + validate.
//    2. Persist the user message.
//    3. Two-stage retrieval → ranked citations (with confidence).
//    4. Stream the answer from Claude Sonnet, grounded ONLY in those citations.
//    5. Persist the assistant message + citations.
//
//  SSE event protocol (one JSON object per "data:" line):
//    { type: "citations", citations: [...] }   // sent first, before any token
//    { type: "token", text: "..." }            // many, streamed
//    { type: "done" }                          // final
//    { type: "error", message: "..." }         // on failure
// ============================================================================
import * as Sentry from "@sentry/nextjs";

import { getSupabaseAdmin } from "@/lib/supabase";
import { getAnthropic, ANSWER_MODEL } from "@/lib/anthropic";
import { retrieve } from "@/lib/retrieval";
import { rateLimit, getClientId } from "@/lib/rateLimit";
import type { Citation } from "@/lib/types";

export const runtime = "nodejs";

function sse(obj: unknown): string {
  return `data: ${JSON.stringify(obj)}\n\n`;
}

// System prompt: force grounding + inline citation markers like [1], [2].
function buildSystemPrompt(citations: Citation[]): string {
  const sources = citations
    .map(
      (c, i) =>
        `[${i + 1}] ${c.document_name} (page ${c.page_number}, ${c.section}):\n${c.content}`,
    )
    .join("\n\n");

  return (
    "You are a meticulous legal research assistant. Answer the user's question " +
    "using ONLY the numbered sources below. Cite every claim inline with its " +
    "source number in square brackets, e.g. [1]. If multiple documents are " +
    "relevant, synthesise across them and make the cross-references explicit. " +
    "If the sources do not contain the answer, say so plainly — do not invent " +
    "law or facts.\n\nSOURCES:\n" +
    (sources || "(no relevant sources were found)")
  );
}

export async function POST(req: Request) {
  try {
    const rl = await rateLimit(getClientId(req), "chat", 20, 60);
    if (!rl.allowed) {
      return new Response(
        sse({ type: "error", message: "Rate limit reached. Please wait a moment." }),
        { status: 429, headers: { "Content-Type": "text/event-stream" } },
      );
    }

    const body = (await req.json()) as {
      conversationId?: string;
      message?: string;
    };
    const message = (body.message ?? "").trim();
    let conversationId = body.conversationId;

    if (!message) {
      return new Response(sse({ type: "error", message: "Empty message." }), {
        status: 400,
        headers: { "Content-Type": "text/event-stream" },
      });
    }

    const supabase = getSupabaseAdmin();

    // Create a conversation on the fly if none was supplied.
    if (!conversationId) {
      const { data, error } = await supabase
        .from("conversations")
        .insert({ title: message.slice(0, 60) })
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      conversationId = data.id as string;
    }

    // Persist the user message.
    await supabase.from("messages").insert({
      conversation_id: conversationId,
      role: "user",
      content: message,
    });

    // Stream the response.
    const stream = new ReadableStream({
      async start(controller) {
        const enc = new TextEncoder();
        const send = (o: unknown) => controller.enqueue(enc.encode(sse(o)));

        try {
          // Stage 1 + 2 retrieval.
          const citations = await retrieve(message);
          send({ type: "conversationId", conversationId });
          send({ type: "citations", citations });

          // Generate the grounded answer (streamed).
          const anthropic = getAnthropic();
          let fullAnswer = "";

          const llmStream = await anthropic.messages.stream({
            model: ANSWER_MODEL,
            max_tokens: 1500,
            system: buildSystemPrompt(citations),
            messages: [{ role: "user", content: message }],
          });

          for await (const event of llmStream) {
            if (
              event.type === "content_block_delta" &&
              event.delta.type === "text_delta"
            ) {
              fullAnswer += event.delta.text;
              send({ type: "token", text: event.delta.text });
            }
          }

          // Persist the assistant message with its citations.
          await supabase.from("messages").insert({
            conversation_id: conversationId,
            role: "assistant",
            content: fullAnswer,
            citations,
          });

          send({ type: "done" });
        } catch (err) {
          Sentry.captureException(err);
          send({
            type: "error",
            message:
              "Something went wrong while generating the answer. Please retry.",
          });
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  } catch (err) {
    Sentry.captureException(err);
    return new Response(
      sse({ type: "error", message: "Server error." }),
      { status: 500, headers: { "Content-Type": "text/event-stream" } },
    );
  }
}
