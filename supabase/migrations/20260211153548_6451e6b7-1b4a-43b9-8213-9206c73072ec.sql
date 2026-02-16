
-- Allow authenticated users to create conversations reliably and prevent spoofing

-- 1) Ensure created_by is always set to auth.uid()
CREATE OR REPLACE FUNCTION public.set_conversation_created_by()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.created_by := auth.uid();
  -- Keep updated_at aligned on insert
  NEW.updated_at := COALESCE(NEW.updated_at, now());
  NEW.created_at := COALESCE(NEW.created_at, now());
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS set_conversation_created_by ON public.conversations;
CREATE TRIGGER set_conversation_created_by
BEFORE INSERT ON public.conversations
FOR EACH ROW
EXECUTE FUNCTION public.set_conversation_created_by();

-- 2) Relax INSERT policy: authenticated can insert; trigger enforces correct owner
DROP POLICY IF EXISTS "Authenticated users can create conversations" ON public.conversations;
CREATE POLICY "Authenticated users can create conversations"
ON public.conversations
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() IS NOT NULL);
