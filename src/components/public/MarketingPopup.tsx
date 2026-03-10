import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { X } from 'lucide-react';

type Popup = {
  id: string;
  title: string;
  image_url: string;
  link_url: string | null;
};

const DISMISSED_KEY = 'marketing_popup_dismissed';

export function MarketingPopup() {
  const [popup, setPopup] = useState<Popup | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    // Only show once per session
    if (sessionStorage.getItem(DISMISSED_KEY)) return;

    supabase
      .from('marketing_popups')
      .select('id, title, image_url, link_url')
      .eq('is_active', true)
      .order('display_order')
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          setPopup(data as Popup);
          // Small delay for better UX
          setTimeout(() => setOpen(true), 800);
        }
      });
  }, []);

  const handleDismiss = () => {
    setOpen(false);
    sessionStorage.setItem(DISMISSED_KEY, 'true');
  };

  if (!popup) return null;

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) handleDismiss(); }}>
      <DialogContent className="sm:max-w-md p-0 overflow-hidden border-0 bg-transparent shadow-2xl [&>button]:hidden">
        <div className="relative">
          <button
            onClick={handleDismiss}
            className="absolute top-2 right-2 z-10 rounded-full bg-black/60 p-1.5 text-white hover:bg-black/80 transition-colors"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
          {popup.link_url ? (
            <a href={popup.link_url} onClick={handleDismiss} target={popup.link_url.startsWith('http') ? '_blank' : '_self'} rel="noopener noreferrer">
              <img
                src={popup.image_url}
                alt={popup.title || 'Promotional offer'}
                className="w-full rounded-lg cursor-pointer"
              />
            </a>
          ) : (
            <img
              src={popup.image_url}
              alt={popup.title || 'Promotional offer'}
              className="w-full rounded-lg"
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
