import {
  convertToModelMessages,
  generateText,
  isStepCount,
  readUIMessageStream,
  streamText,
  validateUIMessages,
} from "ai";
import { after } from "next/server";
import { z } from "zod";

import { buildLocationAdviserInstructions } from "@/lib/ai/agents/location-adviser";
import { latestAssessment } from "@/lib/assessment/from-messages";
import { latestSiteContext } from "@/lib/site-context/from-messages";
import {
  latestDemographicsResearch,
  latestMarketResearch,
  messageAsksForDemographics,
  messageAsksToShowBarangays,
  otherSiteDemographicsNote,
} from "@/lib/ai/research-from-messages";
import { titleWriterInstructions } from "@/lib/ai/agents/title-writer";
import { getChatModel } from "@/lib/ai/models";
import { createSiteDecideTools } from "@/lib/ai/tools";
import type { SiteDecideUIMessage } from "@/lib/ai/types";
import { notifyAiBudgetIfNeeded } from "@/lib/ai/notify-budget-if-needed";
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
import { resolveBusinessCategoryId } from "@/lib/map/categories";
import { latestMapView } from "@/lib/map/from-messages";
import { operatingModelSchema, parseOperatingModel } from "@/lib/assessment/operating-model";
import { mapViewSchema } from "@/lib/map/schema";
import {
  CHAT_RATE_WINDOW_MS,
  isChatBodyTooLarge,
  MAX_USER_MESSAGES_PER_HOUR,
} from "@/lib/security/chat-limits";
import { recordApp, recordAudit, recordSecurity } from "@/lib/logging/record";
import { toPublicErrorMessage } from "@/lib/security/public-error";

/** Demographics/tool-heavy first turns can run well past a minute before the model replies. */
export const maxDuration = 300;

const requestSchema = z.object({
  id: z.uuid(),
  mapView: mapViewSchema.nullable().optional(),
  businessCategory: z
    .string()
    .max(80)
    .optional()
    .transform((value) => resolveBusinessCategoryId(value) ?? undefined),
  operatingModel: operatingModelSchema.nullable().optional(),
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

  const { id: chatId, message, mapView: clientMapView, businessCategory, operatingModel } = parsed.data;
  const userText = message.parts.map((part) => part.text).join("\n").trim();
  const userId = user.id;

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
      operatingModel: operatingModel ?? undefined,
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
      operatingModel: operatingModel ?? null,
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
  const activeOperatingModel = operatingModel ?? parseOperatingModel(existingChat?.operatingModel);
  const lockedSite = mapView?.markers.find((marker) => marker.kind === "site") ?? null;
  const tools = createSiteDecideTools({
    userId: user.id,
    chatId,
    lockedMap: mapView,
    businessCategoryId: activeBusinessCategory,
    operatingModel: activeOperatingModel,
    previousAssessment: lockedSite
      ? latestAssessment(previousMessages as SiteDecideUIMessage[], lockedSite)
      : null,
    previousSiteContext: lockedSite
      ? latestSiteContext(previousMessages as SiteDecideUIMessage[], lockedSite)
      : null,
    previousResearch: lockedSite
      ? latestDemographicsResearch(previousMessages as SiteDecideUIMessage[], lockedSite)
      : null,
    previousMarket: lockedSite
      ? latestMarketResearch(previousMessages as SiteDecideUIMessage[], lockedSite)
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

  const previousResearchSite = latestDemographicsResearch(previousMessages as SiteDecideUIMessage[])?.site ?? null;
  const instructions = await buildLocationAdviserInstructions(
    mapView,
    activeBusinessCategory,
    lockedSite ? otherSiteDemographicsNote(previousResearchSite, lockedSite) : null,
    activeOperatingModel,
  );

  const responseMessageId = crypto.randomUUID();
  let assistantCompletionAudited = false;

  /** Always upsert so a cancelled client stream cannot block a later, complete save. */
  async function saveAssistantMessage(
    responseMessage: SiteDecideUIMessage,
    options?: { recordCompletion?: boolean },
  ) {
    await saveChatMessages(chatId, [responseMessage]);
    await touchChatForUser(chatId, userId);
    if (options?.recordCompletion && !assistantCompletionAudited) {
      assistantCompletionAudited = true;
      await recordAudit({
        action: "chat.message.completed",
        actorId: userId,
        resourceType: "message",
        resourceId: responseMessage.id,
        metadata: { chatId },
      });
    }
  }

  const result = streamText({
    model: getChatModel(),
    instructions,
    messages: await convertToModelMessages(messages, { tools }),
    tools,
    stopWhen: isStepCount(12),
    prepareStep: ({ stepNumber }) => {
      if (stepNumber === 0 && lockedSite && messageAsksToShowBarangays(userText)) {
        return { toolChoice: { type: "tool", toolName: "showBarangays" } };
      }
      if (stepNumber === 0 && lockedSite && messageAsksForDemographics(userText)) {
        return { toolChoice: { type: "tool", toolName: "researchDemographics" } };
      }
      return {};
    },
  });

  const uiStreamOptions = {
    originalMessages: messages,
    generateMessageId: () => responseMessageId,
  };

  // Persist from a dedicated UI stream branch so replies survive client disconnect
  // (refresh/navigation) in production, where response-stream onFinish may not run.
  after(async () => {
    try {
      const uiStream = result.toUIMessageStream(uiStreamOptions);
      let responseMessage: SiteDecideUIMessage | undefined;
      for await (const snapshot of readUIMessageStream({ stream: uiStream })) {
        responseMessage = snapshot as SiteDecideUIMessage;
      }
      if (responseMessage?.role === "assistant") {
        await saveAssistantMessage(responseMessage, { recordCompletion: true });
      }
    } catch (error) {
      void notifyAiBudgetIfNeeded(error, { chatId });
      void recordApp({
        level: "error",
        service: "chat",
        error,
        actorId: userId,
        metadata: { operation: "persist_assistant_message", chatId },
      });
    }
  });

  return result.toUIMessageStreamResponse({
    ...uiStreamOptions,
    // Demographics starters force a tool step before the reply; persist after each step so a
    // long first turn still leaves a reloadable assistant message (tools and/or text).
    onStepFinish: async ({ responseMessage }) => {
      await saveAssistantMessage(responseMessage as SiteDecideUIMessage);
    },
    onFinish: async ({ responseMessage, isCancelled, outcome }) => {
      const completed = outcome?.status === "completed" && !isCancelled;
      await saveAssistantMessage(responseMessage as SiteDecideUIMessage, { recordCompletion: completed });
    },
    onError: (error) => {
      void notifyAiBudgetIfNeeded(error, { chatId });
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
    void notifyAiBudgetIfNeeded(error, { chatId });
    await recordApp({
      level: "error",
      service: "chat.title",
      error,
      actorId: userId,
      metadata: { chatId },
    });
  }
}
