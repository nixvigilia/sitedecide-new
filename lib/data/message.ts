import "server-only";

import type { Prisma } from "@/lib/generated/prisma/client";
import { prisma } from "@/lib/prisma";

export type StoredMessage = {
  id: string;
  role: string;
  parts: unknown[];
};

/** User-authored messages in the rolling window, across this account's chats. */
export async function countUserMessagesSince(userId: string, since: Date) {
  return prisma.message.count({
    where: {
      role: "user",
      createdAt: { gte: since },
      chat: { userId },
    },
  });
}

export async function findMessagesForChat(
  chatId: string,
  userId: string,
): Promise<StoredMessage[]> {
  const rows = await prisma.message.findMany({
    where: { chatId, chat: { userId } },
    orderBy: { createdAt: "asc" },
    select: { id: true, role: true, parts: true },
  });
  return rows.map((row) => ({
    id: row.id,
    role: row.role,
    parts: Array.isArray(row.parts) ? row.parts : [],
  }));
}

/**
 * Inserts new messages and updates ones already in this chat (an assistant
 * message can be continued across requests). A message id that belongs to a
 * different chat fails on the primary key instead of being overwritten.
 */
export async function saveChatMessages(
  chatId: string,
  messages: StoredMessage[],
) {
  if (messages.length === 0) return;

  const now = Date.now();
  await prisma.$transaction(async (tx) => {
    for (const [index, message] of messages.entries()) {
      const parts = message.parts as Prisma.InputJsonValue;
      const { count } = await tx.message.updateMany({
        where: { id: message.id, chatId },
        data: { parts },
      });
      if (count === 0) {
        await tx.message.create({
          data: {
            id: message.id,
            chatId,
            role: message.role,
            parts,
            // Keeps insertion order stable when a batch lands in the same millisecond.
            createdAt: new Date(now + index),
          },
        });
      }
    }
  });
}

export async function findVotesForChat(chatId: string, userId: string) {
  return prisma.vote.findMany({
    where: { chatId, chat: { userId } },
    select: { messageId: true, isUpvoted: true },
  });
}

export async function upsertVoteForUser(input: {
  chatId: string;
  messageId: string;
  userId: string;
  isUpvoted: boolean;
}) {
  const message = await prisma.message.findFirst({
    where: {
      id: input.messageId,
      chatId: input.chatId,
      role: "assistant",
      chat: { userId: input.userId },
    },
    select: { id: true },
  });
  if (!message) return null;

  return prisma.vote.upsert({
    where: {
      chatId_messageId: { chatId: input.chatId, messageId: input.messageId },
    },
    create: {
      chatId: input.chatId,
      messageId: input.messageId,
      isUpvoted: input.isUpvoted,
    },
    update: { isUpvoted: input.isUpvoted },
    select: { messageId: true, isUpvoted: true },
  });
}
