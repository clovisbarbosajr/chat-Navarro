import { X } from "lucide-react";
import type { OpenTab } from "@/pages/ChatPage";

interface ChatTabsProps {
  tabs: OpenTab[];
  activeTab: string | null;
  onSelect: (conversationId: string) => void;
  onClose: (conversationId: string) => void;
}

const ChatTabs = ({ tabs, activeTab, onSelect, onClose }: ChatTabsProps) => {
  if (tabs.length === 0) return null;

  return (
    <div className="flex items-center gap-1 px-2 py-1.5 border-b border-border bg-muted/30 overflow-x-auto shrink-0">
      {tabs.map((tab) => (
        <button
          key={tab.conversationId}
          onClick={() => onSelect(tab.conversationId)}
          className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-all shrink-0 max-w-[180px] ${
            activeTab === tab.conversationId
              ? "gradient-bg text-primary-foreground shadow-sm"
              : tab.hasNewMessage
              ? "bg-muted text-foreground animate-tab-blink"
              : "bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          <span className="truncate">{tab.label}</span>
          <span
            onClick={(e) => {
              e.stopPropagation();
              onClose(tab.conversationId);
            }}
            className="shrink-0 w-4 h-4 rounded-full flex items-center justify-center hover:bg-background/30 transition-colors cursor-pointer"
          >
            <X className="w-3 h-3" />
          </span>
        </button>
      ))}
    </div>
  );
};

export default ChatTabs;
