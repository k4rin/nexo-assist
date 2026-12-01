'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Sidebar } from '@/components/chat/Sidebar';
import { Header } from '@/components/chat/Header';
import { UserMessage } from '@/components/chat/UserMessage';
import { AgentMessage } from '@/components/chat/AgentMessage';
import { ChatInput } from '@/components/chat/ChatInput';
import { Message, UserProfile, TicketItem } from '@/types/chat';

function mapTicketStatus(status: string): TicketItem['status'] {
  const statusMap: Record<string, TicketItem['status']> = {
    OPEN: 'Aberto',
    IN_PROGRESS: 'Em andamento',
    WAITING_ANALYST: 'Aguardando analista',
    APPROVED: 'Aprovado',
    RESOLVED: 'Resolvido',
    CANCELED: 'Cancelado',
    CANCELLED: 'Cancelado',
  };

  return statusMap[status] ?? 'Aberto';
}

function mapTicketPriority(
  priority: string
): NonNullable<TicketItem['priority']> {
  const priorityMap: Record<
    string,
    NonNullable<TicketItem['priority']>
  > = {
    LOW: 'Baixa',
    MEDIUM: 'Média',
    HIGH: 'Alta',
    CRITICAL: 'Crítica',
  };

  return priorityMap[priority] ?? 'Média';
}
interface ConversationMessageData {
  id: string;
  content: string;
  sender: 'EMPLOYEE' | 'AGENT' | 'ANALYST' | 'SYSTEM';
  createdAt: string;
}

