import { useState, useRef, useEffect, useCallback } from "react";
import { MessageCircle, X, Send, Plus, ChevronLeft, Trash2, Bot, User, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useAuth } from "@/lib/auth-provider";

const API_BASE = "/api";

interface Conversation {
  id: number;
  title: string;
  createdAt: string;
}

interface Message {
  id: number;
  conversationId: number;
  role: string;
  content: string;
  createdAt: string;
}

type View = "list" | "chat";

export function ChatWidget() {
  const { isAuthenticated } = useAuth();
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<View>("list");
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConv, setActiveConv] = useState<Conversation | null>(null);
  const [msgs, setMsgs] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState("");
  const [loadingConvs, setLoadingConvs] = useState(false);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const getToken = useCallback(() => localStorage.getItem("auth_token"), []);

  const authHeaders = useCallback(() => ({
    "Authorization": `Bearer ${getToken()}`,
    "Content-Type": "application/json",
  }), [getToken]);

  const loadConversations = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoadingConvs(true);
    try {
      const res = await fetch(`${API_BASE}/anthropic/conversations`, { headers: authHeaders() });
      if (res.ok) setConversations(await res.json());
    } finally {
      setLoadingConvs(false);
    }
  }, [isAuthenticated, authHeaders]);

  useEffect(() => {
    if (open && view === "list") loadConversations();
  }, [open, view, loadConversations]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgs, streamingText]);

  useEffect(() => {
    if (view === "chat") setTimeout(() => inputRef.current?.focus(), 100);
  }, [view]);

  const openConversation = async (conv: Conversation) => {
    setActiveConv(conv);
    setView("chat");
    setMsgs([]);
    setStreamingText("");
    setLoadingMsgs(true);
    try {
      const res = await fetch(`${API_BASE}/anthropic/conversations/${conv.id}`, {
        headers: authHeaders(),
      });
      if (res.ok) {
        const data = await res.json();
        setMsgs(data.messages || []);
      }
    } finally {
      setLoadingMsgs(false);
    }
  };

  const newConversation = async () => {
    const title = `Support Chat — ${new Date().toLocaleDateString("en-NG", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}`;
    const res = await fetch(`${API_BASE}/anthropic/conversations`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ title }),
    });
    if (res.ok) {
      const conv = await res.json();
      setActiveConv(conv);
      setMsgs([]);
      setStreamingText("");
      setView("chat");
    }
  };

  const deleteConversation = async (e: React.MouseEvent, convId: number) => {
    e.stopPropagation();
    await fetch(`${API_BASE}/anthropic/conversations/${convId}`, {
      method: "DELETE",
      headers: authHeaders(),
    });
    setConversations((prev) => prev.filter((c) => c.id !== convId));
  };

  const sendMessage = async () => {
    if (!input.trim() || streaming || !activeConv) return;
    const content = input.trim();
    setInput("");
    setStreaming(true);
    setStreamingText("");

    const optimisticMsg: Message = {
      id: Date.now(),
      conversationId: activeConv.id,
      role: "user",
      content,
      createdAt: new Date().toISOString(),
    };
    setMsgs((prev) => [...prev, optimisticMsg]);

    try {
      const res = await fetch(`${API_BASE}/anthropic/conversations/${activeConv.id}/messages`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ content }),
      });

      if (!res.ok || !res.body) {
        setStreaming(false);
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let fullText = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";
        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const data = JSON.parse(line.slice(6));
              if (data.content) {
                fullText += data.content;
                setStreamingText(fullText);
              }
              if (data.done) {
                const aiMsg: Message = {
                  id: Date.now() + 1,
                  conversationId: activeConv.id,
                  role: "assistant",
                  content: fullText,
                  createdAt: new Date().toISOString(),
                };
                setMsgs((prev) => [...prev, aiMsg]);
                setStreamingText("");
              }
            } catch {}
          }
        }
      }
    } finally {
      setStreaming(false);
    }
  };

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  if (!isAuthenticated) return null;

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-3">
      {open && (
        <div
          className="w-[360px] h-[520px] rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-[#145233]/30"
          style={{ background: "linear-gradient(135deg, #0a1f14 0%, #0f2d1c 100%)" }}
        >
          {/* Header */}
          <div
            className="flex items-center justify-between px-4 py-3 flex-shrink-0"
            style={{ background: "linear-gradient(90deg, #145233 0%, #1a6640 100%)" }}
          >
            {view === "chat" && (
              <button
                onClick={() => { setView("list"); setActiveConv(null); setMsgs([]); setStreamingText(""); }}
                className="text-white/80 hover:text-white mr-2 flex-shrink-0"
              >
                <ChevronLeft size={18} />
              </button>
            )}
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <div className="w-7 h-7 rounded-full bg-[#D4AF37]/20 border border-[#D4AF37]/40 flex items-center justify-center flex-shrink-0">
                <Bot size={14} className="text-[#D4AF37]" />
              </div>
              <div className="min-w-0">
                <p className="text-white text-sm font-semibold truncate">
                  {view === "chat" && activeConv ? activeConv.title : "AG Smart Shares Support"}
                </p>
                <p className="text-white/60 text-xs">AI-powered assistant</p>
              </div>
            </div>
            <button onClick={() => setOpen(false)} className="text-white/70 hover:text-white ml-2 flex-shrink-0">
              <X size={16} />
            </button>
          </div>

          {/* Conversation List */}
          {view === "list" && (
            <div className="flex flex-col flex-1 overflow-hidden">
              <div className="px-4 pt-3 pb-2 flex-shrink-0">
                <Button
                  onClick={newConversation}
                  size="sm"
                  className="w-full bg-[#145233] hover:bg-[#1a6640] text-white border border-[#D4AF37]/30 gap-2"
                >
                  <Plus size={14} />
                  New Conversation
                </Button>
              </div>
              <ScrollArea className="flex-1 px-3 pb-3">
                {loadingConvs ? (
                  <div className="flex justify-center py-8">
                    <Loader2 size={20} className="animate-spin text-[#D4AF37]" />
                  </div>
                ) : conversations.length === 0 ? (
                  <div className="text-center py-10 px-4">
                    <Bot size={32} className="text-[#D4AF37]/40 mx-auto mb-3" />
                    <p className="text-white/50 text-sm">No conversations yet</p>
                    <p className="text-white/30 text-xs mt-1">Start a new chat to get support</p>
                  </div>
                ) : (
                  <div className="space-y-1.5 mt-1">
                    {conversations.map((conv) => (
                      <div
                        key={conv.id}
                        onClick={() => openConversation(conv)}
                        className="group flex items-center gap-2 px-3 py-2.5 rounded-xl cursor-pointer transition-colors hover:bg-[#145233]/40 border border-transparent hover:border-[#145233]/60"
                      >
                        <MessageCircle size={14} className="text-[#D4AF37]/60 flex-shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-white/90 text-sm truncate">{conv.title}</p>
                          <p className="text-white/40 text-xs">
                            {new Date(conv.createdAt).toLocaleDateString("en-NG", { day: "2-digit", month: "short" })}
                          </p>
                        </div>
                        <button
                          onClick={(e) => deleteConversation(e, conv.id)}
                          className="opacity-0 group-hover:opacity-100 text-white/40 hover:text-red-400 transition-all flex-shrink-0"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </ScrollArea>
            </div>
          )}

          {/* Chat View */}
          {view === "chat" && (
            <>
              <ScrollArea className="flex-1 px-4 py-3">
                {loadingMsgs ? (
                  <div className="flex justify-center py-8">
                    <Loader2 size={20} className="animate-spin text-[#D4AF37]" />
                  </div>
                ) : msgs.length === 0 && !streaming ? (
                  <div className="text-center py-8 px-2">
                    <Bot size={28} className="text-[#D4AF37]/50 mx-auto mb-2" />
                    <p className="text-white/50 text-sm">Hi! I'm your AG Smart Shares assistant.</p>
                    <p className="text-white/30 text-xs mt-1">Ask me about airtime, bills, shares, wallet, referrals — anything!</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {msgs.map((msg) => (
                      <MessageBubble key={msg.id} role={msg.role} content={msg.content} />
                    ))}
                    {streaming && streamingText && (
                      <MessageBubble role="assistant" content={streamingText} streaming />
                    )}
                    {streaming && !streamingText && (
                      <div className="flex items-end gap-2">
                        <div className="w-6 h-6 rounded-full bg-[#145233] border border-[#D4AF37]/30 flex items-center justify-center flex-shrink-0">
                          <Bot size={12} className="text-[#D4AF37]" />
                        </div>
                        <div className="bg-[#145233]/60 border border-[#145233] rounded-2xl rounded-bl-sm px-3 py-2">
                          <div className="flex gap-1 items-center h-4">
                            <span className="w-1.5 h-1.5 bg-[#D4AF37]/60 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                            <span className="w-1.5 h-1.5 bg-[#D4AF37]/60 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                            <span className="w-1.5 h-1.5 bg-[#D4AF37]/60 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                          </div>
                        </div>
                      </div>
                    )}
                    <div ref={bottomRef} />
                  </div>
                )}
              </ScrollArea>

              {/* Input */}
              <div className="px-3 py-3 border-t border-[#145233]/40 flex-shrink-0 flex gap-2">
                <Input
                  ref={inputRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKey}
                  placeholder="Type your message…"
                  disabled={streaming}
                  className="flex-1 bg-[#0a1f14] border-[#145233]/60 text-white placeholder:text-white/30 text-sm focus:border-[#D4AF37]/50 rounded-xl h-9"
                />
                <Button
                  onClick={sendMessage}
                  disabled={!input.trim() || streaming}
                  size="sm"
                  className="bg-[#145233] hover:bg-[#1a6640] disabled:opacity-40 h-9 w-9 p-0 rounded-xl border border-[#D4AF37]/20 flex-shrink-0"
                >
                  {streaming ? (
                    <Loader2 size={14} className="animate-spin text-[#D4AF37]" />
                  ) : (
                    <Send size={14} className="text-[#D4AF37]" />
                  )}
                </Button>
              </div>
            </>
          )}
        </div>
      )}

      {/* Toggle Button */}
      <button
        onClick={() => setOpen((p) => !p)}
        className="w-14 h-14 rounded-full shadow-xl flex items-center justify-center transition-all hover:scale-105 active:scale-95 border-2 border-[#D4AF37]/40"
        style={{ background: "linear-gradient(135deg, #145233 0%, #1a6640 100%)" }}
        title="Support Chat"
      >
        {open ? (
          <X size={22} className="text-white" />
        ) : (
          <MessageCircle size={22} className="text-[#D4AF37]" />
        )}
      </button>
    </div>
  );
}

function MessageBubble({ role, content, streaming }: { role: string; content: string; streaming?: boolean }) {
  const isUser = role === "user";
  return (
    <div className={`flex items-end gap-2 ${isUser ? "flex-row-reverse" : "flex-row"}`}>
      <div
        className={`w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 ${
          isUser
            ? "bg-[#D4AF37]/20 border border-[#D4AF37]/40"
            : "bg-[#145233] border border-[#D4AF37]/30"
        }`}
      >
        {isUser ? (
          <User size={12} className="text-[#D4AF37]" />
        ) : (
          <Bot size={12} className="text-[#D4AF37]" />
        )}
      </div>
      <div
        className={`max-w-[78%] rounded-2xl px-3 py-2 text-sm leading-relaxed ${
          isUser
            ? "bg-[#D4AF37]/15 border border-[#D4AF37]/20 text-white rounded-br-sm"
            : "bg-[#145233]/60 border border-[#145233] text-white/90 rounded-bl-sm"
        } ${streaming ? "border-[#D4AF37]/30" : ""}`}
      >
        <FormattedMessage content={content} />
        {streaming && (
          <span className="inline-block w-0.5 h-3.5 bg-[#D4AF37]/70 ml-0.5 animate-pulse align-middle" />
        )}
      </div>
    </div>
  );
}

function FormattedMessage({ content }: { content: string }) {
  const parts = content.split(/(\*\*[^*]+\*\*)/g);
  return (
    <span>
      {parts.map((part, i) =>
        part.startsWith("**") && part.endsWith("**") ? (
          <strong key={i} className="text-[#D4AF37] font-semibold">
            {part.slice(2, -2)}
          </strong>
        ) : (
          <span key={i} style={{ whiteSpace: "pre-wrap" }}>{part}</span>
        )
      )}
    </span>
  );
}
