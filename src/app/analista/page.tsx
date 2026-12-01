'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ConversationsSidebar } from '@/components/analyst/ConversationSidebar';
import { AnalystRightPanel } from '@/components/analyst/AnalystRightPanel';
import { Send, ArrowLeftRight, XCircle, LogOut } from 'lucide-react';
import { AnalystConversation, AnalystMessage } from '@/types/analyst';

export default function AnalistaPage() {
  const router = useRouter();
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [conversations, setConversations] = useState<AnalystConversation[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [isLoadingConversations, setIsLoadingConversations] = useState(true);
  const [conversationError, setConversationError] = useState('');
 

useEffect(() => {
  async function checkSession() {
    try {
      const response = await fetch('/api/auth/me');

      if (!response.ok) {
        router.replace('/');
        return;
      }

      const data = await response.json();

      if (data.user.role !== 'ANALYST') {
        router.replace('/atendimento');
        return;
      }

const conversationsResponse = await fetch('/api/analyst/conversations');

if (!conversationsResponse.ok) {
  throw new Error('Não foi possível carregar as conversas.');
}

const conversationsData = await conversationsResponse.json();

const mappedConversations: AnalystConversation[] =
  conversationsData.conversations.map(
    (conversation: {
      id: string;
      employee: {
        name: string;
        email: string;
      };
      messages: {
        id: string;
        content: string;
        sender: 'EMPLOYEE' | 'AGENT' | 'ANALYST' | 'SYSTEM';
        createdAt: string;
      }[];
      status: string;
    }) => {
      const lastMessage =
        conversation.messages[conversation.messages.length - 1];

      return {
        id: conversation.id,
        clientName: conversation.employee.name,
        clientEmail: conversation.employee.email,
        messages: conversation.messages.map((message) => ({
          id: message.id,
          content: message.content,
          sender: message.sender,
          createdAt: message.createdAt,
        })),
        lastMessage: lastMessage?.content ?? 'Conversa transferida',
        time: lastMessage
          ? new Date(lastMessage.createdAt).toLocaleTimeString('pt-BR', {
              hour: '2-digit',
              minute: '2-digit',
            })
          : '',
        status:
          conversation.status === 'WAITING_ANALYST'
            ? 'aguardando'
            : 'em_atendimento',
        badgeText:
          conversation.status === 'WAITING_ANALYST'
            ? 'Aguardando atendimento'
            : 'Em atendimento',
      };
    }
  );

setConversations(mappedConversations);

if (mappedConversations.length > 0) {
  setSelectedId(mappedConversations[0].id);
}
      
    } catch (error) {
  console.error('Erro ao carregar painel do analista:', error);

  setConversationError(
    error instanceof Error
      ? error.message
      : 'Ocorreu um erro inesperado.'
  );
    } finally {
      setIsCheckingSession(false);
      setIsLoadingConversations(false);
    }
  }

  checkSession();
  }, [router]);
  

  const activeConversation =
  conversations.find((conversation) => conversation.id === selectedId) ??
  conversations[0] ??
  null;

  const messages = activeConversation?.messages ?? [];
    
  const [analystMessage, setAnalystMessage] = useState<string>('');
  const [isSendingMessage, setIsSendingMessage] = useState(false);

  const handleSendAnalystMessage = async (e: React.FormEvent) => {
  e.preventDefault();

  const content = analystMessage.trim();

  if (!content || !activeConversation || isSendingMessage) {
    return;
  }

  try {
    setIsSendingMessage(true);

    const response = await fetch(
      `/api/analyst/conversations/${activeConversation.id}/messages`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ content }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Não foi possível enviar a mensagem.');
    }

    setConversations((previous) =>
      previous.map((conversation) =>
        conversation.id === activeConversation.id
          ? {
              ...conversation,
              messages: [...conversation.messages, data.message],
              lastMessage: data.message.content,
              time: new Date(data.message.createdAt).toLocaleTimeString(
                'pt-BR',
                {
                  hour: '2-digit',
                  minute: '2-digit',
                }
              ),
            }
          : conversation
      )
    );

    setAnalystMessage('');
  } catch (error) {
    console.error('Erro ao enviar mensagem:', error);

    alert(
      error instanceof Error
        ? error.message
        : 'Ocorreu um erro ao enviar a mensagem.'
    );
  } finally {
    setIsSendingMessage(false);
  }
};

  if (isCheckingSession) {
  return (
    <div className="flex h-screen items-center justify-center bg-slate-100">
      <p className="text-slate-500">
        Verificando sua sessão...
      </p>
    </div>
  );
}

async function handleLogout() {
  try {
    setIsLoggingOut(true);

    const response = await fetch('/api/auth/logout', {
      method: 'POST',
    });

    if (!response.ok) {
      throw new Error('Não foi possível encerrar a sessão.');
    }

    router.replace('/');
    router.refresh();
  } catch (error) {
    console.error('Erro ao sair:', error);
    setIsLoggingOut(false);
    alert('Não foi possível sair. Tente novamente.');
  }
}
  if (!activeConversation) {
  return (
    <div className="flex h-screen items-center justify-center bg-slate-100">
      <p className="text-slate-500">
        {isLoadingConversations
          ? 'Carregando conversas...'
          : conversationError
            ? conversationError
            : 'Nenhuma conversa aguardando atendimento.'}
      </p>
    </div>
  );
}

  return (
    <div className="flex h-screen bg-slate-100 font-sans antialiased overflow-hidden">
      {/* 1. Sidebar de Conversas */}
      <ConversationsSidebar
        conversations={conversations}
        activeId={selectedId}
        onSelectConversation={setSelectedId}
      />

      {/* 2. Área Central de Chat - Atendimento Assumido */}
      <div className="flex-1 flex flex-col h-screen overflow-hidden bg-white">
        {/* Top Header com Botões de Ação do Analista */}
        <div className="h-14 border-b border-slate-200 px-6 flex items-center justify-between bg-white">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-xs">
              AS
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-slate-900 text-sm">{activeConversation.clientName}</h3>
                <span className="text-[11px] text-slate-500">online · Financeiro</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => alert('Conversa devolvida ao agent!')}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors flex items-center gap-1.5 shadow-sm"
            >
              <ArrowLeftRight size={14} className="text-slate-500" />
              Devolver ao agent
            </button>
            <button
              onClick={() => alert('Atendimento encerrado!')}
              className="px-3 py-1.5 text-xs font-medium text-red-600 bg-red-50 border border-red-200 hover:bg-red-100 rounded-md transition-colors flex items-center gap-1.5 shadow-sm"
            >
              <XCircle size={14} className="text-red-500" />
              Encerrar atendimento
            </button>

            <button
                type="button"
                onClick={handleLogout}
                disabled={isLoggingOut}
                className="px-3 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors flex items-center gap-1.5 shadow-sm disabled:opacity-50"
            >
           <LogOut size={14} />
           {isLoggingOut ? 'Saindo...' : 'Sair'}
          </button>
          </div>
        </div>

        {/* Histórico de Chat com Intervenção do Analista */}
<div className="flex-1 overflow-y-auto p-6 space-y-4 bg-slate-50/40">
  {messages.length === 0 ? (
    <p className="text-center text-sm text-slate-400">
      Nenhuma mensagem nesta conversa.
    </p>
  ) : (
    messages.map((message: AnalystMessage) => {
      const time = new Date(message.createdAt).toLocaleTimeString(
        'pt-BR',
        {
          hour: '2-digit',
          minute: '2-digit',
        }
      );

      if (message.sender === 'SYSTEM') {
        return (
          <div key={message.id} className="text-center my-3">
            <span className="inline-block text-[11px] text-slate-500 bg-slate-200/50 px-3 py-1 rounded-full border border-slate-200">
              {message.content} · {time}
            </span>
          </div>
        );
      }

      if (message.sender === 'EMPLOYEE') {
        return (
          <div key={message.id} className="flex justify-end">
            <div className="bg-slate-900 text-white text-xs rounded-lg px-3.5 py-2.5 max-w-md">
              {message.content}
              <span className="text-[10px] text-slate-400 ml-2">
                {time}
              </span>
            </div>
          </div>
        );
      }

      const isAnalyst = message.sender === 'ANALYST';

      return (
        <div key={message.id} className="space-y-1">
          <p
            className={`text-[11px] font-semibold ${
              isAnalyst ? 'text-emerald-700' : 'text-slate-400'
            }`}
              >
                {isAnalyst ? 'Analista' : 'Nexo Assist IA'}
              </p>

              <div
                className={`border text-xs rounded-lg p-3.5 max-w-lg shadow-sm ${
                  isAnalyst
                    ? 'bg-emerald-50 border-emerald-200 text-slate-900'
                    : 'bg-white border-slate-200 text-slate-800'
                }`}
              >
                {message.content}
                <span className="text-[10px] text-slate-400 ml-2">
                  {time}
                </span>
              </div>
            </div>
          );
        })
      )}
    </div>

        {/* Input Ativo do Analista */}
        <div className="p-4 bg-white border-t border-slate-200">
          <form onSubmit={handleSendAnalystMessage} className="relative">
            <input
              type="text"
              value={analystMessage}
              onChange={(e) => setAnalystMessage(e.target.value)}
              placeholder="Ótimo! Vou iniciar o acesso remoto, é só aceitar o pedido que vai aparecer na tela..."
              className="w-full pl-4 pr-12 py-2.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600 bg-white text-slate-800"
            />
            <button
              type="submit"
              disabled={isSendingMessage || !analystMessage.trim()}
              className="absolute right-2 top-2 bg-blue-600 hover:bg-blue-700 text-white p-1.5 rounded-md transition-colors flex items-center justify-center shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Send size={14} />
            </button>
          </form>
        </div>
      </div>

      {/* 3. Painel Lateral Direito com Status Atualizado */}
      <AnalystRightPanel clientName={activeConversation.clientName} />
    </div>
  );
}