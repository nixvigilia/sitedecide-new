import "server-only";

import { Prisma } from "@/lib/generated/prisma/client";
import { prisma } from "@/lib/prisma";

export async function findChatsByUserId(userId: string, limit = 50) {
  return prisma.chat.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    take: limit,
    select: { id: true, title: true, updatedAt: true },
  });
}

export type ChatSummary = Awaited<ReturnType<typeof findChatsByUserId>>[number];

export async function findChatForUser(chatId: string, userId: string) {
  return prisma.chat.findFirst({
    where: { id: chatId, userId },
    select: {
      id: true,
      title: true,
      mapState: true,
      businessCategoryId: true,
      operatingModel: true,
      createdAt: true,
      updatedAt: true,
    },
  });
}

/** True when the id is taken by any chat, including other users' chats. */
export async function chatIdExists(chatId: string) {
  const chat = await prisma.chat.findUnique({
    where: { id: chatId },
    select: { id: true },
  });
  return chat !== null;
}

export async function createChat(input: {
  id: string;
  userId: string;
  title: string;
  mapState?: Prisma.InputJsonValue | null;
  businessCategoryId?: string | null;
  operatingModel?: Prisma.InputJsonValue | null;
}) {
  return prisma.chat.create({
    data: {
      id: input.id,
      userId: input.userId,
      title: input.title,
      mapState: input.mapState ?? undefined,
      businessCategoryId: input.businessCategoryId ?? undefined,
      operatingModel: input.operatingModel ?? undefined,
    },
    select: { id: true, title: true },
  });
}

export async function updateChatMapSessionForUser(
  chatId: string,
  userId: string,
  input: {
    mapState: Prisma.InputJsonValue | null;
    businessCategoryId?: string | null;
    operatingModel?: Prisma.InputJsonValue | null;
  },
) {
  return prisma.chat.updateMany({
    where: { id: chatId, userId },
    data: {
      mapState: input.mapState === null ? Prisma.DbNull : input.mapState,
      ...(input.businessCategoryId !== undefined
        ? { businessCategoryId: input.businessCategoryId }
        : {}),
      ...(input.operatingModel !== undefined
        ? { operatingModel: input.operatingModel === null ? Prisma.DbNull : input.operatingModel }
        : {}),
    },
  });
}

export async function updateChatTitleForUser(
  chatId: string,
  userId: string,
  title: string,
) {
  return prisma.chat.updateMany({
    where: { id: chatId, userId },
    data: { title },
  });
}

export async function touchChatForUser(chatId: string, userId: string) {
  return prisma.chat.updateMany({
    where: { id: chatId, userId },
    data: { updatedAt: new Date() },
  });
}

export async function deleteChatForUser(chatId: string, userId: string) {
  return prisma.chat.deleteMany({ where: { id: chatId, userId } });
}
