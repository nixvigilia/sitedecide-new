import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  generateText,
  isStepCount,
  streamText,
  toUIMessageStream,
  validateUIMessages,
} from "ai";
import { after } from "next/server";
import { z } from "zod";

import { buildLocationAdviserInstructions } from "@/lib/ai/agents/location-adviser";
import { latestAssessment } from "@/lib/assessment/from-messages";
import { titleWriterInstructions } from "@/lib/ai/agents/title-writer";
import { getChatModel } from "@/lib/ai/models";
import { createSiteDecideTools } from "@/lib/ai/tools";
import type { SiteDecideUIMessage } from "@/lib/ai/types";
import { getAiChatProvider } from "@/lib/ai/provider";
import { getSessionUser } from "@/lib/auth";
import {
  chatIdExists,
  createChat,
  findChatForUser,
  touchChatForUser,
  updateChatMapSessionForUser,
  updateChatTitleForUser,
} from "@/lib/data/chat";
import { parseChatMapState } from "@/lib/map/chat-session";
import { countUserMessagesSince, findMessagesForChat, saveChatMessages } from "@/lib/data/message";
import { findBusinessCategory } from "@/lib/map/categories";
import { latestMapView } from "@/lib/map/from-messages";
import { mapViewSchema } from "@/lib/map/schema";
import {
  CHAT_RATE_WINDOW_MS,
  isChatBodyTooLarge,
  MAX_USER_MESSAGES_PER_HOUR,
} from "@/lib/security/chat-limits";
import { recordApp, recordAudit, recordSecurity } from "@/lib/logging/record";
import { toPublicErrorMessage } from "@/lib/security/public-error";

export const maxDuration = 60;

