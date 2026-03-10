import { DashboardLayout } from '@/components/DashboardLayout';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { BookOpen, CalendarCheck, Users, Clock, FileText } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { useQuery } from '@tanstack/react-query';
import { InterventionAlerts } from '@/components/teacher/InterventionAlerts';
import { SyllabusTracker } from '@/components/teacher/SyllabusTracker';

async function fetchTeacherDashboard(userId: string) {
  const { data: bt } = await supabase.from('batch_teachers').select('batch_id').eq('teacher_id', userId);
  const batchIds = bt?.map(b => b.batch_id) || [];

  let studentCount = 0;
  if (batchIds.length > 0) {
    const { count } = await supabase.from('batch_students').select('id', { count: 'exact', head: true }).in('batch_id', batchIds);
    studentCount = count || 0;
  }

  const startOfMonth = new Date(); startOfMonth.setDate(1);
  let testCount = 0;
  if (batchIds.length > 0) {
    const { count } = await supabase.from('tests').select('id', { count: 'exact', head: true })
      .in('batch_id', batchIds).gte('created_at', startOfMonth.toISOString());
    testCount = count || 0;
  }

  const today = new Date().getDay();
  const { data: slots } = await supabase.from('timetable_slots')
    .select('*, batches(name), rooms(name)')
    .eq('teacher_id', userId).eq('day_of_week', today).eq('is_active', true)
    .order('start_time');

  let testPerformance: any[] = [];
  if (batchIds.length > 0) {
    const { data: tests } = await supabase.from('tests').select('id, name, total_marks, batch_id')
      .in('batch_id', batchIds).order('created_at', { ascending: false }).limit(5);
    if (tests && tests.length > 0) {
      for (const test of tests) {
        const { data: scores } = await supabase.from('test_scores').select('marks_obtained').eq('test_id', test.id);
        if (scores && scores.length > 0) {
          const avg = scores.reduce((sum, s) => sum + (s.marks_obtained || 0), 0) / scores.length;
          testPerformance.push({ name: test.name.slice(0, 12), avg: Math.round(avg), total: test.total_marks });
        }
      }
      testPerformance.reverse();
    }
  }

  return {
    stats: { batches: batchIds.length, students: studentCount, testsThisMonth: testCount },
    todaySlots: slots || [],
    testPerformance,
    batchIds,
  };
}

function TeacherDashboardSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-8 w-64" />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Skeleton className="h-64 rounded-xl" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    </div>
  );
}

export default function TeacherDashboard() {
  const { t } = useLanguage();
  const { user, profile } = useAuth();

  const { data, isLoading } = useQuery({
    queryKey: ['teacher-dashboard', user?.id],
    queryFn: () => fetchTeacherDashboard(user!.id),
    enabled: !!user,
    staleTime: 3 * 60 * 1000,
  });

  if (isLoading || !data) {
    return <DashboardLayout><TeacherDashboardSkeleton /></DashboardLayout>;
  }

  const { stats, todaySlots, testPerformance, batchIds } = data;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <h1 className="text-2xl font-bold">{t('dashboard.welcome')}, {profile?.full_name || ''} 👋</h1>
        
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{t('dashboard.myBatches')}</CardTitle>
              <BookOpen className="h-5 w-5 text-primary" />
            </CardHeader>
            <CardContent><div className="text-3xl font-bold">{stats.batches}</div></CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{t('dashboard.totalStudents')}</CardTitle>
              <Users className="h-5 w-5 text-primary" />
            </CardHeader>
            <CardContent><div className="text-3xl font-bold">{stats.students}</div></CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{t('dashboard.testsThisMonth')}</CardTitle>
              <FileText className="h-5 w-5 text-primary" />
            </CardHeader>
            <CardContent><div className="text-3xl font-bold">{stats.testsThisMonth}</div></CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Clock className="h-5 w-5" />{t('dashboard.todaySchedule')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {todaySlots.length === 0 ? (
                <p className="text-muted-foreground text-sm text-center py-4">{t('common.noData')}</p>
              ) : (
                <div className="space-y-3">
                  {todaySlots.map((slot: any) => (
                    <div key={slot.id} className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                      <div className="text-sm font-mono font-medium text-primary">
                        {slot.start_time?.slice(0, 5)} - {slot.end_time?.slice(0, 5)}
                      </div>
                      <div className="flex-1">
                        <p className="font-medium text-sm">{slot.subject}</p>
                        <p className="text-xs text-muted-foreground">{(slot.batches as any)?.name}</p>
                      </div>
                      {(slot.rooms as any)?.name && (
                        <Badge variant="outline" className="text-xs">📍 {(slot.rooms as any)?.name}</Badge>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">{t('dashboard.testPerformance')}</CardTitle>
            </CardHeader>
            <CardContent>
              {testPerformance.length === 0 ? (
                <p className="text-muted-foreground text-sm text-center py-4">{t('common.noData')}</p>
              ) : (
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={testPerformance}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="avg" fill="hsl(var(--primary))" name={t('tests.batchAverage')} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </div>

        <InterventionAlerts batchIds={batchIds} />
        <SyllabusTracker batchIds={batchIds} userId={user!.id} />
      </div>
    </DashboardLayout>
  );
}