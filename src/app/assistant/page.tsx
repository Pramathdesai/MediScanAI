"use client";

import { useState, useRef, useEffect } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { SafetyDisclaimer } from "@/components/layout/SafetyDisclaimer";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Send, Bot, User as UserIcon, Sparkles, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { apiClient, type ApiError, type AssistantConversation } from "@/lib/api-client";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
}

const SUGGESTED_PROMPTS = [
  "What is Metformin used for?",
  "When should I take this medicine?",
  "What are common side effects?",
  "Explain my prescription simply."
];

export default function AssistantPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [isConversationLoading, setIsConversationLoading] = useState(true);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const conversationInitRef = useRef<{
    userId: string;
    promise: Promise<AssistantConversation>;
  } | null>(null);

  useEffect(() => {
    if (!user) router.push("/login");
  }, [user, router]);

  useEffect(() => {
    if (!user) return;

    let isActive = true;

    let pendingConversation = conversationInitRef.current;
    if (!pendingConversation || pendingConversation.userId !== user.id) {
      const promise = apiClient
        .listAssistantConversations()
        .then((conversations) => conversations[0] ?? apiClient.createAssistantConversation());
      pendingConversation = { userId: user.id, promise };
      conversationInitRef.current = pendingConversation;
    }

    pendingConversation.promise
      .then((conversation) => {
        if (!isActive) return;
        setConversationId(conversation.id);
        setMessages(
          conversation.messages
            .filter((message) => message.role === "user" || message.role === "assistant")
            .map((message) => ({
              id: message.id,
              role: message.role === "user" ? "user" : "assistant",
              content: message.content,
            }))
        );
      })
      .catch((error: ApiError) => {
        if (!isActive) return;
        setErrorMessage(error.message || "Unable to load the assistant conversation. Please try again.");
        conversationInitRef.current = null;
      })
      .finally(() => {
        if (isActive) setIsConversationLoading(false);
      });

    return () => {
      isActive = false;
    };
  }, [user]);

  useEffect(() => {
    if (scrollRef.current) {
      const viewport = scrollRef.current.querySelector<HTMLElement>(
        '[data-slot="scroll-area-viewport"]'
      );
      if (viewport) viewport.scrollTop = viewport.scrollHeight;
    }
  }, [messages, isTyping]);

  if (!user) return null;

  const handleSendMessage = async (content: string) => {
    if (!content.trim() || !conversationId || isTyping || isConversationLoading) return;

    const userMessage: Message = {
      id: `msg-${crypto.randomUUID()}`,
      role: "user",
      content
    };
    
    setMessages(prev => [...prev, userMessage]);
    setInputValue("");
    setIsTyping(true);
    setErrorMessage(null);

    try {
      const response = await apiClient.sendAssistantConversationMessage(conversationId, content.trim());
      const aiMessage: Message = {
        id: response.id || `msg-${crypto.randomUUID()}`,
        role: "assistant",
        content: response.content
      };
      setMessages(prev => [...prev, aiMessage]);
    } catch (error: unknown) {
      setMessages((prev) => prev.filter((message) => message.id !== userMessage.id));
      setErrorMessage((error as ApiError).message || "Unable to reach the assistant service. Please try again.");
    } finally {
      setIsTyping(false);
    }
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleSendMessage(inputValue);
  };

  const startNewConversation = async () => {
    setIsConversationLoading(true);
    setErrorMessage(null);
    try {
      const conversation = await apiClient.createAssistantConversation();
      setConversationId(conversation.id);
      setMessages(
        conversation.messages.map((message) => ({
          id: message.id,
          role: message.role === "user" ? "user" : "assistant",
          content: message.content,
        }))
      );
      conversationInitRef.current = {
        userId: user.id,
        promise: Promise.resolve(conversation),
      };
    } catch (error: unknown) {
      setErrorMessage((error as ApiError).message || "Unable to start a new conversation. Please try again.");
    } finally {
      setIsConversationLoading(false);
    }
  };

  return (
    <div className="mx-auto flex h-[calc(100dvh-128px)] min-h-0 w-full max-w-4xl flex-col p-4 md:h-[calc(100dvh-64px)] md:p-8">
      <div className="mb-4 flex shrink-0 items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 flex items-center gap-2">
            <Sparkles className="w-8 h-8 text-primary" /> MediScan Assistant
          </h1>
          <p className="text-lg text-slate-600 mt-1">Ask any question, then keep chatting with follow-up questions.</p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="shrink-0"
          onClick={startNewConversation}
          disabled={isConversationLoading || isTyping}
        >
          <Plus className="mr-1 h-4 w-4" />
          New chat
        </Button>
      </div>

      <div className="shrink-0">
        <SafetyDisclaimer />
      </div>
      {errorMessage && (
        <div role="alert" className="mt-3 shrink-0 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-800">
          {errorMessage}
        </div>
      )}

      <Card className="mt-2 flex min-h-0 flex-1 flex-col overflow-hidden border-slate-200 shadow-sm">
        <ScrollArea className="min-h-0 flex-1 p-4" ref={scrollRef}>
          <div className="space-y-6 pb-4">
            {messages.map((message) => (
              <div 
                key={message.id} 
                className={`flex gap-4 max-w-[85%] ${message.role === 'user' ? 'ml-auto flex-row-reverse' : ''}`}
              >
                <div className={`shrink-0 w-10 h-10 rounded-full flex items-center justify-center ${message.role === 'user' ? 'bg-slate-200 text-slate-600' : 'bg-primary/10 text-primary'}`}>
                  {message.role === 'user' ? <UserIcon className="w-5 h-5" /> : <Bot className="w-6 h-6" />}
                </div>
                <div className={`p-4 rounded-2xl text-[15px] leading-relaxed ${message.role === 'user' ? 'bg-primary text-primary-foreground rounded-tr-sm' : 'bg-slate-100 text-slate-800 rounded-tl-sm'}`}>
                  {message.content.split('\n').map((line, i) => (
                    <span key={i}>
                      {line}
                      {i !== message.content.split('\n').length - 1 && <br />}
                    </span>
                  ))}
                </div>
              </div>
            ))}

            {isConversationLoading && (
              <p className="text-center text-sm text-slate-500">Loading your conversation...</p>
            )}
            
            {isTyping && (
              <div className="flex gap-4 max-w-[85%]">
                <div className="shrink-0 w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                  <Bot className="w-6 h-6" />
                </div>
                <div className="p-4 rounded-2xl bg-slate-100 rounded-tl-sm flex items-center gap-1">
                  <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></span>
                  <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></span>
                  <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></span>
                </div>
              </div>
            )}
          </div>
        </ScrollArea>

        <div className="shrink-0 border-t bg-white p-4">
          {messages.length <= 1 && (
            <div className="flex flex-wrap gap-2 mb-4">
              {SUGGESTED_PROMPTS.map((prompt, idx) => (
                <Button 
                  key={idx} 
                  variant="outline" 
                  size="sm" 
                  className="rounded-full bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100 hover:text-slate-900 text-xs py-1 h-auto"
                  onClick={() => handleSendMessage(prompt)}
                >
                  {prompt}
                </Button>
              ))}
            </div>
          )}
          <form onSubmit={onSubmit} className="flex gap-2">
            <Input 
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Ask a question or follow up..." 
              className="flex-1 h-12 text-base rounded-full px-6 bg-slate-50 border-slate-200 focus-visible:ring-primary"
              disabled={isTyping || isConversationLoading || !conversationId}
            />
            <Button 
              type="submit" 
              size="icon" 
              className="h-12 w-12 rounded-full shrink-0"
              disabled={!inputValue.trim() || isTyping || isConversationLoading || !conversationId}
            >
              <Send className="w-5 h-5" />
            </Button>
          </form>
          <p className="text-center text-xs text-slate-400 mt-3">
            MediScan AI provides informational content only and never replaces a doctor.
          </p>
        </div>
      </Card>
    </div>
  );
}
