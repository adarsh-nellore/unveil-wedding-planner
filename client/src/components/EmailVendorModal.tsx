import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Send } from "lucide-react";

interface Vendor {
  vendorName: string;
  contactName?: string | null;
  email?: string | null;
  category: string;
}

export function EmailVendorButton({ vendor }: { vendor: Vendor }) {
  const { isGoogleLinked, user, isDemoMode } = useAuth();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);

  if (!user || isDemoMode || !vendor.email) return null;

  const handleClick = () => {
    if (!isGoogleLinked) {
      toast({
        title: "Connect Google first",
        description: "Link your Google account to send emails from the app.",
        action: (
          <a href="/auth/google" className="text-blue underline text-sm font-medium">Connect</a>
        ),
      });
      return;
    }
    setOpen(true);
  };

  return (
    <>
      <button
        onClick={handleClick}
        className="text-xs text-blue hover:text-blue/80 font-medium transition-colors flex items-center gap-1"
        title="Send email via Gmail"
      >
        <Send className="w-3 h-3" /> Email
      </button>
      <EmailModal vendor={vendor} open={open} onClose={() => setOpen(false)} />
    </>
  );
}

function EmailModal({ vendor, open, onClose }: { vendor: Vendor; open: boolean; onClose: () => void }) {
  const { toast } = useToast();
  const [to, setTo] = useState(vendor.email ?? "");
  const [subject, setSubject] = useState(`Re: ${vendor.category} services — ${vendor.vendorName}`);
  const [body, setBody] = useState(
    `Hi ${vendor.contactName || vendor.vendorName},\n\nI'm reaching out regarding ${vendor.category} services for our upcoming wedding.\n\n`
  );

  const sendMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/gmail/send", { to, subject, body }),
    onSuccess: () => {
      toast({ title: "Email sent", description: `Sent to ${to} via your Gmail account.` });
      onClose();
    },
    onError: () => {
      toast({ title: "Send failed", description: "Could not send the email.", variant: "destructive" });
    },
  });

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-serif">Email {vendor.vendorName}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 mt-2">
          <div className="space-y-1.5">
            <Label htmlFor="email-to">To</Label>
            <Input id="email-to" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="email-subject">Subject</Label>
            <Input id="email-subject" value={subject} onChange={(e) => setSubject(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="email-body">Message</Label>
            <Textarea
              id="email-body"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={6}
              className="resize-none"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={onClose}>Cancel</Button>
            <Button
              onClick={() => sendMutation.mutate()}
              disabled={sendMutation.isPending || !to || !subject || !body}
              className="gap-2"
            >
              <Send className="w-3.5 h-3.5" />
              {sendMutation.isPending ? "Sending…" : "Send via Gmail"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
