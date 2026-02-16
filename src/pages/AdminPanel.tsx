import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, KeyRound, Users, Building2, LogOut, MessageSquare } from "lucide-react";
import { motion } from "framer-motion";
import FlowFieldBackground from "@/components/FlowFieldBackground";

interface Profile {
  id: string;
  user_id: string;
  full_name: string;
  avatar_url: string | null;
  department_id: string | null;
  is_online: boolean;
  created_at: string;
}

interface Department {
  id: string;
  name: string;
  description: string | null;
}

interface UserRole {
  user_id: string;
  role: string;
}

const AdminPanel = () => {
  const { signOut } = useAuth();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [userRoles, setUserRoles] = useState<UserRole[]>([]);
  const [activeTab, setActiveTab] = useState<"users" | "departments">("users");
  const [showCreateUser, setShowCreateUser] = useState(false);
  const [showCreateDept, setShowCreateDept] = useState(false);
  const [editingUser, setEditingUser] = useState<Profile | null>(null);
  const [resetPasswordUser, setResetPasswordUser] = useState<Profile | null>(null);

  // Form states
  const [newUserUsername, setNewUserUsername] = useState("");
  const [newUserPassword, setNewUserPassword] = useState("");
  const [newUserName, setNewUserName] = useState("");
  const [newUserDept, setNewUserDept] = useState("");
  const [newUserRole, setNewUserRole] = useState("user");
  const [newDeptName, setNewDeptName] = useState("");
  const [newDeptDesc, setNewDeptDesc] = useState("");
  const [newPassword, setNewPassword] = useState("");

  // Edit form
  const [editName, setEditName] = useState("");
  const [editDept, setEditDept] = useState("");
  const [editRole, setEditRole] = useState("");

  const fetchData = async () => {
    const [profilesRes, deptsRes, rolesRes] = await Promise.all([
      supabase.from("profiles").select("*").order("full_name"),
      supabase.from("departments").select("*").order("name"),
      supabase.from("user_roles").select("*"),
    ]);
    if (profilesRes.data) setProfiles(profilesRes.data);
    if (deptsRes.data) setDepartments(deptsRes.data);
    if (rolesRes.data) setUserRoles(rolesRes.data as UserRole[]);
  };

  useEffect(() => { fetchData(); }, []);

  const getUserRole = (userId: string) => {
    return userRoles.find(r => r.user_id === userId)?.role || "user";
  };

  const getDeptName = (deptId: string | null) => {
    if (!deptId) return "—";
    return departments.find(d => d.id === deptId)?.name || "—";
  };

  const callAdminApi = async (body: Record<string, unknown>) => {
    const { data: { session } } = await supabase.auth.getSession();
    const res = await supabase.functions.invoke("admin-users", {
      body,
      headers: { Authorization: `Bearer ${session?.access_token}` },
    });
    if (res.error) throw res.error;
    return res.data;
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await callAdminApi({
        action: "create_user",
        email: newUserUsername.includes("@") ? newUserUsername : `${newUserUsername}@navarro.com`,
        password: newUserPassword,
        full_name: newUserName,
        department_id: newUserDept || null,
        role: newUserRole,
      });
      toast.success("Usuário criado com sucesso!");
      setShowCreateUser(false);
      setNewUserUsername(""); setNewUserPassword(""); setNewUserName(""); setNewUserDept(""); setNewUserRole("user");
      fetchData();
    } catch (err: any) {
      toast.error(err.message || "Erro ao criar usuário");
    }
  };

  const handleDeleteUser = async (userId: string) => {
    if (!confirm("Tem certeza que deseja deletar este usuário?")) return;
    try {
      await callAdminApi({ action: "delete_user", user_id: userId });
      toast.success("Usuário deletado");
      fetchData();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetPasswordUser) return;
    try {
      await callAdminApi({ action: "reset_password", user_id: resetPasswordUser.user_id, new_password: newPassword });
      toast.success("Senha redefinida");
      setResetPasswordUser(null);
      setNewPassword("");
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleEditUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    try {
      await callAdminApi({
        action: "update_user",
        user_id: editingUser.user_id,
        full_name: editName,
        department_id: editDept || null,
        role: editRole,
      });
      toast.success("Usuário atualizado");
      setEditingUser(null);
      fetchData();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleCreateDept = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await supabase.from("departments").insert({ name: newDeptName, description: newDeptDesc || null });
    if (error) { toast.error(error.message); return; }
    toast.success("Departamento criado");
    setShowCreateDept(false);
    setNewDeptName(""); setNewDeptDesc("");
    fetchData();
  };

  const handleDeleteDept = async (id: string) => {
    if (!confirm("Deletar departamento?")) return;
    const { error } = await supabase.from("departments").delete().eq("id", id);
    if (error) { toast.error(error.message); return; }
    toast.success("Departamento deletado");
    fetchData();
  };

  const openEditUser = (p: Profile) => {
    setEditingUser(p);
    setEditName(p.full_name);
    setEditDept(p.department_id || "");
    setEditRole(getUserRole(p.user_id));
  };

  return (
    <div className="min-h-screen relative bg-background">
      <FlowFieldBackground />
      
      {/* Header */}
      <header className="relative z-10 glass-card border-b">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl gradient-bg flex items-center justify-center">
              <MessageSquare className="w-5 h-5 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-lg font-bold gradient-text">Navarro Connect</h1>
              <p className="text-xs text-muted-foreground">Painel Administrativo</p>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={signOut} className="text-muted-foreground">
            <LogOut className="w-4 h-4 mr-2" />
            Sair
          </Button>
        </div>
      </header>

      <div className="relative z-10 max-w-7xl mx-auto px-6 py-8">
        {/* Tabs */}
        <div className="flex gap-2 mb-8">
          <Button
            variant={activeTab === "users" ? "default" : "secondary"}
            onClick={() => setActiveTab("users")}
            className={activeTab === "users" ? "gradient-bg text-primary-foreground" : ""}
          >
            <Users className="w-4 h-4 mr-2" />
            Usuários
          </Button>
          <Button
            variant={activeTab === "departments" ? "default" : "secondary"}
            onClick={() => setActiveTab("departments")}
            className={activeTab === "departments" ? "gradient-bg text-primary-foreground" : ""}
          >
            <Building2 className="w-4 h-4 mr-2" />
            Departamentos
          </Button>
        </div>

        {/* Users Tab */}
        {activeTab === "users" && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-xl font-semibold text-foreground">Usuários ({profiles.length})</h2>
              <Dialog open={showCreateUser} onOpenChange={setShowCreateUser}>
                <DialogTrigger asChild>
                  <Button className="gradient-bg text-primary-foreground">
                    <Plus className="w-4 h-4 mr-2" />
                    Novo Usuário
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader><DialogTitle>Criar Usuário</DialogTitle></DialogHeader>
                  <form onSubmit={handleCreateUser} className="space-y-4">
                    <div><Label>Nome Completo</Label><Input value={newUserName} onChange={e => setNewUserName(e.target.value)} required /></div>
                    <div><Label>Usuário</Label><Input type="text" value={newUserUsername} onChange={e => setNewUserUsername(e.target.value)} placeholder="nome.usuario" required /></div>
                    <div><Label>Senha</Label><Input type="password" value={newUserPassword} onChange={e => setNewUserPassword(e.target.value)} required minLength={6} /></div>
                    <div>
                      <Label>Departamento</Label>
                      <Select value={newUserDept} onValueChange={setNewUserDept}>
                        <SelectTrigger><SelectValue placeholder="Selecione..." /></SelectTrigger>
                        <SelectContent>
                          {departments.map(d => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>Papel</Label>
                      <Select value={newUserRole} onValueChange={setNewUserRole}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="user">Usuário</SelectItem>
                          <SelectItem value="admin">Administrador</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <Button type="submit" className="w-full gradient-bg text-primary-foreground">Criar</Button>
                  </form>
                </DialogContent>
              </Dialog>
            </div>

            <div className="glass-card rounded-xl overflow-hidden">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left p-4 text-sm font-medium text-muted-foreground">Nome</th>
                    <th className="text-left p-4 text-sm font-medium text-muted-foreground">Departamento</th>
                    <th className="text-left p-4 text-sm font-medium text-muted-foreground">Papel</th>
                    <th className="text-left p-4 text-sm font-medium text-muted-foreground">Status</th>
                    <th className="text-right p-4 text-sm font-medium text-muted-foreground">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {profiles.map(p => (
                    <tr key={p.id} className="border-b border-border/50 hover:bg-muted/30 transition-colors">
                      <td className="p-4 font-medium text-foreground">{p.full_name}</td>
                      <td className="p-4 text-muted-foreground text-sm">{getDeptName(p.department_id)}</td>
                      <td className="p-4">
                        <span className={`text-xs px-2 py-1 rounded-full font-medium ${getUserRole(p.user_id) === "admin" ? "gradient-bg text-primary-foreground" : "bg-secondary text-secondary-foreground"}`}>
                          {getUserRole(p.user_id) === "admin" ? "Admin" : "Usuário"}
                        </span>
                      </td>
                      <td className="p-4">
                        <span className="flex items-center gap-2 text-sm">
                          <span className={`w-2 h-2 rounded-full ${p.is_online ? "bg-online" : "bg-offline"}`} />
                          {p.is_online ? "Online" : "Offline"}
                        </span>
                      </td>
                      <td className="p-4 text-right">
                        <div className="flex gap-1 justify-end">
                          <Button size="icon" variant="ghost" onClick={() => openEditUser(p)}>
                            <Pencil className="w-4 h-4" />
                          </Button>
                          <Button size="icon" variant="ghost" onClick={() => { setResetPasswordUser(p); setNewPassword(""); }}>
                            <KeyRound className="w-4 h-4" />
                          </Button>
                          <Button size="icon" variant="ghost" className="text-destructive" onClick={() => handleDeleteUser(p.user_id)}>
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {profiles.length === 0 && (
                    <tr><td colSpan={5} className="p-8 text-center text-muted-foreground">Nenhum usuário cadastrado</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </motion.div>
        )}

        {/* Departments Tab */}
        {activeTab === "departments" && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-xl font-semibold text-foreground">Departamentos ({departments.length})</h2>
              <Dialog open={showCreateDept} onOpenChange={setShowCreateDept}>
                <DialogTrigger asChild>
                  <Button className="gradient-bg text-primary-foreground">
                    <Plus className="w-4 h-4 mr-2" />
                    Novo Departamento
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader><DialogTitle>Criar Departamento</DialogTitle></DialogHeader>
                  <form onSubmit={handleCreateDept} className="space-y-4">
                    <div><Label>Nome</Label><Input value={newDeptName} onChange={e => setNewDeptName(e.target.value)} required /></div>
                    <div><Label>Descrição</Label><Input value={newDeptDesc} onChange={e => setNewDeptDesc(e.target.value)} /></div>
                    <Button type="submit" className="w-full gradient-bg text-primary-foreground">Criar</Button>
                  </form>
                </DialogContent>
              </Dialog>
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {departments.map(d => (
                <div key={d.id} className="glass-card rounded-xl p-5">
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="font-semibold text-foreground">{d.name}</h3>
                      <p className="text-sm text-muted-foreground mt-1">{d.description || "Sem descrição"}</p>
                      <p className="text-xs text-muted-foreground mt-2">
                        {profiles.filter(p => p.department_id === d.id).length} membro(s)
                      </p>
                    </div>
                    <Button size="icon" variant="ghost" className="text-destructive" onClick={() => handleDeleteDept(d.id)}>
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))}
              {departments.length === 0 && (
                <p className="text-muted-foreground col-span-full text-center py-8">Nenhum departamento criado</p>
              )}
            </div>
          </motion.div>
        )}
      </div>

      {/* Edit User Dialog */}
      <Dialog open={!!editingUser} onOpenChange={(v) => !v && setEditingUser(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Editar Usuário</DialogTitle></DialogHeader>
          <form onSubmit={handleEditUser} className="space-y-4">
            <div><Label>Nome</Label><Input value={editName} onChange={e => setEditName(e.target.value)} required /></div>
            <div>
              <Label>Departamento</Label>
              <Select value={editDept} onValueChange={setEditDept}>
                <SelectTrigger><SelectValue placeholder="Nenhum" /></SelectTrigger>
                <SelectContent>
                  {departments.map(d => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Papel</Label>
              <Select value={editRole} onValueChange={setEditRole}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="user">Usuário</SelectItem>
                  <SelectItem value="admin">Administrador</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button type="submit" className="w-full gradient-bg text-primary-foreground">Salvar</Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Reset Password Dialog */}
      <Dialog open={!!resetPasswordUser} onOpenChange={(v) => !v && setResetPasswordUser(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Redefinir Senha — {resetPasswordUser?.full_name}</DialogTitle></DialogHeader>
          <form onSubmit={handleResetPassword} className="space-y-4">
            <div><Label>Nova Senha</Label><Input type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} required minLength={6} /></div>
            <Button type="submit" className="w-full gradient-bg text-primary-foreground">Redefinir</Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminPanel;