const requestSchema = z.object({
  id: z.uuid(),
  mapView: mapViewSchema.nullable().optional(),
  businessCategory: z
    .string()
    .max(60)
    .optional()
    .transform((value) => findBusinessCategory(value)?.id ?? undefined),
  message: z.object({
    id: z.string().min(1).max(128),
    role: z.literal("user"),
    parts: z
      .array(z.object({ type: z.literal("text"), text: z.string().min(1).max(8_000) }))
      .min(1)
      .max(20),
  }),
});

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rawBody = await request.text().catch(() => "");
  if (isChatBodyTooLarge(request, rawBody)) {
    await recordSecurity({
      classification: "input.invalid",
      actorId: user.id,
      metadata: { reason: "body_too_large", route: "chat" },
    });
    return Response.json({ error: "Invalid request" }, { status: 400 });
  }

  let body: unknown = null;
  try {
    body = rawBody ? JSON.parse(rawBody) : null;
  } catch {
    body = null;
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    await recordSecurity({
      classification: "input.invalid",
      actorId: user.id,
      metadata: { reason: "invalid_body", route: "chat" },
    });
    return Response.json({ error: "Invalid request" }, { status: 400 });
  }

  const { id: chatId, message, mapView: clientMapView, businessCategory } = parsed.data;
  const userText = message.parts.map((part) => part.text).join("\n").trim();

  const since = new Date(Date.now() - CHAT_RATE_WINDOW_MS);
  const recentMessages = await countUserMessagesSince(user.id, since);
  if (recentMessages >= MAX_USER_MESSAGES_PER_HOUR) {
    await recordSecurity({
      classification: "rate_limit.exceeded",
      actorId: user.id,
      metadata: { route: "chat", limit: MAX_USER_MESSAGES_PER_HOUR },
    });
    return Response.json({ error: "Too many requests. Try again later." }, { status: 429 });
  }

  const existingChat = await findChatForUser(chatId, user.id);
  if (!existingChat) {
    if (await chatIdExists(chatId)) {
      await recordSecurity({
        classification: "authz.cross_user",
        actorId: user.id,
        metadata: { resourceType: "chat", resourceId: chatId },
      });
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }
    await createChat({
      id: chatId,
      userId: user.id,
      title: provisionalTitle(userText),
      mapState: clientMapView ?? undefined,
      businessCategoryId: businessCategory ?? null,
    });
    await recordAudit({
      action: "chat.created",
      actorId: user.id,
      resourceType: "chat",
      resourceId: chatId,
    });
    after(() => generateChatTitle(chatId, user.id, userText));
  } else if (clientMapView !== undefined) {
    await updateChatMapSessionForUser(chatId, user.id, {
      mapState: clientMapView,
      businessCategoryId: businessCategory ?? null,
    });
    await recordAudit({
      action: "chat.map_session.update",
      actorId: user.id,
      resourceType: "chat",
      resourceId: chatId,
    });
  }

  const previousMessages = await findMessagesForChat(chatId, user.id);
  const persistedMap = parseChatMapState(existingChat?.mapState);
  const mapView =
    clientMapView != null ? clientMapView : persistedMap ?? latestMapView(previousMessages as SiteDecideUIMessage[]);
  const activeBusinessCategory = businessCategory ?? existingChat?.businessCategoryId ?? null;
  const lockedSite = mapView?.markers.find((marker) => marker.kind === "site") ?? null;
  const tools = createSiteDecideTools({
    userId: user.id,
    chatId,
    lockedMap: mapView,
    businessCategoryId: activeBusinessCategory,
    previousAssessment: lockedSite
      ? latestAssessment(previousMessages as SiteDecideUIMessage[], lockedSite)
      : null,
  });
  let messages: SiteDecideUIMessage[];
  try {
    messages = await validateUIMessages<SiteDecideUIMessage>({
      messages: [...previousMessages, message],
      tools,
    });
  } catch (error) {
    await recordApp({
      level: "warn",
      service: "chat",
      error,
      actorId: user.id,
      metadata: { operation: "validate_messages", chatId },
    });
    await recordSecurity({
      classification: "input.invalid",
      actorId: user.id,
      metadata: { reason: "invalid_messages", route: "chat" },
    });
    return Response.json({ error: "Invalid request" }, { status: 400 });
  }

  await saveChatMessages(chatId, [message]);

  const instructions = buildLocationAdviserInstructions(mapView, activeBusinessCategory);

  const result = streamText({
    model: getChatModel(),
    instructions,
    messages: await convertToModelMessages(messages, { tools }),
    tools,
    stopWhen: isStepCount(8),
  });

  // Finish and persist the response even if the client disconnects.
  void result.consumeStream();

  return createUIMessageStreamResponse({
    stream: toUIMessageStream<typeof tools, SiteDecideUIMessage>({
      stream: result.stream,
      tools,
      originalMessages: messages,
      generateMessageId: () => crypto.randomUUID(),
      onEnd: async ({ responseMessage }) => {
        await saveChatMessages(chatId, [responseMessage]);
        await touchChatForUser(chatId, user.id);
        await recordAudit({
          action: "chat.message.completed",
          actorId: user.id,
          resourceType: "message",
          resourceId: responseMessage.id,
          metadata: { chatId },
        });
      },
      onError: (error) => {
        void recordApp({
          level: "error",
          service: "llm",
          error,
          actorId: user.id,
          metadata: { provider: getAiChatProvider(), chatId },
        });
        return toPublicErrorMessage(
          error,
          "Something went wrong while generating a response. Please try again.",
        );
      },
    }),
  });
}

function provisionalTitle(text: string) {
  const firstLine = text.split("\n")[0].trim();
  return firstLine.length > 60 ? `${firstLine.slice(0, 57)}…` : firstLine || "New chat";
}

async function generateChatTitle(chatId: string, userId: string, text: string) {
  try {
    const { text: title } = await generateText({
      model: getChatModel(),
      instructions: titleWriterInstructions,
      prompt: text.slice(0, 2_000),
      maxOutputTokens: 24,
    });
    const cleaned = title.trim().replace(/^["']|["'.]$/g, "").slice(0, 80);
    if (cleaned) {
      await updateChatTitleForUser(chatId, userId, cleaned);
    }
  } catch (error) {
    await recordApp({
      level: "error",
      service: "chat.title",
      error,
      actorId: userId,
      metadata: { chatId },
    });
  }
}
