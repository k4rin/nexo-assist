import { NextRequest, NextResponse } from "next/server";
import { requireSessionUser } from "@/lib/session";
import {
  getConversationHistory,
  saveMessage,
} from "@/services/conversation.service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(
  request: NextRequest,
  context: RouteContext
) {
  try {
    await requireSessionUser(["ANALYST"]);
    const { id } = await context.params;
    const body = await request.json();

    if (
      typeof body.content !== "string" ||
      !body.content.trim()
    ) {
      return NextResponse.json(
        { error: "O conteúdo da mensagem é obrigatório." },
        { status: 400 }
      );
    }

    const conversation = await getConversationHistory(id);

    if (!conversation) {
      return NextResponse.json(
        { error: "Conversa não encontrada." },
        { status: 404 }
      );
    }

    if (
      conversation.status !== "WAITING_ANALYST" &&
      conversation.status !== "ANALYST"
    ) {
      return NextResponse.json(
        { error: "Esta conversa não está disponível para atendimento." },
        { status: 409 }
      );
    }

    const message = await saveMessage({
      conversationId: id,
      content: body.content.trim(),
      sender: "ANALYST",
    });

    return NextResponse.json({ message }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json(
        { error: "Não autenticado." },
        { status: 401 }
      );
    }

    if (error instanceof Error && error.message === "FORBIDDEN") {
      return NextResponse.json(
        { error: "Acesso não permitido." },
        { status: 403 }
      );
    }

    console.error("Erro ao salvar mensagem do analista:", error);

    return NextResponse.json(
      { error: "Erro interno ao salvar mensagem." },
      { status: 500 }
    );
  }
}