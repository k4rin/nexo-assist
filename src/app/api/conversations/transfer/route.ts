import { NextResponse } from "next/server";
import { requireSessionUser } from "@/lib/session";
import {
  getOrCreateConversation,
  transferConversationToAnalyst,
} from "@/services/conversation.service";

export async function POST() {
  try {
    const user = await requireSessionUser(["EMPLOYEE"]);

    const conversation = await getOrCreateConversation(user.id);

    const message = await transferConversationToAnalyst(
      conversation.id
    );

    if (!message) {
      return NextResponse.json(
        {
          error:
            "A conversa não está disponível para transferência.",
        },
        { status: 409 }
      );
    }

    return NextResponse.json(
      {
        message,
        status: "WAITING_ANALYST",
      },
      { status: 200 }
    );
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

    console.error("Erro ao transferir conversa:", error);

    return NextResponse.json(
      { error: "Erro interno ao transferir conversa." },
      { status: 500 }
    );
  }
}