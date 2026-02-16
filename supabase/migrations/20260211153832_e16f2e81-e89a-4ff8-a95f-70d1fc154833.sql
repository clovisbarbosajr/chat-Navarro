
-- Allow conversation creator to SELECT their newly created conversation

DROP POLICY IF EXISTS "Users can view their conversations" ON public.conversations;

CREATE POLICY "Users can view their conversations"
ON public.conversations
FOR SELECT
TO authenticated
USING (
  created_by = auth.uid()
  OR public.is_conversation_participant(id, auth.uid())
);
