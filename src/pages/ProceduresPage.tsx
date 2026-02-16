import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Plus, Trash2, ArrowLeft, FileSpreadsheet, DollarSign, TrendingUp, Upload } from "lucide-react";
import { motion } from "framer-motion";
import FlowFieldBackground from "@/components/FlowFieldBackground";
import { useNavigate } from "react-router-dom";

interface Procedure {
  id: string;
  month_year: string;
  date: string | null;
  patient_name: string | null;
  chart_number: string | null;
  procedure_name: string | null;
  proc_value: number;
  cost: number;
  denise_paid: boolean;
  percentage: number;
  square_confirmed: string;
  is_total_row: boolean;
  total_label: string | null;
  total_value: number | null;
  sort_order: number;
}

const MONTHS = [
  { value: "DEZ2025", label: "Dez 2025" },
  { value: "JAN2026", label: "Jan 2026" },
  { value: "FEV2026", label: "Fev 2026" },
  { value: "MARCO2026", label: "Mar 2026" },
];

const ProceduresPage = () => {
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const [procedures, setProcedures] = useState<Procedure[]>([]);
  const [activeMonth, setActiveMonth] = useState("FEV2026");
  const [showAddRow, setShowAddRow] = useState(false);
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);

  // New row form
  const [newDate, setNewDate] = useState("");
  const [newPatient, setNewPatient] = useState("");
  const [newChart, setNewChart] = useState("");
  const [newProcedure, setNewProcedure] = useState("");
  const [newProcValue, setNewProcValue] = useState("");
  const [newCost, setNewCost] = useState("");
  const [newDenisePaid, setNewDenisePaid] = useState("nao");
  const [newPercentage, setNewPercentage] = useState("0.6");
  const [newSquare, setNewSquare] = useState("escolher");

  const fetchProcedures = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("procedures")
      .select("*")
      .eq("month_year", activeMonth)
      .order("sort_order", { ascending: true });
    if (error) {
      toast.error("Erro ao carregar procedimentos");
    } else {
      setProcedures((data || []) as Procedure[]);
    }
    setLoading(false);
  }, [activeMonth]);

  useEffect(() => {
    fetchProcedures();
  }, [fetchProcedures]);

  const calcValorCusto = (procValue: number, cost: number) => procValue - cost;
  const calcSaldo = (procValue: number, cost: number, pct: number) => (procValue - cost) * pct;
  const calcValorFinal = (procValue: number, cost: number, pct: number, denisePaid: boolean) => {
    const saldo = (procValue - cost) * pct;
    return denisePaid ? saldo + cost : saldo;
  };

  const handleAddRow = async (e: React.FormEvent) => {
    e.preventDefault();
    const maxOrder = procedures.length > 0 ? Math.max(...procedures.map(p => p.sort_order)) : 0;
    const { error } = await supabase.from("procedures").insert({
      month_year: activeMonth,
      date: newDate || null,
      patient_name: newPatient || null,
      chart_number: newChart || null,
      procedure_name: newProcedure || null,
      proc_value: parseFloat(newProcValue) || 0,
      cost: parseFloat(newCost) || 0,
      denise_paid: newDenisePaid === "sim",
      percentage: parseFloat(newPercentage) || 0.6,
      square_confirmed: newSquare,
      sort_order: maxOrder + 1,
    });
    if (error) {
      toast.error("Erro ao adicionar");
    } else {
      toast.success("Procedimento adicionado!");
      setShowAddRow(false);
      resetForm();
      fetchProcedures();
    }
  };

  const resetForm = () => {
    setNewDate(""); setNewPatient(""); setNewChart(""); setNewProcedure("");
    setNewProcValue(""); setNewCost(""); setNewDenisePaid("nao");
    setNewPercentage("0.6"); setNewSquare("escolher");
  };

  const handleDeleteRow = async (id: string) => {
    if (!confirm("Deletar este registro?")) return;
    const { error } = await supabase.from("procedures").delete().eq("id", id);
    if (error) toast.error("Erro ao deletar");
    else fetchProcedures();
  };

  const handleUpdateField = async (id: string, field: string, value: unknown) => {
    const { error } = await supabase.from("procedures").update({ [field]: value }).eq("id", id);
    if (error) toast.error("Erro ao atualizar");
    else {
      setProcedures(prev => prev.map(p => p.id === id ? { ...p, [field]: value } : p));
    }
  };

  const handleImportCSV = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      const text = await file.text();
      const { data: { session } } = await supabase.auth.getSession();
      const res = await supabase.functions.invoke("import-procedures", {
        body: { action: "import_csv", month_year: activeMonth, csv_content: text },
        headers: { Authorization: `Bearer ${session?.access_token}` },
      });
      if (res.error) throw res.error;
      toast.success(`Importado: ${res.data?.inserted || 0} registros`);
      fetchProcedures();
    } catch (err: any) {
      toast.error(err.message || "Erro na importação");
    }
    setImporting(false);
    e.target.value = "";
  };

  // Summary calculations
  const dataRows = procedures.filter(p => !p.is_total_row && p.patient_name);
  const totalProcValue = dataRows.reduce((s, p) => s + (p.proc_value || 0), 0);
  const totalSaldo = dataRows.reduce((s, p) => s + calcSaldo(p.proc_value, p.cost, p.percentage), 0);
  const totalFinal = dataRows.reduce((s, p) => s + calcValorFinal(p.proc_value, p.cost, p.percentage, p.denise_paid), 0);

  return (
    <div className="min-h-screen relative bg-background">
      <FlowFieldBackground />

      {/* Header */}
      <header className="relative z-10 glass-card border-b">
        <div className="max-w-[1400px] mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => navigate("/chat")}>
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div className="w-10 h-10 rounded-xl gradient-bg flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-lg font-bold gradient-text">Procedimentos</h1>
              <p className="text-xs text-muted-foreground">Controle Financeiro</p>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={signOut} className="text-muted-foreground">
            Sair
          </Button>
        </div>
      </header>

      <div className="relative z-10 max-w-[1400px] mx-auto px-6 py-6">
        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="glass-card rounded-xl p-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-primary/20 flex items-center justify-center">
                <DollarSign className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Total Procedimentos</p>
                <p className="text-xl font-bold text-foreground">${totalProcValue.toFixed(2)}</p>
              </div>
            </div>
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="glass-card rounded-xl p-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-accent/20 flex items-center justify-center">
                <TrendingUp className="w-5 h-5 text-accent" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Saldo a Pagar</p>
                <p className="text-xl font-bold text-foreground">${totalSaldo.toFixed(2)}</p>
              </div>
            </div>
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="glass-card rounded-xl p-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-primary/20 flex items-center justify-center">
                <FileSpreadsheet className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Valor Final</p>
                <p className="text-xl font-bold text-foreground">${totalFinal.toFixed(2)}</p>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Month Tabs + Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex gap-2">
            {MONTHS.map(m => (
              <Button
                key={m.value}
                variant={activeMonth === m.value ? "default" : "secondary"}
                size="sm"
                onClick={() => setActiveMonth(m.value)}
                className={activeMonth === m.value ? "gradient-bg text-primary-foreground" : ""}
              >
                {m.label}
              </Button>
            ))}
          </div>
          <div className="flex gap-2">
            <label>
              <input
                type="file"
                accept=".csv"
                className="hidden"
                onChange={handleImportCSV}
                disabled={importing}
              />
              <Button
                variant="secondary"
                size="sm"
                disabled={importing}
                asChild
              >
                <span>
                  <Upload className="w-4 h-4 mr-1" />
                  {importing ? "Importando..." : "Importar CSV"}
                </span>
              </Button>
            </label>
            <Dialog open={showAddRow} onOpenChange={setShowAddRow}>
              <DialogTrigger asChild>
                <Button size="sm" className="gradient-bg text-primary-foreground">
                  <Plus className="w-4 h-4 mr-1" />
                  Novo Registro
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-lg">
                <DialogHeader><DialogTitle>Adicionar Procedimento</DialogTitle></DialogHeader>
                <form onSubmit={handleAddRow} className="grid grid-cols-2 gap-3">
                  <div><Label>Data</Label><Input type="date" value={newDate} onChange={e => setNewDate(e.target.value)} /></div>
                  <div><Label>Paciente</Label><Input value={newPatient} onChange={e => setNewPatient(e.target.value)} /></div>
                  <div><Label>Chart</Label><Input value={newChart} onChange={e => setNewChart(e.target.value)} /></div>
                  <div><Label>Procedimento</Label><Input value={newProcedure} onChange={e => setNewProcedure(e.target.value)} /></div>
                  <div><Label>$ Proc</Label><Input type="number" step="0.01" value={newProcValue} onChange={e => setNewProcValue(e.target.value)} /></div>
                  <div><Label>Custo $</Label><Input type="number" step="0.01" value={newCost} onChange={e => setNewCost(e.target.value)} /></div>
                  <div>
                    <Label>Denise Paid</Label>
                    <Select value={newDenisePaid} onValueChange={setNewDenisePaid}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="sim">Sim</SelectItem>
                        <SelectItem value="nao">Não</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Percentual</Label>
                    <Select value={newPercentage} onValueChange={setNewPercentage}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="0.6">60%</SelectItem>
                        <SelectItem value="0.7">70%</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Square Conf</Label>
                    <Select value={newSquare} onValueChange={setNewSquare}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="escolher">Escolher</SelectItem>
                        <SelectItem value="sim">Sim</SelectItem>
                        <SelectItem value="nao">Não</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="col-span-2">
                    <Button type="submit" className="w-full gradient-bg text-primary-foreground">Adicionar</Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {/* Table */}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass-card rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left p-3 text-xs font-medium text-muted-foreground whitespace-nowrap">DATA</th>
                  <th className="text-left p-3 text-xs font-medium text-muted-foreground whitespace-nowrap">PACIENTE</th>
                  <th className="text-left p-3 text-xs font-medium text-muted-foreground whitespace-nowrap">CHART</th>
                  <th className="text-left p-3 text-xs font-medium text-muted-foreground whitespace-nowrap">PROCEDIMENTO</th>
                  <th className="text-right p-3 text-xs font-medium text-muted-foreground whitespace-nowrap">$ PROC</th>
                  <th className="text-right p-3 text-xs font-medium text-muted-foreground whitespace-nowrap">CUSTO $</th>
                  <th className="text-center p-3 text-xs font-medium text-muted-foreground whitespace-nowrap">DENISE PAID</th>
                  <th className="text-right p-3 text-xs font-medium text-muted-foreground whitespace-nowrap">VALOR - CUSTO</th>
                  <th className="text-center p-3 text-xs font-medium text-muted-foreground whitespace-nowrap">%</th>
                  <th className="text-right p-3 text-xs font-medium text-muted-foreground whitespace-nowrap">SALDO A PAGAR</th>
                  <th className="text-right p-3 text-xs font-medium text-muted-foreground whitespace-nowrap">VALOR FINAL</th>
                  <th className="text-center p-3 text-xs font-medium text-muted-foreground whitespace-nowrap">SQUARE</th>
                  <th className="p-3 text-xs font-medium text-muted-foreground w-10"></th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={13} className="p-8 text-center text-muted-foreground">Carregando...</td></tr>
                ) : procedures.length === 0 ? (
                  <tr><td colSpan={13} className="p-8 text-center text-muted-foreground">Nenhum registro neste mês. Use "Importar Dados" ou adicione manualmente.</td></tr>
                ) : procedures.map(p => {
                  if (p.is_total_row) {
                    return (
                      <tr key={p.id} className="bg-primary/10 border-b border-border/50 font-semibold">
                        <td colSpan={10} className="p-3 text-foreground">{p.total_label || "Total"}</td>
                        <td className="p-3 text-right text-foreground">${(p.total_value || 0).toFixed(2)}</td>
                        <td></td>
                        <td className="p-3">
                          <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => handleDeleteRow(p.id)}>
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </td>
                      </tr>
                    );
                  }

                  const valorCusto = calcValorCusto(p.proc_value, p.cost);
                  const saldo = calcSaldo(p.proc_value, p.cost, p.percentage);
                  const valorFinal = calcValorFinal(p.proc_value, p.cost, p.percentage, p.denise_paid);

                  return (
                    <tr key={p.id} className="border-b border-border/30 hover:bg-muted/20 transition-colors">
                      <td className="p-3 whitespace-nowrap text-foreground">
                        {p.date ? new Date(p.date + "T12:00:00").toLocaleDateString("pt-BR") : "—"}
                      </td>
                      <td className="p-3 text-foreground font-medium">{p.patient_name || "—"}</td>
                      <td className="p-3 text-muted-foreground">{p.chart_number || "—"}</td>
                      <td className="p-3 text-foreground">{p.procedure_name || "—"}</td>
                      <td className="p-3 text-right text-foreground">${p.proc_value.toFixed(2)}</td>
                      <td className="p-3 text-right text-muted-foreground">${p.cost.toFixed(2)}</td>
                      <td className="p-3 text-center">
                        <button
                          className={`px-2 py-0.5 rounded-full text-xs font-medium transition-colors ${
                            p.denise_paid
                              ? "bg-accent/20 text-accent"
                              : "bg-destructive/20 text-destructive"
                          }`}
                          onClick={() => handleUpdateField(p.id, "denise_paid", !p.denise_paid)}
                        >
                          {p.denise_paid ? "Sim" : "Não"}
                        </button>
                      </td>
                      <td className="p-3 text-right text-foreground">${valorCusto.toFixed(2)}</td>
                      <td className="p-3 text-center">
                        <button
                          className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                          onClick={() => handleUpdateField(p.id, "percentage", p.percentage === 0.6 ? 0.7 : 0.6)}
                        >
                          {(p.percentage * 100).toFixed(0)}%
                        </button>
                      </td>
                      <td className="p-3 text-right font-medium text-foreground">${saldo.toFixed(2)}</td>
                      <td className="p-3 text-right font-semibold text-accent">${valorFinal.toFixed(2)}</td>
                      <td className="p-3 text-center">
                        <button
                          className={`px-2 py-0.5 rounded-full text-xs font-medium transition-colors ${
                            p.square_confirmed === "sim"
                              ? "bg-accent/20 text-accent"
                              : p.square_confirmed === "nao"
                              ? "bg-destructive/20 text-destructive"
                              : "bg-muted text-muted-foreground"
                          }`}
                          onClick={() => {
                            const next = p.square_confirmed === "escolher" ? "sim" : p.square_confirmed === "sim" ? "nao" : "escolher";
                            handleUpdateField(p.id, "square_confirmed", next);
                          }}
                        >
                          {p.square_confirmed === "sim" ? "Sim" : p.square_confirmed === "nao" ? "Não" : "—"}
                        </button>
                      </td>
                      <td className="p-3">
                        <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive/60 hover:text-destructive" onClick={() => handleDeleteRow(p.id)}>
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </motion.div>

        {/* Total footer */}
        {dataRows.length > 0 && (
          <div className="mt-4 glass-card rounded-xl p-4 flex justify-between items-center">
            <span className="text-sm text-muted-foreground">{dataRows.length} registros</span>
            <div className="flex gap-6 text-sm">
              <span className="text-muted-foreground">Total Proc: <span className="text-foreground font-semibold">${totalProcValue.toFixed(2)}</span></span>
              <span className="text-muted-foreground">Saldo: <span className="text-foreground font-semibold">${totalSaldo.toFixed(2)}</span></span>
              <span className="text-muted-foreground">Final: <span className="text-accent font-bold">${totalFinal.toFixed(2)}</span></span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ProceduresPage;
