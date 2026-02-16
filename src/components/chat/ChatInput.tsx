import { useState, useRef, useCallback } from "react";
import { Send, Paperclip, Mic, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface ChatInputProps {
  onSend: (content: string, fileUrl?: string, fileName?: string) => void;
  onTyping?: () => void;
}

const ChatInput = ({ onSend, onTyping }: ChatInputProps) => {
  const [text, setText] = useState("");
  const [uploading, setUploading] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordingIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const handleSend = () => {
    if (!text.trim()) return;
    onSend(text);
    setText("");
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setText(e.target.value);
    if (onTyping) {
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      onTyping();
      typingTimeoutRef.current = setTimeout(() => {}, 2000);
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      toast.error("Arquivo muito grande. Máximo 10MB.");
      return;
    }

    setUploading(true);
    try {
      const ext = file.name.split(".").pop();
      const path = `${crypto.randomUUID()}.${ext}`;

      const { error } = await supabase.storage
        .from("chat-attachments")
        .upload(path, file);

      if (error) throw error;

      const { data: urlData } = supabase.storage
        .from("chat-attachments")
        .getPublicUrl(path);

      onSend("", urlData.publicUrl, file.name);
      toast.success("Arquivo enviado!");
    } catch (err) {
      console.error("Upload error:", err);
      toast.error("Erro ao enviar arquivo.");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream, { mimeType: "audio/webm" });
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      mediaRecorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        if (blob.size < 1000) {
          toast.error("Áudio muito curto.");
          return;
        }
        await uploadAudio(blob);
      };

      mediaRecorder.start();
      setRecording(true);
      setRecordingTime(0);
      recordingIntervalRef.current = setInterval(() => {
        setRecordingTime((t) => t + 1);
      }, 1000);
    } catch {
      toast.error("Não foi possível acessar o microfone.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    setRecording(false);
    if (recordingIntervalRef.current) {
      clearInterval(recordingIntervalRef.current);
      recordingIntervalRef.current = null;
    }
    setRecordingTime(0);
  };

  const uploadAudio = async (blob: Blob) => {
    setUploading(true);
    try {
      const path = `${crypto.randomUUID()}.webm`;
      const { error } = await supabase.storage
        .from("chat-attachments")
        .upload(path, blob, { contentType: "audio/webm" });

      if (error) throw error;

      const { data: urlData } = supabase.storage
        .from("chat-attachments")
        .getPublicUrl(path);

      onSend("", urlData.publicUrl, "audio.webm");
      toast.success("Áudio enviado!");
    } catch (err) {
      console.error("Audio upload error:", err);
      toast.error("Erro ao enviar áudio.");
    } finally {
      setUploading(false);
    }
  };

  const formatRecordingTime = (seconds: number) => {
    const m = Math.floor(seconds / 60).toString().padStart(2, "0");
    const s = (seconds % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  return (
    <div className="border-t border-border p-3 glass-card shrink-0">
      <div className="flex items-end gap-2">
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          onChange={handleFileSelect}
          accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt,.zip,.rar"
        />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading || recording}
          className="text-muted-foreground hover:text-foreground h-10 w-10 shrink-0"
        >
          <Paperclip className="w-5 h-5" />
        </Button>

        {recording ? (
          <div className="flex-1 flex items-center gap-3 px-4 py-2.5 rounded-xl border border-destructive/50 bg-destructive/10">
            <span className="w-2.5 h-2.5 rounded-full bg-destructive animate-pulse" />
            <span className="text-sm font-medium text-foreground">
              Gravando... {formatRecordingTime(recordingTime)}
            </span>
          </div>
        ) : (
          <textarea
            ref={inputRef}
            value={text}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            placeholder="Digite sua mensagem..."
            rows={1}
            className="flex-1 resize-none rounded-xl border border-input bg-secondary/50 px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring max-h-32"
            style={{ minHeight: "40px" }}
          />
        )}

        {recording ? (
          <Button
            onClick={stopRecording}
            className="bg-destructive hover:bg-destructive/90 text-destructive-foreground h-10 w-10 p-0 rounded-xl shrink-0"
          >
            <Square className="w-4 h-4" />
          </Button>
        ) : text.trim() ? (
          <Button
            onClick={handleSend}
            disabled={uploading}
            className="gradient-bg gradient-bg-hover text-primary-foreground h-10 w-10 p-0 rounded-xl shrink-0"
          >
            <Send className="w-4 h-4" />
          </Button>
        ) : (
          <Button
            onClick={startRecording}
            disabled={uploading}
            className="gradient-bg gradient-bg-hover text-primary-foreground h-10 w-10 p-0 rounded-xl shrink-0"
          >
            <Mic className="w-4 h-4" />
          </Button>
        )}
      </div>
    </div>
  );
};

export default ChatInput;
