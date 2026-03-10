import { useEffect, useState } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';

export default function ParentAttendance() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [attendance, setAttendance] = useState<any[]>([]);

  useEffect(() => {
    if (!user) return;
    const fetch = async () => {
      const { data: kids } = await supabase.from('students').select('id').eq('parent_user_id', user.id);
      if (kids && kids.length > 0) {
        const { data } = await supabase.from('attendance').select('*, students(name), batches(name)')
          .in('student_id', kids.map(k => k.id)).order('date', { ascending: false }).limit(50);
        setAttendance(data || []);
      }
    };
    fetch();
  }, [user]);

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">{t('attendance.title')}</h1>
        <Card>
          <CardContent className="p-0 overflow-x-auto">
            <Table>
              <TableHeader><TableRow>
                <TableHead>{t('students.studentName')}</TableHead>
                <TableHead>{t('students.batch')}</TableHead>
                <TableHead>{t('common.date')}</TableHead>
                <TableHead>{t('common.status')}</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {attendance.length === 0 ? (
                  <TableRow><TableCell colSpan={4} className="text-center py-8 text-muted-foreground">{t('common.noData')}</TableCell></TableRow>
                ) : attendance.map(a => (
                  <TableRow key={a.id}>
                    <TableCell>{a.students?.name || '-'}</TableCell>
                    <TableCell>{a.batches?.name || '-'}</TableCell>
                    <TableCell>{a.date}</TableCell>
                    <TableCell>
                      <Badge variant={a.status === 'present' ? 'default' : a.status === 'absent' ? 'destructive' : 'secondary'}>
                        {t(`attendance.${a.status}`)}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
