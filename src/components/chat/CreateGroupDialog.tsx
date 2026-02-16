import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Users } from "lucide-react";
import type { Profile } from "@/pages/ChatPage";

interface CreateGroupDialogProps {
  profiles: Profile[];
  currentUserId: string;
  onCreateGroup: (name: string, memberIds: string[]) => void;
}

const CreateGroupDialog = ({ profiles, currentUserId, onCreateGroup }: CreateGroupDialogProps) => {
  const [open, setOpen] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [selectedUsers, setSelectedUsers] = useState<Set<string>>(new Set());

  const otherProfiles = profiles.filter((p) => p.user_id !== currentUserId);

  const toggleUser = (userId: string) => {
    setSelectedUsers((prev) => {
      const next = new Set(prev);
      if (next.has(userId)) next.delete(userId);
      else next.add(userId);
      return next;
    });
  };

  const handleCreate = () => {
    if (!groupName.trim() || selectedUsers.size < 2) return;
    onCreateGroup(groupName.trim(), Array.from(selectedUsers));
    setGroupName("");
    setSelectedUsers(new Set());
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="w-full justify-start gap-2 text-muted-foreground hover:text-foreground">
          <Users className="w-4 h-4" />
          Criar Grupo
        </Button>
      </DialogTrigger>
      <DialogContent className="bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Criar Grupo</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <Input
            placeholder="Nome do grupo..."
            value={groupName}
            onChange={(e) => setGroupName(e.target.value)}
            className="bg-secondary/50 border-border"
          />
          <div className="space-y-2 max-h-60 overflow-y-auto">
            <p className="text-xs text-muted-foreground font-medium">Selecione os membros (mín. 2):</p>
            {otherProfiles.map((p) => (
              <label
                key={p.user_id}
                className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-secondary/60 cursor-pointer transition-colors"
              >
                <Checkbox
                  checked={selectedUsers.has(p.user_id)}
                  onCheckedChange={() => toggleUser(p.user_id)}
                />
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full bg-secondary flex items-center justify-center text-xs font-semibold text-muted-foreground">
                    {p.full_name.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase()}
                  </div>
                  <span className="text-sm text-foreground">{p.full_name}</span>
                </div>
              </label>
            ))}
          </div>
          <Button
            onClick={handleCreate}
            disabled={!groupName.trim() || selectedUsers.size < 2}
            className="w-full gradient-bg gradient-bg-hover text-primary-foreground"
          >
            Criar Grupo ({selectedUsers.size} membros)
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default CreateGroupDialog;
