import { useState, useEffect } from "react";
import { Input } from "@/components/ui/input";
import { Search, ChevronDown, ChevronRight } from "lucide-react";
import type { Profile, Department } from "@/pages/ChatPage";
import CreateGroupDialog from "./CreateGroupDialog";

interface ChatSidebarProps {
  profiles: Profile[];
  departments: Department[];
  currentUserId: string;
  onStartDirectChat: (userId: string) => void;
  onCreateGroup: (name: string, memberIds: string[]) => void;
  unreadMap: Record<string, boolean>;
}

const ChatSidebar = ({
  profiles,
  departments,
  currentUserId,
  onStartDirectChat,
  onCreateGroup,
  unreadMap,
}: ChatSidebarProps) => {
  const [search, setSearch] = useState("");
  const [expandedDepts, setExpandedDepts] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (departments.length > 0) {
      setExpandedDepts(new Set(departments.map(d => d.id)));
    }
  }, [departments]);

  const otherProfiles = profiles.filter((p) => p.user_id !== currentUserId);
  const filteredProfiles = otherProfiles.filter((p) =>
    p.full_name.toLowerCase().includes(search.toLowerCase())
  );

  const toggleDept = (deptId: string) => {
    setExpandedDepts((prev) => {
      const next = new Set(prev);
      if (next.has(deptId)) next.delete(deptId);
      else next.add(deptId);
      return next;
    });
  };

  const profilesByDept = (deptId: string | null) =>
    filteredProfiles.filter((p) => p.department_id === deptId);

  const noDeptProfiles = profilesByDept(null);

  return (
    <div className="w-72 glass-card border-r flex flex-col shrink-0 h-full">
      {/* Search + Create Group */}
      <div className="p-3 border-b border-border space-y-2">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Buscar contatos..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-9 text-sm bg-secondary/50 border-border"
          />
        </div>
        <CreateGroupDialog
          profiles={profiles}
          currentUserId={currentUserId}
          onCreateGroup={onCreateGroup}
        />
      </div>

      <div className="flex-1 overflow-y-auto">
        {/* Departments */}
        {departments.map((dept) => {
          const members = profilesByDept(dept.id);
          if (members.length === 0 && search) return null;
          return (
            <div key={dept.id} className="p-2">
              <button
                onClick={() => toggleDept(dept.id)}
                className="flex items-center gap-2 w-full px-2 py-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider hover:text-foreground transition-colors"
              >
                {expandedDepts.has(dept.id) ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                {dept.name}
                <span className="ml-auto text-[10px] opacity-60">{members.length}</span>
              </button>
              {expandedDepts.has(dept.id) && (
                <div className="space-y-0.5 mt-1">
                  {members.map((p) => (
                    <ContactItem
                      key={p.id}
                      profile={p}
                      hasUnread={!!unreadMap[p.user_id]}
                      onClick={() => onStartDirectChat(p.user_id)}
                    />
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {/* No department */}
        {noDeptProfiles.length > 0 && (
          <div className="p-2">
            <p className="px-2 py-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Sem departamento
            </p>
            <div className="space-y-0.5 mt-1">
              {noDeptProfiles.map((p) => (
                <ContactItem
                  key={p.id}
                  profile={p}
                  hasUnread={!!unreadMap[p.user_id]}
                  onClick={() => onStartDirectChat(p.user_id)}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const ContactItem = ({ profile, hasUnread, onClick }: { profile: Profile; hasUnread: boolean; onClick: () => void }) => {
  const initials = profile.full_name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-3 w-full px-3 py-2 rounded-lg hover:bg-secondary/60 transition-all text-left ${
        hasUnread ? "bg-secondary/40 ring-1 ring-accent/50 animate-tab-blink" : ""
      }`}
    >
      <div className="relative shrink-0">
        <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center text-xs font-semibold text-muted-foreground">
          {initials}
        </div>
        <span
          className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-card ${
            profile.is_online ? "bg-online animate-pulse-glow" : "bg-offline"
          }`}
        />
      </div>
      <div className="min-w-0 flex-1">
        <p className={`text-sm font-medium truncate ${hasUnread ? "text-foreground font-bold" : "text-foreground"}`}>
          {profile.full_name}
        </p>
        <p className="text-xs text-muted-foreground">{profile.is_online ? "Online" : "Offline"}</p>
      </div>
      {hasUnread && (
        <div className="w-2.5 h-2.5 rounded-full bg-accent shrink-0 animate-pulse-glow" />
      )}
    </button>
  );
};

export default ChatSidebar;
