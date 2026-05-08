import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { ExternalLink, HardDrive, Unlink } from "lucide-react";

export function GoogleConnect({ compact = false }: { compact?: boolean }) {
  const { isGoogleLinked, user, isDemoMode } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const disconnectMutation = useMutation({
    mutationFn: () => apiRequest("DELETE", "/api/google/disconnect"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/google/status"] });
      toast({ title: "Google disconnected" });
    },
  });

  if (!user || isDemoMode) return null;

  if (isGoogleLinked) {
    return (
      <div className={compact ? "flex items-center gap-1.5" : "flex items-center gap-2"}>
        <span className={compact ? "text-xs text-blue font-medium flex items-center gap-1" : "text-sm text-blue font-medium flex items-center gap-1.5"}>
          <HardDrive className={compact ? "w-3 h-3" : "w-4 h-4"} />
          Google connected
        </span>
        <button
          onClick={() => disconnectMutation.mutate()}
          disabled={disconnectMutation.isPending}
          className="text-xs text-muted-foreground hover:text-destructive transition-colors"
          title="Disconnect Google"
        >
          <Unlink className="w-3 h-3" />
        </button>
      </div>
    );
  }

  return (
    <a href="/auth/google">
      <Button
        size={compact ? "sm" : "default"}
        variant="outline"
        className="gap-2"
      >
        <HardDrive className="w-4 h-4" />
        Connect Google
      </Button>
    </a>
  );
}

export function SaveToDriveButton({
  endpoint,
  fileName,
  body,
  label = "Save to Drive",
  size = "sm",
}: {
  endpoint: string;
  fileName?: string;
  body?: Record<string, unknown>;
  label?: string;
  size?: "sm" | "default";
}) {
  const { isGoogleLinked, user, isDemoMode } = useAuth();
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);

  if (!user || isDemoMode) return null;

  const handleSave = async () => {
    if (!isGoogleLinked) {
      toast({
        title: "Connect Google first",
        description: "Link your Google account to save files to Drive.",
        action: (
          <a href="/auth/google" className="text-blue underline text-sm font-medium">
            Connect
          </a>
        ),
      });
      return;
    }

    setSaving(true);
    try {
      const res = await apiRequest("POST", endpoint, body ?? {});
      const { url } = await res.json() as { url: string };
      toast({
        title: `${fileName ?? "File"} saved to Drive`,
        action: (
          <a href={url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-blue underline text-sm font-medium">
            Open <ExternalLink className="w-3 h-3" />
          </a>
        ),
      });
    } catch {
      toast({ title: "Save failed", description: "Could not save to Google Drive.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Button size={size} variant="outline" onClick={handleSave} disabled={saving} className="gap-1.5">
      <HardDrive className="w-3.5 h-3.5" />
      {saving ? "Saving…" : label}
    </Button>
  );
}
