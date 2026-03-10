import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Megaphone, Pin } from 'lucide-react';

export function AnnouncementsBanner() {
  const { user, role } = useAuth();
  const { t } = useLanguage();
  const [announcements, setAnnouncements] = useState<any[]>([]);

  useEffect(() => {
    if (!user) return;
    const fetch = async () => {
      const { data } = await supabase
        .from('announcements')
        .select('*')
        .or(`target_role.eq.all,target_role.eq.${role}`)
        .order('is_pinned', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(5);
      // Filter out expired
      const active = (data || []).filter(a => !a.expires_at || new Date(a.expires_at) > new Date());
      setAnnouncements(active);
    };
    fetch();
  }, [user, role]);

  if (announcements.length === 0) return null;

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <Megaphone className="h-4 w-4 text-primary" />
        <h3 className="text-sm font-semibold">{t('announcements.title')}</h3>
      </div>
      {announcements.map(a => (
        <Card key={a.id} className={`${a.is_pinned ? 'border-primary/30 bg-primary/5' : ''}`}>
          <CardContent className="p-3">
            <div className="flex items-start gap-2">
              {a.is_pinned && <Pin className="h-3 w-3 text-primary mt-1 flex-shrink-0" />}
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium">{a.title}</p>
                  {a.target_role !== 'all' && (
                    <Badge variant="outline" className="text-[10px]">{a.target_role}</Badge>
                  )}
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">{a.content}</p>
                <p className="text-[10px] text-muted-foreground mt-1">
                  {new Date(a.created_at).toLocaleDateString()}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
