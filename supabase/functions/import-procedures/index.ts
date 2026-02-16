import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface ProcedureRow {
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

function parseDate(raw: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  
  // ISO format 2026-02-02 00:00:00
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
    return trimmed.substring(0, 10);
  }
  // MM/DD/YYYY or MM/DD/YY
  const match = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (match) {
    const month = match[1].padStart(2, "0");
    const day = match[2].padStart(2, "0");
    let year = match[3];
    if (year.length === 2) year = `20${year}`;
    return `${year}-${month}-${day}`;
  }
  return null;
}

function parseCSVData(csvText: string, monthYear: string): ProcedureRow[] {
  const lines = csvText.split("\n");
  const rows: ProcedureRow[] = [];
  
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    
    // Simple CSV parse (handle quoted fields)
    const fields: string[] = [];
    let current = "";
    let inQuotes = false;
    for (const ch of line) {
      if (ch === '"') { inQuotes = !inQuotes; continue; }
      if (ch === ',' && !inQuotes) { fields.push(current.trim()); current = ""; continue; }
      current += ch;
    }
    fields.push(current.trim());

    // Fields: [0]=empty, [1]=DATA, [2]=PACIENTE, [3]=CHART, [4]=PROCEDIMENTO, [5]=$PROC, [6]=CUSTO, [7]=DenisePaid, ...
    const dateRaw = fields[1] || "";
    const patient = fields[2] || "";
    const chart = fields[3] || "";
    const procedure = fields[4] || "";
    const procValueRaw = fields[5] || "0";
    const costRaw = fields[6] || "0";
    const denisePaidRaw = (fields[7] || "").toLowerCase();
    const pctRaw = fields[9] || "";
    const squareRaw = (fields[12] || "").toLowerCase();

    // Check for total rows
    const fullLine = line.toLowerCase();
    if (fullLine.includes("total pago") || fullLine.includes("total a pagar") || fullLine.includes("pago dia")) {
      const label = patient || dateRaw || fields[0] || "Total";
      // Try to find a numeric total value in fields[11]
      const totalValStr = (fields[11] || "").replace(/[^0-9.]/g, "");
      const totalVal = parseFloat(totalValStr) || 0;
      
      if (label && (label.toLowerCase().includes("total") || label.toLowerCase().includes("pago"))) {
        rows.push({
          month_year: monthYear,
          date: null,
          patient_name: null,
          chart_number: null,
          procedure_name: null,
          proc_value: 0,
          cost: 0,
          denise_paid: false,
          percentage: 0,
          square_confirmed: "escolher",
          is_total_row: true,
          total_label: label.trim(),
          total_value: totalVal,
          sort_order: i,
        });
        continue;
      }
    }

    // Skip empty data rows (no patient name and no procedure)
    if (!patient && !procedure) continue;
    // Skip if it's a formula-only row
    if (procValueRaw.startsWith("=") && !patient) continue;

    const procValue = parseFloat(procValueRaw) || 0;
    const cost = parseFloat(costRaw) || 0;
    const denisePaid = denisePaidRaw === "sim";
    
    let percentage = 0.6;
    const pctNum = parseFloat(pctRaw);
    if (!isNaN(pctNum) && pctNum > 0 && pctNum <= 1) {
      percentage = pctNum;
    }

    const square = squareRaw === "sim" ? "sim" : squareRaw === "nao" ? "nao" : "escolher";

    rows.push({
      month_year: monthYear,
      date: parseDate(dateRaw),
      patient_name: patient || null,
      chart_number: chart ? String(Math.floor(parseFloat(chart))) : null,
      procedure_name: procedure || null,
      proc_value: procValue,
      cost: cost,
      denise_paid: denisePaid,
      percentage: percentage,
      square_confirmed: square,
      is_total_row: false,
      total_label: null,
      total_value: null,
      sort_order: i,
    });
  }
  
  return rows;
}

// Hardcoded CSV data for import
const CSV_DATA: Record<string, string> = {};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Verify admin
    const authHeader = req.headers.get("Authorization")!;
    const token = authHeader.replace("Bearer ", "");
    const { data: { user } } = await supabaseAdmin.auth.getUser(token);
    if (!user) throw new Error("Unauthorized");

    const { data: roleData } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("role", "admin")
      .maybeSingle();
    if (!roleData) throw new Error("Forbidden: admin only");

    const body = await req.json();
    
    if (body.action === "import_csv") {
      const { month_year, csv_content } = body;
      if (!month_year || !csv_content) throw new Error("Missing month_year or csv_content");
      
      // Delete existing data for this month
      await supabaseAdmin.from("procedures").delete().eq("month_year", month_year);
      
      const rows = parseCSVData(csv_content, month_year);
      if (rows.length > 0) {
        const { error } = await supabaseAdmin.from("procedures").insert(rows);
        if (error) throw error;
      }

      return new Response(JSON.stringify({ inserted: rows.length }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    throw new Error("Unknown action");
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