function mapConversationMessage(
  message: ConversationMessageData
): Message {
  return {
    id: message.id,
    sender: message.sender === 'EMPLOYEE' ? 'user' : 'agent',
    content: message.content,
    timestamp: new Date(message.createdAt).toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    }),
  };
}
export default function AtendimentoPage() {
  const router = useRouter();

const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
const [isCheckingSession, setIsCheckingSession] = useState(true);
const [messages, setMessages] = useState<Message[]>([]);
const [conversationStatus, setConversationStatus] = useState<
  'AGENT' | 'WAITING_ANALYST' | 'ANALYST' | 'CLOSED'
>('AGENT');

useEffect(() => {
  async function checkSession() {
    try {
      const response = await fetch('/api/auth/me');

      if (!response.ok) {
        router.replace('/');
        return;
      }

      const data = await response.json();

      if (data.user.role !== 'EMPLOYEE') {
        router.replace('/analista');
        return;
      }

      setCurrentUser({
        name: data.user.name,
        email: data.user.email,
        avatarInitials: data.user.name
          .split(' ')
          .map((part: string) => part[0])
          .slice(0, 2)
          .join('')
          .toUpperCase(),
      });
      const ticketsResponse = await fetch('/api/tickets');

if (!ticketsResponse.ok) {
  throw new Error('Não foi possível carregar seus chamados.');
}

const ticketsData = await ticketsResponse.json();

const mappedTickets: TicketItem[] = ticketsData.tickets.map(
  (ticket: {
    id: string;
    code: string;
    title: string;
    description: string;
    status: string;
    category: string;
    priority: string;
    createdAt: string;
    updatedAt: string;
    lastUpdatedAt: string;
    slaDeadline: string | null;
  }) => {
    const now = new Date();
    const slaDeadline = ticket.slaDeadline
      ? new Date(ticket.slaDeadline)
      : null;

    const isFinalStatus = ['RESOLVED', 'CANCELED', 'CANCELLED'].includes(
      ticket.status
    );

    return {
      id: ticket.code,
      databaseId: ticket.id,
      title: ticket.title,
      description: ticket.description,
      status: mapTicketStatus(ticket.status),
      category: ticket.category,
      priority: mapTicketPriority(ticket.priority),
      date: new Date(ticket.createdAt).toLocaleDateString('pt-BR'),
      openedAt: new Date(ticket.createdAt).toLocaleString('pt-BR'),
      lastUpdate: new Date(ticket.lastUpdatedAt || ticket.updatedAt).toLocaleDateString('pt-BR'),
      isOverdue:
        !isFinalStatus && slaDeadline !== null && slaDeadline < now,
        };
      }
    );

    

    const conversationResponse = await fetch('/api/conversations');

if (!conversationResponse.ok) {
  throw new Error('Não foi possível carregar sua conversa.');
}

const conversationData = await conversationResponse.json();
setConversationStatus(conversationData.conversation.status);

const savedMessages: Message[] =
  conversationData.conversation.messages.map(
    mapConversationMessage
  );

const initialMessages: Message[] =
  savedMessages.length > 0
    ? savedMessages
    : [
        {
          id: '1',
          sender: 'user',
          content: 'Qual o status do meu chamado?',
          timestamp: new Date().toLocaleTimeString('pt-BR', {
            hour: '2-digit',
            minute: '2-digit',
          }),
        },
      ];

const ticketListMessage: Message = {
  id: `ticket-list-${crypto.randomUUID()}`,
  sender: 'agent',
  actionsDone: ['consultou seus chamados'],
  content:
    mappedTickets.length > 0
      ? `Encontrei ${mappedTickets.length} chamado(s) vinculado(s) a você. Sobre qual deles quer saber?`
      : 'Você ainda não possui chamados registrados. Posso ajudar a abrir um novo chamado.',
  ticketList: mappedTickets,
  timestamp: new Date().toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  }),
};

if (conversationData.conversation.status === 'AGENT') {
  setMessages([...initialMessages, ticketListMessage]);
} else {
  setMessages(initialMessages);
}
    } catch (error) {
      console.error('Erro ao verificar sessão:', error);
      router.replace('/');
    } finally {
      setIsCheckingSession(false);
    }
  }

  checkSession();
}, [router]);
  

  const handleSelectTicket = async (ticket: TicketItem) => {
  const timestamp = () =>
    new Date().toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    });

    await handleSendMessage(`${ticket.id} · ${ticket.title}`);

  try {
    const response = await fetch(
      `/api/tickets/${ticket.databaseId}`
    );

    if (!response.ok) {
      throw new Error('Não foi possível consultar o chamado.');
    }

    const data = await response.json();
    const apiTicket = data.ticket;

    const now = new Date();
    const slaDeadline = apiTicket.slaDeadline
      ? new Date(apiTicket.slaDeadline)
      : null;

    const isFinalStatus = [
      'RESOLVED',
      'CANCELED',
      'CANCELLED',
    ].includes(apiTicket.status);

    const selectedTicket: TicketItem = {
      id: apiTicket.code,
      databaseId: apiTicket.id,
      title: apiTicket.title,
      description: apiTicket.description,
      status: mapTicketStatus(apiTicket.status),
      category: apiTicket.category,
      priority: mapTicketPriority(apiTicket.priority),
      date: new Date(apiTicket.createdAt).toLocaleDateString('pt-BR'),
      openedAt: new Date(apiTicket.createdAt).toLocaleString('pt-BR'),
      lastUpdate: new Date(
        apiTicket.lastUpdatedAt || apiTicket.updatedAt
      ).toLocaleDateString('pt-BR'),
      isOverdue:
        !isFinalStatus &&
        slaDeadline !== null &&
        slaDeadline < now,
    };

  const agentResponse = await fetch(
  '/api/conversations/agent-response',
  {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      ticketId: selectedTicket.databaseId,
    }),
  }
);

if (!agentResponse.ok) {
  throw new Error('Não foi possível salvar a resposta do agente.');
}

const agentData = await agentResponse.json();

const agentResponseMsg: Message = {
  id: agentData.message.id,
  sender: 'agent',
  actionsDone: [`consultou o ${selectedTicket.id}`],
  content: agentData.message.content,
  ticketDetailCard: selectedTicket,
  quickOptions: [
    'Falar com um analista',
    'Adicionar informação',
    'Não, obrigado',
  ],
  timestamp: new Date(agentData.message.createdAt).toLocaleTimeString(
    'pt-BR',
    {
      hour: '2-digit',
      minute: '2-digit',
    }
  ),
};

