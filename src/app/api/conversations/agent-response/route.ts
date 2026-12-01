
import { NextRequest, NextResponse } from "next/server";
import { requireSessionUser } from "@/lib/session";
import {
  getOrCreateConversation,
  saveMessage,
} from "@/services/conversation.service";
import { getEmployeeTicketById } from "@/services/ticket.service";

export async function POST(request: NextRequest) {
  try {
    const user = await requireSessionUser(["EMPLOYEE"]);
    const body = await request.json();

    if (
      typeof body.ticketId !== "string" ||
      !body.ticketId.trim()
    ) {
      return NextResponse.json(
        { error: "O chamado informado é obrigatório." },
        { status: 400 }
      );
    }

    const ticket = await getEmployeeTicketById(
      body.ticketId.trim(),
      user.id
    );

    if (!ticket) {
      return NextResponse.json(
        { error: "Chamado não encontrado." },
        { status: 404 }
      );
    }

    const conversation = await getOrCreateConversation(user.id);

    if (conversation.status !== "AGENT") {
    return NextResponse.json(
        {
        error:
            "O agente está pausado porque a conversa foi encaminhada para um analista.",
        },
        { status: 409 }
    );
    }

    const content =
      `Consultei seu chamado ${ticket.code} e encontrei as informações mais recentes. Confira os detalhes abaixo.`;

    const message = await saveMessage({
      conversationId: conversation.id,
      content,
      sender: "AGENT",
      ticketId: ticket.id,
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

    console.error("Erro ao salvar resposta do agente:", error);

    return NextResponse.json(
      { error: "Erro interno ao salvar resposta do agente." },
      { status: 500 }
    );
  }
}
