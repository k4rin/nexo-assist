import { NextResponse } from "next/server";
import { requireSessionUser } from "@/lib/session";
import { getWaitingAnalystConversations } from "@/services/conversation.service";

export async function GET() {
  try {
    await requireSessionUser(["ANALYST"]);

    const conversations = await getWaitingAnalystConversations();

    return NextResponse.json({ conversations });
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

    console.error("Erro ao listar conversas:", error);

    return NextResponse.json(
      { error: "Erro interno ao listar conversas." },
      { status: 500 }
    );
  }
}