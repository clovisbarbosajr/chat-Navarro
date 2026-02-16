import { useEffect, useRef, useState, useCallback } from "react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Trash2, SmilePlus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import type { Message, Profile } from "@/pages/ChatPage";

interface ChatMessagesProps {
  messages: Message[];
  currentUserId: string;
  profiles: Profile[];
  onMessageDeleted?: (messageId: string) => void;
}

interface Reaction {
  id: string;
  message_id: string;
  user_id: string;
  emoji: string;
}

const FRIENDLY_EMOJIS = ["👍", "❤️", "😂", "🔥", "👏", "🎉"];

const isImageFile = (fileName: string | null, fileUrl: string | null): boolean => {
  if (!fileName && !fileUrl) return false;
  const name = (fileName || fileUrl || "").toLowerCase();
  return /\.(jpg|jpeg|png|gif|webp|svg|bmp)(\?.*)?$/i.test(name);
};

const isAudioFile = (fileName: string | null, fileUrl: string | null): boolean => {
  if (!fileName && !fileUrl) return false;
  const name = (fileName || fileUrl || "").toLowerCase();
  return /\.(webm|mp3|ogg|wav|m4a)(\?.*)?$/i.test(name);
};

const ChatMessages = ({ messages, currentUserId, profiles, onMessageDeleted }: ChatMessagesProps) => {
  const endRef = useRef<HTMLDivElement>(null);
  const [expandedImage, setExpandedImage] = useState<string | null>(null);
  const [reactions, setReactions] = useState<Record<string, Reaction[]>>({});
  const [emojiPickerMsgId, setEmojiPickerMsgId] = useState<string | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Fetch reactions for current messages
  useEffect(() => {
    if (messages.length === 0) return;
    const msgIds = messages.map((m) => m.id);
    const fetchReactions = async () => {
      const { data } = await supabase
        .from("message_reactions")
        .select("*")
        .in("message_id", msgIds);
      if (data) {
        const map: Record<string, Reaction[]> = {};
        data.forEach((r: Reaction) => {
          if (!map[r.message_id]) map[r.message_id] = [];
          map[r.message_id].push(r);
        });
        setReactions(map);
      }
    };
    fetchReactions();
  }, [messages]);

  // Realtime reactions
  useEffect(() => {
    const channel = supabase
      .channel("realtime-reactions")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "message_reactions" },
        (payload) => {
          const r = payload.new as Reaction;
          setReactions((prev) => ({
            ...prev,
            [r.message_id]: [...(prev[r.message_id] || []), r],
          }));
        }
      )
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "message_reactions" },
        (payload) => {
          const old = payload.old as { id: string; message_id: string };
          setReactions((prev) => ({
            ...prev,
            [old.message_id]: (prev[old.message_id] || []).filter((r) => r.id !== old.id),
          }));
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const getSenderName = (senderId: string) => {
    const profile = profiles.find((p) => p.user_id === senderId);
    return profile?.full_name || "Usuário";
  };

  const formatTime = (dateStr: string) => format(new Date(dateStr), "HH:mm", { locale: ptBR });
  const formatDate = (dateStr: string) => format(new Date(dateStr), "dd 'de' MMMM", { locale: ptBR });

  const handleDelete = async (msgId: string) => {
    const { error } = await supabase.from("messages").delete().eq("id", msgId);
    if (error) {
      toast.error("Erro ao deletar mensagem.");
    } else {
      onMessageDeleted?.(msgId);
    }
  };

  const toggleReaction = useCallback(async (messageId: string, emoji: string) => {
    const msgReactions = reactions[messageId] || [];
    const existing = msgReactions.find((r) => r.user_id === currentUserId && r.emoji === emoji);

    if (existing) {
      await supabase.from("message_reactions").delete().eq("id", existing.id);
    } else {
      await supabase.from("message_reactions").insert({
        message_id: messageId,
        user_id: currentUserId,
        emoji,
      });
    }
    setEmojiPickerMsgId(null);
  }, [reactions, currentUserId]);

  const getGroupedReactions = (messageId: string) => {
    const msgReactions = reactions[messageId] || [];
    const grouped: Record<string, { count: number; userReacted: boolean; users: string[] }> = {};
    msgReactions.forEach((r) => {
      if (!grouped[r.emoji]) grouped[r.emoji] = { count: 0, userReacted: false, users: [] };
      grouped[r.emoji].count++;
      grouped[r.emoji].users.push(r.user_id);
      if (r.user_id === currentUserId) grouped[r.emoji].userReacted = true;
    });
    return grouped;
  };

  let lastDate = "";

  return (
    <>
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-1">
        {messages.length === 0 && (
          <div className="flex items-center justify-center h-full">
            <p className="text-muted-foreground text-sm">Nenhuma mensagem ainda. Diga olá! 👋</p>
          </div>
        )}
        {messages.map((msg) => {
          const isMine = msg.sender_id === currentUserId;
          const msgDate = formatDate(msg.created_at);
          const showDate = msgDate !== lastDate;
          lastDate = msgDate;
          const isImage = isImageFile(msg.file_name, msg.file_url);
          const isAudio = isAudioFile(msg.file_name, msg.file_url);
          const grouped = getGroupedReactions(msg.id);
          const hasReactions = Object.keys(grouped).length > 0;

          return (
            <div key={msg.id}>
              {showDate && (
                <div className="flex items-center justify-center py-2">
                  <span className="text-xs text-muted-foreground bg-muted/50 px-3 py-1 rounded-full">
                    {msgDate}
                  </span>
                </div>
              )}
              <div className={`flex ${isMine ? "justify-end" : "justify-start"} mb-1 group`}>
                <div className="flex items-center gap-1">
                  {isMine && (
                    <button
                      onClick={() => handleDelete(msg.id)}
                      className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-destructive/20 text-muted-foreground hover:text-destructive"
                      title="Deletar mensagem"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {/* Emoji reaction button - before bubble for own messages */}
                  {isMine && (
                    <button
                      onClick={() => setEmojiPickerMsgId(emojiPickerMsgId === msg.id ? null : msg.id)}
                      className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
                      title="Reagir"
                    >
                      <SmilePlus className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <div className="relative">
                    <div
                      className={`max-w-[70%] rounded-2xl px-4 py-2 ${
                        isMine
                          ? "gradient-bg text-primary-foreground rounded-br-md"
                          : "bg-muted text-foreground rounded-bl-md"
                      }`}
                    >
                      {!isMine && (
                        <p className="text-xs font-semibold opacity-70 mb-0.5">
                          {getSenderName(msg.sender_id)}
                        </p>
                      )}
                      {msg.content && <p className="text-sm whitespace-pre-wrap break-words">{msg.content}</p>}
                      
                      {/* Image preview */}
                      {isImage && msg.file_url && (
                        <div className="mt-1">
                          <img
                            src={msg.file_url}
                            alt={msg.file_name || "Imagem"}
                            className="max-w-full max-h-60 rounded-lg cursor-pointer hover:opacity-90 transition-opacity object-cover"
                            onClick={() => setExpandedImage(msg.file_url)}
                            loading="lazy"
                          />
                        </div>
                      )}
                      
                      {/* Audio player */}
                      {isAudio && msg.file_url && (
                        <div className="mt-1">
                          <audio controls className="max-w-[240px] h-8" preload="metadata">
                            <source src={msg.file_url} type="audio/webm" />
                            Seu navegador não suporta áudio.
                          </audio>
                        </div>
                      )}
                      
                      {/* File attachment (non-image, non-audio) */}
                      {msg.file_name && !isImage && !isAudio && (
                        <div className="flex items-center gap-2 mt-1">
                          <a
                            href={msg.file_url || "#"}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs underline opacity-80 truncate"
                          >
                            📎 {msg.file_name}
                          </a>
                          <a
                            href={msg.file_url || "#"}
                            download={msg.file_name}
                            onClick={async (e) => {
                              e.preventDefault();
                              try {
                                const res = await fetch(msg.file_url || "");
                                const blob = await res.blob();
                                const url = URL.createObjectURL(blob);
                                const a = document.createElement("a");
                                a.href = url;
                                a.download = msg.file_name || "arquivo";
                                a.click();
                                URL.revokeObjectURL(url);
                              } catch {
                                window.open(msg.file_url || "#", "_blank");
                              }
                            }}
                            className={`shrink-0 rounded-full p-1 transition-colors ${
                              isMine ? "hover:bg-primary-foreground/20" : "hover:bg-muted-foreground/20"
                            }`}
                            title="Baixar arquivo"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                          </a>
                        </div>
                      )}

                      {/* Download for images too */}
                      {isImage && msg.file_name && (
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-xs opacity-60 truncate">{msg.file_name}</span>
                          <a
                            href={msg.file_url || "#"}
                            onClick={async (e) => {
                              e.preventDefault();
                              try {
                                const res = await fetch(msg.file_url || "");
                                const blob = await res.blob();
                                const url = URL.createObjectURL(blob);
                                const a = document.createElement("a");
                                a.href = url;
                                a.download = msg.file_name || "imagem";
                                a.click();
                                URL.revokeObjectURL(url);
                              } catch {
                                window.open(msg.file_url || "#", "_blank");
                              }
                            }}
                            className={`shrink-0 rounded-full p-1 transition-colors ${
                              isMine ? "hover:bg-primary-foreground/20" : "hover:bg-muted-foreground/20"
                            }`}
                            title="Baixar imagem"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                          </a>
                        </div>
                      )}

                      <p className={`text-[10px] mt-1 ${isMine ? "text-primary-foreground/60" : "text-muted-foreground"} text-right`}>
                        {formatTime(msg.created_at)}
                      </p>
                    </div>

                    {/* Reactions display */}
                    {hasReactions && (
                      <div className={`flex flex-wrap gap-1 mt-0.5 ${isMine ? "justify-end" : "justify-start"}`}>
                        {Object.entries(grouped).map(([emoji, data]) => (
                          <button
                            key={emoji}
                            onClick={() => toggleReaction(msg.id, emoji)}
                            className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-xs transition-colors ${
                              data.userReacted
                                ? "bg-primary/20 border border-primary/40"
                                : "bg-muted/80 border border-border hover:bg-muted"
                            }`}
                            title={data.users.map((u) => getSenderName(u)).join(", ")}
                          >
                            <span>{emoji}</span>
                            {data.count > 1 && <span className="text-[10px] text-muted-foreground">{data.count}</span>}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Emoji picker */}
                    {emojiPickerMsgId === msg.id && (
                      <div className={`absolute z-20 ${isMine ? "right-0" : "left-0"} -top-10 flex gap-1 bg-popover border border-border rounded-xl px-2 py-1.5 shadow-lg`}>
                        {FRIENDLY_EMOJIS.map((emoji) => (
                          <button
                            key={emoji}
                            onClick={() => toggleReaction(msg.id, emoji)}
                            className="hover:scale-125 transition-transform text-base p-0.5"
                          >
                            {emoji}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  {/* Emoji reaction button - after bubble for other's messages */}
                  {!isMine && (
                    <button
                      onClick={() => setEmojiPickerMsgId(emojiPickerMsgId === msg.id ? null : msg.id)}
                      className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
                      title="Reagir"
                    >
                      <SmilePlus className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      {/* Expanded image modal */}
      {expandedImage && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 cursor-pointer"
          onClick={() => setExpandedImage(null)}
        >
          <img
            src={expandedImage}
            alt="Imagem ampliada"
            className="max-w-full max-h-full object-contain rounded-lg"
          />
        </div>
      )}
    </>
  );
};

export default ChatMessages;
