import type { Profile } from "@/pages/ChatPage";

interface TypingIndicatorProps {
  typingUsers: string[];
  profiles: Profile[];
  currentUserId: string;
}

const TypingIndicator = ({ typingUsers, profiles, currentUserId }: TypingIndicatorProps) => {
  const others = typingUsers.filter((id) => id !== currentUserId);
  if (others.length === 0) return null;

  const names = others
    .map((id) => profiles.find((p) => p.user_id === id)?.full_name?.split(" ")[0] || "Alguém")
    .join(", ");

  return (
    <div className="px-4 py-1.5 shrink-0">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <div className="flex gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-accent animate-bounce" style={{ animationDelay: "0ms" }} />
          <span className="w-1.5 h-1.5 rounded-full bg-accent animate-bounce" style={{ animationDelay: "150ms" }} />
          <span className="w-1.5 h-1.5 rounded-full bg-accent animate-bounce" style={{ animationDelay: "300ms" }} />
        </div>
        <span>{names} está digitando...</span>
      </div>
    </div>
  );
};

export default TypingIndicator;
