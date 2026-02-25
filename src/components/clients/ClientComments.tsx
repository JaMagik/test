import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";
import { Send } from "lucide-react";
import { logTimelineEvent } from "@/utils/timelineLogger";

interface ClientCommentsProps {
  clientId: string;
}

// Deterministic color from user ID
const USER_COLORS = [
  "hsl(210, 70%, 50%)", "hsl(340, 70%, 50%)", "hsl(150, 70%, 40%)",
  "hsl(30, 80%, 50%)", "hsl(270, 60%, 55%)", "hsl(180, 60%, 40%)",
  "hsl(0, 70%, 50%)", "hsl(60, 70%, 40%)", "hsl(120, 50%, 45%)",
  "hsl(300, 60%, 50%)",
];

function getUserColor(userId: string): string {
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    hash = userId.charCodeAt(i) + ((hash << 5) - hash);
  }
  return USER_COLORS[Math.abs(hash) % USER_COLORS.length];
}

export default function ClientComments({ clientId }: ClientCommentsProps) {
  const { user } = useAuth();
  const [comments, setComments] = useState<any[]>([]);
  const [profiles, setProfiles] = useState<Record<string, string>>({});
  const [newComment, setNewComment] = useState("");
  const [sending, setSending] = useState(false);

  const loadComments = async () => {
    const { data } = await supabase
      .from("comments")
      .select("*")
      .eq("client_id", clientId)
      .order("created_at", { ascending: false });
    setComments(data ?? []);

    // Load profile names for comment authors
    const userIds = [...new Set((data ?? []).map((c: any) => c.created_by).filter(Boolean))];
    if (userIds.length > 0) {
      const { data: profs } = await supabase
        .from("profiles")
        .select("user_id, full_name")
        .in("user_id", userIds);
      const map: Record<string, string> = {};
      (profs ?? []).forEach((p: any) => { map[p.user_id] = p.full_name; });
      setProfiles(map);
    }
  };

  useEffect(() => { loadComments(); }, [clientId]);

  const handleAdd = async () => {
    if (!newComment.trim() || !user) return;
    setSending(true);
    await supabase.from("comments").insert({
      client_id: clientId,
      content: newComment.trim(),
      created_by: user.id,
    } as any);
    await logTimelineEvent({
      eventType: "note_added",
      title: "Dodano komentarz",
      description: newComment.trim().slice(0, 200),
      clientId,
      entityType: "client",
      entityId: clientId,
      userId: user.id,
    });
    setNewComment("");
    setSending(false);
    loadComments();
  };

  return (
    <div className="space-y-4">
      {/* Input */}
      <div className="flex gap-2 items-end">
        <Textarea
          value={newComment}
          onChange={e => setNewComment(e.target.value)}
          placeholder="Napisz komentarz..."
          rows={2}
          className="flex-1"
          onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleAdd(); } }}
        />
        <Button onClick={handleAdd} disabled={!newComment.trim() || sending} size="sm" className="gap-1.5">
          <Send className="h-3.5 w-3.5" />
          Wyślij
        </Button>
      </div>

      {/* Comments list */}
      {comments.length === 0 ? (
        <p className="text-center text-sm text-muted-foreground py-8">Brak komentarzy. Napisz pierwszy!</p>
      ) : (
        <div className="space-y-2">
          {comments.map(c => {
            const authorName = c.created_by ? (profiles[c.created_by] || "Użytkownik") : "System";
            const color = c.created_by ? getUserColor(c.created_by) : "hsl(0, 0%, 50%)";
            return (
              <Card key={c.id} className="border-border/50">
                <CardContent className="p-3">
                  <div className="flex items-center gap-2 mb-1">
                    <div
                      className="h-6 w-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0"
                      style={{ backgroundColor: color }}
                    >
                      {authorName[0]?.toUpperCase() ?? "?"}
                    </div>
                    <span className="text-sm font-semibold" style={{ color }}>
                      {authorName}
                    </span>
                    <span className="text-[10px] text-muted-foreground ml-auto">
                      {new Date(c.created_at).toLocaleString("pl-PL", {
                        day: "2-digit", month: "2-digit", year: "numeric",
                        hour: "2-digit", minute: "2-digit",
                      })}
                    </span>
                  </div>
                  <p className="text-sm pl-8">{c.content}</p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
