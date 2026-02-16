
-- Fix overly permissive participant insert policy
DROP POLICY "Authenticated users can add participants" ON public.conversation_participants;

CREATE POLICY "Users can add participants to their conversations"
ON public.conversation_participants FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.conversations
    WHERE id = conversation_participants.conversation_id AND created_by = auth.uid()
  )
  OR auth.uid() = user_id
);
