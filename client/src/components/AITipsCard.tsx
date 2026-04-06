import { Lightbulb, X } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { cn } from "@/lib/utils";

interface AITipsCardProps {
  title?: string;
  tips: string[];
  variant?: "default" | "compact" | "full";
  onDismiss?: () => void;
  icon?: React.ReactNode;
}

export function AITipsCard({
  title = "💡 AI Tips",
  tips,
  variant = "default",
  onDismiss,
  icon,
}: AITipsCardProps) {
  const [visibleTips, setVisibleTips] = useState(tips.slice(0, variant === "compact" ? 1 : variant === "full" ? 5 : 2));

  if (visibleTips.length === 0) return null;

  return (
    <Card className={cn(
      "border-primary/20 bg-primary/5 shadow-sm",
      variant === "compact" ? "" : "border-2"
    )}>
      <CardHeader className={cn("pb-2", variant === "compact" ? "py-3 px-4" : "py-4")}>
        <div className="flex items-start justify-between gap-2">
          <CardTitle className={cn(
            "flex items-center gap-2 font-semibold text-primary",
            variant === "compact" ? "text-sm" : "text-base"
          )}>
            {icon || <Lightbulb className="w-4 h-4" />}
            {title}
          </CardTitle>
          {onDismiss && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onDismiss}
              className="h-6 w-6 p-0 hover:bg-primary/10"
            >
              <X className="w-3 h-3" />
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className={cn(
        variant === "compact" ? "px-4 pb-3" : "pb-4",
        variant === "full" ? "space-y-3" : "space-y-2"
      )}>
        <div className={cn(
          "space-y-2",
          variant === "full" ? "space-y-3" : ""
        )}>
          {visibleTips.map((tip, idx) => (
            <div key={idx} className={cn(
              "text-foreground/80",
              variant === "compact" ? "text-xs" : variant === "full" ? "text-sm" : "text-sm"
            )}>
              {tip}
            </div>
          ))}
        </div>
        {tips.length > visibleTips.length && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setVisibleTips(tips)}
            className="h-auto p-0 text-primary text-xs font-medium"
          >
            Show {tips.length - visibleTips.length} more tips →
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
