import { NextResponse } from "next/server";
import { requireSessionUser } from "@/lib/session";
import { getOrCreateConversation } from "@/services/conversation.service";

export async function GET() {
  try {
    const user = await requireSessionUser(["EMPLOYEE"]);

    const conversation = await getOrCreateConversation(user.id);

    return NextResponse.json({ conversation });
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

    console.error("Erro ao buscar conversa:", error);

    return NextResponse.json(
      { error: "Erro interno ao buscar conversa." },
      { status: 500 }
    );
  }
}