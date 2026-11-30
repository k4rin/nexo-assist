import { NextRequest, NextResponse } from "next/server";
import { requireSessionUser } from "@/lib/session";
import { getOrCreateConversation, saveMessage } from "@/services/conversation.service";

export async function POST(request: NextRequest) {
  try {
    const user = await requireSessionUser(["EMPLOYEE"]);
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

    const conversation = await getOrCreateConversation(user.id);

    const message = await saveMessage({
      conversationId: conversation.id,
      content: body.content.trim(),
      sender: "EMPLOYEE",
      employeeId: user.id,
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

    console.error("Erro ao salvar mensagem:", error);

    return NextResponse.json(
      { error: "Erro interno ao salvar mensagem." },
      { status: 500 }
    );
  }
}