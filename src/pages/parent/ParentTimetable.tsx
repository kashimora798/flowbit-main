import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Clock } from 'lucide-react';

const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

export default function ParentTimetable() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [slots, setSlots] = useState<any[]>([]);
  const [childName, setChildName] = useState('');

  useEffect(() => { if (user) fetchData(); }, [user]);

  const fetchData = async () => {
    // Find children
    const { data: children } = await supabase.from('students').select('id, name').eq('parent_user_id', user!.id);
    if (!children?.length) return;
    setChildName(children.map(c => c.name).join(', '));

    const studentIds = children.map(c => c.id);
    const { data: enrollments } = await supabase.from('batch_students').select('batch_id').in('student_id', studentIds);
    if (!enrollments?.length) return;

    const batchIds = [...new Set(enrollments.map(e => e.batch_id))];
    const { data } = await supabase.from('timetable_slots')
      .select('*, batches(name), rooms(name), profiles:teacher_id(full_name)')
      .in('batch_id', batchIds)
      .eq('is_active', true)
      .order('day_of_week').order('start_time');
    setSlots(data || []);
  };

  const today = new Date().getDay();
  const todayIndex = today === 0 ? 6 : today - 1;

  const groupedByDay = DAYS.map((day, idx) => ({
    day,
    slots: slots.filter(s => s.day_of_week === idx),
  }));

  const todaySlots = slots.filter(s => s.day_of_week === todayIndex);

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Clock className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold">{t('nav.timetable')}</h1>
          {childName && <Badge variant="outline">{childName}</Badge>}
        </div>

        {todaySlots.length > 0 && (
          <Card className="border-primary/30 bg-primary/5">
            <CardHeader className="pb-2"><CardTitle className="text-lg">📅 Today's Classes</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {todaySlots.map(s => (
                <div key={s.id} className="flex justify-between items-center p-2 rounded bg-background">
                  <div>
                    <p className="font-medium">{s.subject}</p>
                    <p className="text-xs text-muted-foreground">
                      {(s.batches as any)?.name} • {(s.profiles as any)?.full_name || ''}
                      {(s.rooms as any)?.name ? ` • ${(s.rooms as any).name}` : ''}
                    </p>
                  </div>
                  <Badge variant="outline">{s.start_time?.slice(0, 5)} - {s.end_time?.slice(0, 5)}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {groupedByDay.filter(g => g.slots.length > 0).map(g => (
            <Card key={g.day} className={g.day === DAYS[todayIndex] ? 'ring-2 ring-primary/30' : ''}>
              <CardHeader className="pb-2"><CardTitle className="text-lg">{t(`timetable.${g.day}`)}</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {g.slots.map(s => (
                  <div key={s.id} className="flex justify-between items-center p-2 rounded bg-muted/50">
                    <div>
                      <p className="font-medium">{s.subject}</p>
                      <p className="text-xs text-muted-foreground">
                        {(s.batches as any)?.name} • {(s.profiles as any)?.full_name || ''}
                        {(s.rooms as any)?.name ? ` • 📍${(s.rooms as any).name}` : ''}
                      </p>
                    </div>
                    <Badge variant="outline">{s.start_time?.slice(0, 5)} - {s.end_time?.slice(0, 5)}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
          {slots.length === 0 && (
            <Card className="col-span-full"><CardContent className="py-8 text-center text-muted-foreground">{t('common.noData')}</CardContent></Card>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
