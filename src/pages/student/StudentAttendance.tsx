import { DashboardLayout } from '@/components/DashboardLayout';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { CalendarCheck } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';

async function fetchStudentAttendance(userId: string) {
  const { data: student } = await supabase.from('students').select('id').eq('student_user_id', userId).maybeSingle();
  if (!student) return null;
  const { data } = await supabase.from('attendance').select('*, batches(name)').eq('student_id', student.id).order('date', { ascending: false });
  const records = data || [];
  const present = records.filter(r => r.status === 'present').length;
  const absent = records.filter(r => r.status === 'absent').length;
  const late = records.filter(r => r.status === 'late').length;
  return { records, summary: { present, absent, late, total: records.length } };
}

export default function StudentAttendance() {
  const { t } = useLanguage();
  const { user } = useAuth();

  const { data, isLoading } = useQuery({
    queryKey: ['student-attendance', user?.id],
    queryFn: () => fetchStudentAttendance(user!.id),
    enabled: !!user,
    staleTime: 3 * 60 * 1000,
  });

  if (isLoading || !data) {
    return (
      <DashboardLayout>
          <div className="space-y-4">
          <Skeleton className="h-8 w-48" />
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
          </div>
          <Skeleton className="h-64 rounded-xl" />
        </div>
      </DashboardLayout>
    );
  }

  const { records, summary } = data;
  const pct = summary.total > 0 ? Math.round((summary.present / summary.total) * 100) : 0;

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <CalendarCheck className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold">{t('nav.attendance')}</h1>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card><CardContent className="pt-6 text-center"><p className="text-3xl font-bold">{pct}%</p><p className="text-sm text-muted-foreground">{t('attendance.percentage')}</p></CardContent></Card>
          <Card><CardContent className="pt-6 text-center"><p className="text-3xl font-bold text-green-600">{summary.present}</p><p className="text-sm text-muted-foreground">{t('attendance.present')}</p></CardContent></Card>
          <Card><CardContent className="pt-6 text-center"><p className="text-3xl font-bold text-destructive">{summary.absent}</p><p className="text-sm text-muted-foreground">{t('attendance.absent')}</p></CardContent></Card>
          <Card><CardContent className="pt-6 text-center"><p className="text-3xl font-bold text-amber-500">{summary.late}</p><p className="text-sm text-muted-foreground">{t('attendance.late')}</p></CardContent></Card>
        </div>

        <Card>
          <CardContent className="p-0 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('common.date')}</TableHead>
                  <TableHead>{t('students.batch')}</TableHead>
                  <TableHead>{t('common.status')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {records.map((r: any) => (
                  <TableRow key={r.id}>
                    <TableCell>{r.date}</TableCell>
                    <TableCell>{r.batches?.name || '-'}</TableCell>
                    <TableCell>
                      <Badge variant={r.status === 'present' ? 'default' : r.status === 'absent' ? 'destructive' : 'secondary'}>
                        {t(`attendance.${r.status}`)}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
                {records.length === 0 && <TableRow><TableCell colSpan={3} className="text-center py-8 text-muted-foreground">{t('common.noData')}</TableCell></TableRow>}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}