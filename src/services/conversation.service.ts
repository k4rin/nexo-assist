import { prisma } from "@/lib/prisma";

export async function createConversation(employeeId: string) {
  return prisma.conversation.create({
    data: {
      employeeId,
      status: "AGENT",
    },
  });
}
import { MessageSender } from "@/generated/prisma/client";

interface SaveMessageInput {
  conversationId: string;
  content: string;
  sender: MessageSender;
  employeeId?: string;
  ticketId?: string;
}

export async function saveMessage(input: SaveMessageInput) {
  return prisma.$transaction(async (tx) => {
    const message = await tx.message.create({
      data: {
        conversationId: input.conversationId,
        content: input.content,
        sender: input.sender,
        employeeId: input.employeeId,
        ticketId: input.ticketId,
      },
    });

    await tx.conversation.update({
      where: {
        id: input.conversationId,
      },
      data: {
        messageCount: {
          increment: 1,
        },
      },
    });

    return message;
  });
}
export async function getOrCreateConversation(employeeId: string) {
  const existingConversation = await prisma.conversation.findFirst({
    where: {
      employeeId,
      status: {
        not: "CLOSED",
      },
    },
    include: {
      messages: {
        orderBy: {
          createdAt: "asc",
        },
      },
    },
    orderBy: {
      updatedAt: "desc",
    },
  });

  if (existingConversation) {
    return existingConversation;
  }

  return createConversation(employeeId);
}
export async function getConversationHistory(conversationId: string) {
  return prisma.conversation.findUnique({
    where: {
      id: conversationId,
    },
    include: {
      messages: {
        orderBy: {
          createdAt: "asc",
        },
      },
    },
  });
}
export async function transferConversationToAnalyst(
  conversationId: string
) {
  return prisma.$transaction(async (tx) => {
    const updatedConversation = await tx.conversation.updateMany({
      where: {
        id: conversationId,
        status: "AGENT",
      },
      data: {
        status: "WAITING_ANALYST",
      },
    });

    if (updatedConversation.count === 0) {
      return null;
    }

    const message = await tx.message.create({
      data: {
        conversationId,
        content:
          "Sua conversa foi encaminhada para um analista. Aguarde enquanto alguém assume seu atendimento.",
        sender: "SYSTEM",
      },
    });

    await tx.conversation.update({
      where: {
        id: conversationId,
      },
      data: {
        messageCount: {
          increment: 1,
        },
      },
    });

    return message;
  });
}
export async function getWaitingAnalystConversations() {
  return prisma.conversation.findMany({
    where: {
      status: "WAITING_ANALYST",
    },
    include: {
      employee: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
      messages: {
        orderBy: {
          createdAt: "asc",
        },
      },
    },
    orderBy: {
      updatedAt: "asc",
    },
  });
}