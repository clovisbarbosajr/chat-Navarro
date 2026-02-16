
-- Create procedures table
CREATE TABLE public.procedures (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  month_year TEXT NOT NULL, -- e.g. 'DEZ2025', 'JAN2026', 'FEV2026', 'MARCO2026'
  date DATE,
  patient_name TEXT,
  chart_number TEXT,
  procedure_name TEXT,
  proc_value NUMERIC(10,2) DEFAULT 0,
  cost NUMERIC(10,2) DEFAULT 0,
  denise_paid BOOLEAN DEFAULT false,
  percentage NUMERIC(3,2) DEFAULT 0.6,
  square_confirmed TEXT DEFAULT 'escolher', -- 'sim', 'nao', 'escolher'
  is_total_row BOOLEAN DEFAULT false,
  total_label TEXT, -- for "Total pago dia..." rows
  total_value NUMERIC(10,2),
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.procedures ENABLE ROW LEVEL SECURITY;

-- Only admins can do anything with procedures
CREATE POLICY "Admins can view procedures"
  ON public.procedures FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can insert procedures"
  ON public.procedures FOR INSERT
  TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update procedures"
  ON public.procedures FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete procedures"
  ON public.procedures FOR DELETE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- Index for fast month_year filtering
CREATE INDEX idx_procedures_month_year ON public.procedures(month_year);

-- Updated_at trigger
CREATE TRIGGER update_procedures_updated_at
  BEFORE UPDATE ON public.procedures
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
