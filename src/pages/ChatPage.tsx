import { useState, useEffect, useRef, useCallback } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import ChatSidebar from "@/components/chat/ChatSidebar";
import ChatTabs from "@/components/chat/ChatTabs";
import ChatMessages from "@/components/chat/ChatMessages";
import ChatInput from "@/components/chat/ChatInput";
import TypingIndicator from "@/components/chat/TypingIndicator";
import { Button } from "@/components/ui/button";
import { LogOut, Settings, MessageSquare, FileSpreadsheet } from "lucide-react";
import { useNavigate } from "react-router-dom";
import FlowFieldBackground from "@/components/FlowFieldBackground";
import useNotificationSound from "@/hooks/useNotificationSound";

export interface Profile {
  id: string;
  user_id: string;
  full_name: string;
  avatar_url: string | null;
  department_id: string | null;
  is_online: boolean;
}

export interface Department {
  id: string;
  name: string;
  description: string | null;
}

export interface Conversation {
  id: string;
  name: string | null;
  is_group: boolean;
  created_by: string;
  updated_at: string;
}

export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string | null;
  file_url: string | null;
  file_name: string | null;
  created_at: string;
}

export interface OpenTab {
  conversationId: string;
  label: string;
  hasNewMessage: boolean;
}

const ChatPage = () => {
  const { user, isAdmin, signOut } = useAuth();
  const navigate = useNavigate();
  const playNotificationSound = useNotificationSound();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [openTabs, setOpenTabs] = useState<OpenTab[]>([]);
  const [activeTab, setActiveTab] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [participantMap, setParticipantMap] = useState<Record<string, string[]>>({});
  const [unreadUsers, setUnreadUsers] = useState<Record<string, boolean>>({});
  const [typingUsers, setTypingUsers] = useState<string[]>([]);
  const originalTitle = useRef(document.title);
  const blinkInterval = useRef<NodeJS.Timeout | null>(null);
  const typingChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  // Fetch contacts and departments
  useEffect(() => {
    const fetchData = async () => {
      const [profilesRes, deptsRes] = await Promise.all([
        supabase.from("profiles").select("id, user_id, full_name, avatar_url, department_id, is_online"),
        supabase.from("departments").select("*"),
      ]);
      if (profilesRes.data) setProfiles(profilesRes.data);
      if (deptsRes.data) setDepartments(deptsRes.data);
    };
    fetchData();
  }, []);

  // Fetch user's conversations
  const fetchConversations = useCallback(async () => {
    if (!user) return;
    const { data: partData } = await supabase
      .from("conversation_participants")
      .select("conversation_id")
      .eq("user_id", user.id);

    if (!partData || partData.length === 0) {
      setConversations([]);
      return;
    }

    const convIds = partData.map((p) => p.conversation_id);
    const { data: convData } = await supabase
      .from("conversations")
      .select("*")
      .in("id", convIds)
      .order("updated_at", { ascending: false });

    if (convData) setConversations(convData);

    const { data: allParts } = await supabase
      .from("conversation_participants")
      .select("conversation_id, user_id")
      .in("conversation_id", convIds);

    if (allParts) {
      const map: Record<string, string[]> = {};
      allParts.forEach((p) => {
        if (!map[p.conversation_id]) map[p.conversation_id] = [];
        map[p.conversation_id].push(p.user_id);
      });
      setParticipantMap(map);
    }
  }, [user]);

  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  // Fetch messages for active tab
  useEffect(() => {
    if (!activeTab) {
      setMessages([]);
      return;
    }
    const fetchMessages = async () => {
      const { data } = await supabase
        .from("messages")
        .select("*")
        .eq("conversation_id", activeTab)
        .order("created_at", { ascending: true });
      if (data) setMessages(data);
    };
    fetchMessages();
  }, [activeTab]);

  // Realtime subscription for messages
  useEffect(() => {
    const channel = supabase
      .channel("realtime-messages")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        (payload) => {
          const newMsg = payload.new as Message;
          if (newMsg.conversation_id === activeTab) {
            setMessages((prev) => [...prev, newMsg]);
          }
          if (newMsg.sender_id !== user?.id) {
            playNotificationSound();
            if (newMsg.conversation_id !== activeTab) {
              setOpenTabs((prev) =>
                prev.map((t) =>
                  t.conversationId === newMsg.conversation_id
                    ? { ...t, hasNewMessage: true }
                    : t
                )
              );
              startTitleBlink();
            }
            setUnreadUsers((prev) => ({ ...prev, [newMsg.sender_id]: true }));
          }
        }
      )
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "messages" },
        (payload) => {
          const deletedId = (payload.old as { id: string }).id;
          setMessages((prev) => prev.filter((m) => m.id !== deletedId));
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [activeTab, user?.id, playNotificationSound]);

  // Typing indicator via Realtime Presence
  useEffect(() => {
    if (!activeTab || !user) return;

    const channel = supabase.channel(`typing:${activeTab}`, {
      config: { presence: { key: user.id } },
    });

    channel
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState();
        const users = Object.keys(state);
        setTypingUsers(users);
      })
      .subscribe();

    typingChannelRef.current = channel;

    return () => {
      supabase.removeChannel(channel);
      typingChannelRef.current = null;
      setTypingUsers([]);
    };
  }, [activeTab, user]);

  // Realtime subscription for online status
  useEffect(() => {
    const channel = supabase
      .channel("realtime-profiles")
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "profiles" },
        (payload) => {
          const updated = payload.new as Profile;
          setProfiles((prev) =>
            prev.map((p) => (p.user_id === updated.user_id ? { ...p, is_online: updated.is_online } : p))
          );
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  // Update own online status
  useEffect(() => {
    if (!user) return;
    const setOnline = async () => {
      await supabase.from("profiles").update({ is_online: true }).eq("user_id", user.id);
    };
    setOnline();

    const handleBeforeUnload = () => {
      navigator.sendBeacon && supabase.from("profiles").update({ is_online: false, last_seen: new Date().toISOString() }).eq("user_id", user.id);
    };
    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      supabase.from("profiles").update({ is_online: false, last_seen: new Date().toISOString() }).eq("user_id", user.id);
    };
  }, [user]);

  const startTitleBlink = () => {
    if (blinkInterval.current) return;
    let show = false;
    blinkInterval.current = setInterval(() => {
      document.title = show ? "💬 Nova mensagem!" : originalTitle.current;
      show = !show;
    }, 1000);

    const stopBlink = () => {
      if (blinkInterval.current) {
        clearInterval(blinkInterval.current);
        blinkInterval.current = null;
      }
      document.title = originalTitle.current;
      window.removeEventListener("focus", stopBlink);
    };
    window.addEventListener("focus", stopBlink);
  };

  const openConversation = (conversationId: string, label: string) => {
    const existing = openTabs.find((t) => t.conversationId === conversationId);
    if (!existing) {
      setOpenTabs((prev) => [...prev, { conversationId, label, hasNewMessage: false }]);
    } else {
      setOpenTabs((prev) =>
        prev.map((t) =>
          t.conversationId === conversationId ? { ...t, hasNewMessage: false } : t
        )
      );
    }
    setActiveTab(conversationId);

    const participants = participantMap[conversationId] || [];
    const otherUserId = participants.find((id) => id !== user?.id);
    if (otherUserId) {
      setUnreadUsers((prev) => {
        const next = { ...prev };
        delete next[otherUserId];
        return next;
      });
    }
  };

  const closeTab = (conversationId: string) => {
    setOpenTabs((prev) => prev.filter((t) => t.conversationId !== conversationId));
    if (activeTab === conversationId) {
      const remaining = openTabs.filter((t) => t.conversationId !== conversationId);
      setActiveTab(remaining.length > 0 ? remaining[remaining.length - 1].conversationId : null);
    }
  };

  const startDirectChat = async (targetUserId: string) => {
    if (!user) return;
    const myConvIds = Object.entries(participantMap)
      .filter(([, users]) => users.includes(user.id) && users.includes(targetUserId) && users.length === 2)
      .map(([convId]) => convId);

    if (myConvIds.length > 0) {
      const existingConv = conversations.find((c) => myConvIds.includes(c.id) && !c.is_group);
      if (existingConv) {
        const target = profiles.find((p) => p.user_id === targetUserId);
        openConversation(existingConv.id, target?.full_name || "Chat");
        return;
      }
    }

    const { data: conv, error } = await supabase
      .from("conversations")
      .insert({ is_group: false, created_by: user.id })
      .select()
      .single();

    if (error || !conv) {
      toast.error("Erro ao criar conversa.");
      return;
    }

    await supabase.from("conversation_participants").insert([
      { conversation_id: conv.id, user_id: user.id },
      { conversation_id: conv.id, user_id: targetUserId },
    ]);

    await fetchConversations();
    const target = profiles.find((p) => p.user_id === targetUserId);
    openConversation(conv.id, target?.full_name || "Chat");
  };

  const createGroupChat = async (name: string, memberIds: string[]) => {
    if (!user) return;

    const { data: conv, error } = await supabase
      .from("conversations")
      .insert({ is_group: true, name, created_by: user.id })
      .select()
      .single();

    if (error || !conv) {
      toast.error("Erro ao criar grupo.");
      return;
    }

    const participants = [user.id, ...memberIds].map((uid) => ({
      conversation_id: conv.id,
      user_id: uid,
    }));

    await supabase.from("conversation_participants").insert(participants);
    await fetchConversations();
    openConversation(conv.id, name);
    toast.success(`Grupo "${name}" criado!`);
  };

  const sendMessage = async (content: string, fileUrl?: string, fileName?: string) => {
    if (!activeTab || !user) return;
    if (!content.trim() && !fileUrl) return;

    await supabase.from("messages").insert({
      conversation_id: activeTab,
      sender_id: user.id,
      content: content.trim() || null,
      file_url: fileUrl || null,
      file_name: fileName || null,
    });
    await supabase.from("conversations").update({ updated_at: new Date().toISOString() }).eq("id", activeTab);
  };

  const handleTyping = useCallback(() => {
    if (typingChannelRef.current) {
      typingChannelRef.current.track({ typing: true });
      setTimeout(() => {
        typingChannelRef.current?.untrack();
      }, 3000);
    }
  }, []);

  const handleMessageDeleted = (messageId: string) => {
    setMessages((prev) => prev.filter((m) => m.id !== messageId));
  };

  const getConversationLabel = (conv: Conversation): string => {
    if (conv.is_group && conv.name) return conv.name;
    const participants = participantMap[conv.id] || [];
    const otherUserId = participants.find((id) => id !== user?.id);
    if (otherUserId) {
      const profile = profiles.find((p) => p.user_id === otherUserId);
      return profile?.full_name || "Usuário";
    }
    return "Chat";
  };

  return (
    <div className="h-screen flex flex-col bg-background relative overflow-hidden">
      <FlowFieldBackground />

      {/* Header */}
      <header className="relative z-10 glass-card border-b shrink-0">
        <div className="px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl gradient-bg flex items-center justify-center shadow-lg">
              <MessageSquare className="w-5 h-5 text-primary-foreground" />
            </div>
            <h1 className="text-lg font-bold gradient-text">Navarro Connect</h1>
          </div>
          <div className="flex items-center gap-2">
            {isAdmin && (
              <Button variant="ghost" size="sm" onClick={() => navigate("/procedures")} className="text-muted-foreground hover:text-foreground">
                <FileSpreadsheet className="w-4 h-4 mr-1" />
                Procedimentos
              </Button>
            )}
            {isAdmin && (
              <Button variant="ghost" size="sm" onClick={() => navigate("/admin")} className="text-muted-foreground hover:text-foreground">
                <Settings className="w-4 h-4 mr-1" />
                Admin
              </Button>
            )}
            <Button variant="ghost" size="sm" onClick={signOut} className="text-muted-foreground hover:text-foreground">
              <LogOut className="w-4 h-4 mr-1" />
              Sair
            </Button>
          </div>
        </div>
      </header>

      {/* Main content */}
      <div className="flex flex-1 min-h-0 relative z-10">
        <ChatSidebar
          profiles={profiles}
          departments={departments}
          currentUserId={user?.id || ""}
          onStartDirectChat={startDirectChat}
          onCreateGroup={createGroupChat}
          unreadMap={unreadUsers}
        />

        {/* Chat area */}
        <div className="flex-1 flex flex-col min-w-0">
          <ChatTabs
            tabs={openTabs}
            activeTab={activeTab}
            onSelect={(id) => {
              setActiveTab(id);
              setOpenTabs((prev) =>
                prev.map((t) => (t.conversationId === id ? { ...t, hasNewMessage: false } : t))
              );
              const participants = participantMap[id] || [];
              const otherUserId = participants.find((uid) => uid !== user?.id);
              if (otherUserId) {
                setUnreadUsers((prev) => {
                  const next = { ...prev };
                  delete next[otherUserId];
                  return next;
                });
              }
            }}
            onClose={closeTab}
          />

          {activeTab ? (
            <>
              <ChatMessages
                messages={messages}
                currentUserId={user?.id || ""}
                profiles={profiles}
                onMessageDeleted={handleMessageDeleted}
              />
              <TypingIndicator
                typingUsers={typingUsers}
                profiles={profiles}
                currentUserId={user?.id || ""}
              />
              <ChatInput onSend={sendMessage} onTyping={handleTyping} />
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center">
                <div className="w-16 h-16 rounded-2xl gradient-bg flex items-center justify-center mx-auto mb-4 opacity-40">
                  <MessageSquare className="w-8 h-8 text-primary-foreground" />
                </div>
                <p className="text-muted-foreground text-sm">
                  Selecione um contato para iniciar uma conversa
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ChatPage;