setMessages((prev) => [...prev, agentResponseMsg]);

  } catch (error) {
    console.error('Erro ao consultar chamado:', error);

    const errorMessage: Message = {
      id: `agent-${crypto.randomUUID()}`,
      sender: 'agent',
      content: 'Não consegui consultar os detalhes do chamado. Tente novamente.',
      timestamp: timestamp(),
    };

    setMessages((prev) => [...prev, errorMessage]);
    }
  };

  const handleSendMessage = async (text: string) => {
  if (!text.trim()) return;

  const newMessage: Message = {
    id: `user-${crypto.randomUUID()}`,
    sender: 'user',
    content: text.trim(),
    timestamp: new Date().toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    }),
  };

  setMessages((prev) => [...prev, newMessage]);

  try {
    const response = await fetch('/api/conversations/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        content: text.trim(),
      }),
    });

    if (!response.ok) {
      throw new Error('Não foi possível salvar a mensagem.');
    }

    const data = await response.json();

    setMessages((prev) =>
      prev.map((message) =>
        message.id === newMessage.id
          ? {
              ...message,
              id: data.message.id,
              timestamp: new Date(data.message.createdAt).toLocaleTimeString(
                'pt-BR',
                {
                  hour: '2-digit',
                  minute: '2-digit',
                    }
                  ),
                }
              : message
          )
        );
      } catch (error) {
        console.error('Erro ao salvar mensagem:', error);
      }
    };
  
    const handleQuickOption = async (option: string) => {
    if (option === 'Falar com um analista') {
      try {
        const response = await fetch('/api/conversations/transfer', {
          method: 'POST',
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.error || 'Não foi possível transferir a conversa.'
          );
        }

        const systemMessage: Message = {
          id: data.message.id,
          sender: 'agent',
          content: data.message.content,
          timestamp: new Date(data.message.createdAt).toLocaleTimeString(
            'pt-BR',
            {
              hour: '2-digit',
              minute: '2-digit',
            }
          ),
        };

        setMessages((prev) => [...prev, systemMessage]);
      } catch (error) {
        console.error('Erro ao transferir conversa:', error);

        const errorMessage: Message = {
          id: `agent-${crypto.randomUUID()}`,
          sender: 'agent',
          content:
            'Não consegui encaminhar sua conversa para um analista. Tente novamente.',
          timestamp: new Date().toLocaleTimeString('pt-BR', {
            hour: '2-digit',
            minute: '2-digit',
          }),
        };

        setMessages((prev) => [...prev, errorMessage]);
      }

      return;
    }

    await handleSendMessage(option);
  };

  if (isCheckingSession || !currentUser) {
  return (
    <div className="flex h-screen items-center justify-center bg-slate-50">
      <p className="text-slate-500">Verificando sua sessão...</p>
    </div>
  );
}

  return (
    <div className="flex h-screen bg-slate-50 font-sans antialiased overflow-hidden">
      <Sidebar user={currentUser} />

      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        <Header isAgentOnline={true} />

        <main className="flex-1 overflow-y-auto p-6 bg-slate-100/60">
          <div className="max-w-4xl mx-auto">
            {messages.map((msg) =>
              msg.sender === 'user' ? (
                <UserMessage key={msg.id} content={msg.content} />
              ) : (
                <AgentMessage
                  key={msg.id}
                  actionsDone={msg.actionsDone}
                  content={msg.content}
                  quickOptions={msg.quickOptions}
                  draftCard={msg.draftCard}
                  ticketList={msg.ticketList}
                  ticketDetailCard={msg.ticketDetailCard}
                  onSelectOption={handleQuickOption}
                  onSelectTicket={handleSelectTicket}
                />
              )
            )}
          </div>
        </main>

      {conversationStatus === 'AGENT' ? (
      <ChatInput
        onSendMessage={handleSendMessage}
        messageCount={messages.length}
        maxMessages={30}
      />
    ) : (
      <div className="p-4 bg-white border-t border-slate-200">
        <div className="max-w-4xl mx-auto rounded-lg bg-blue-50 border border-blue-200 p-4">
          <p className="text-sm text-blue-800 font-medium">
            Sua conversa está aguardando um analista.
          </p>
          <p className="text-xs text-blue-600 mt-1">
            Você poderá enviar novas mensagens quando o atendimento for liberado.
          </p>
        </div>
      </div>
    )}
      </div>
    </div>
  );
}