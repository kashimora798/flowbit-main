import { useEffect, useState } from 'react';
import { Zap } from 'lucide-react';

interface XPCelebrationProps {
  xp: number;
  show: boolean;
  onComplete?: () => void;
}

export function XPCelebration({ xp, show, onComplete }: XPCelebrationProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (show && xp > 0) {
      setVisible(true);
      const t = setTimeout(() => {
        setVisible(false);
        onComplete?.();
      }, 2500);
      return () => clearTimeout(t);
    }
  }, [show, xp, onComplete]);

  if (!visible) return null;

  return (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 animate-slide-in-from-top">
      <div className="flex items-center gap-2 bg-background border-2 border-primary shadow-lg rounded-full px-5 py-2.5">
        <Zap className="h-5 w-5 text-yellow-500 animate-pulse" />
        <span className="text-lg font-extrabold text-primary">+{xp} XP</span>
        <span className="text-sm text-muted-foreground">🔥 Keep it up!</span>
      </div>
    </div>
  );
}
