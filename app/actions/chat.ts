"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { requireUser } from "@/lib/auth";
import { recordAudit } from "@/lib/logging/record";
import { operatingModelSchema, type OperatingModel } from "@/lib/assessment/operating-model";
import { resolveBusinessCategoryId, type BusinessCategoryId } from "@/lib/map/categories";
import { mapViewSchema, type MapView } from "@/lib/map/schema";
import {
  deleteChatForUser,
  findChatsByUserId,
  updateChatMapSessionForUser,
} from "@/lib/data/chat";
import { upsertVoteForUser } from "@/lib/data/message";

const voteSchema = z.object({
  chatId: z.uuid(),
  messageId: z.string().min(1).max(128),
  isUpvoted: z.boolean(),
});

export async function listMyChats() {
  const user = await requireUser();
  return findChatsByUserId(user.id);
}

export async function voteOnMessage(input: z.input<typeof voteSchema>) {
  const user = await requireUser();
  const parsed = voteSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false as const };
  }
  const vote = await upsertVoteForUser({ ...parsed.data, userId: user.id });
  if (!vote) return { ok: false as const };
  await recordAudit({
    action: "chat.vote",
    actorId: user.id,
    resourceType: "message",
    resourceId: parsed.data.messageId,
    metadata: { chatId: parsed.data.chatId, isUpvoted: parsed.data.isUpvoted },
  });
  return { ok: true as const, vote };
}

export async function saveChatMapSession(input: {
  chatId: string;
  mapView: MapView | null;
  businessCategory: BusinessCategoryId | null;
  operatingModel?: OperatingModel | null;
}) {
  const user = await requireUser();
  if (!z.uuid().safeParse(input.chatId).success) return { ok: false as const };

  const mapState = input.mapView ? mapViewSchema.parse(input.mapView) : null;
  const businessCategoryId = resolveBusinessCategoryId(input.businessCategory);
  const operatingModel =
    input.operatingModel === undefined ? undefined : operatingModelSchema.nullable().parse(input.operatingModel);

  const updated = await updateChatMapSessionForUser(input.chatId, user.id, {
    mapState,
    businessCategoryId,
    operatingModel,
  });
  if (updated.count === 0) return { ok: false as const };
  await recordAudit({
    action: "chat.map_session.update",
    actorId: user.id,
    resourceType: "chat",
    resourceId: input.chatId,
  });
  return { ok: true as const };
}

export async function deleteChat(chatId: string, redirectTo?: string) {
  const user = await requireUser();
  if (!z.uuid().safeParse(chatId).success) return;
  const deleted = await deleteChatForUser(chatId, user.id);
  if (deleted.count > 0) {
    await recordAudit({
      action: "chat.deleted",
      actorId: user.id,
      resourceType: "chat",
      resourceId: chatId,
    });
  }
  if (redirectTo) {
    redirect(redirectTo);
  }
  refresh();
}
