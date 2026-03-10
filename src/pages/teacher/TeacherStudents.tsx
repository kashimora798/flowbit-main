import { useEffect, useState } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export default function TeacherStudents() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [students, setStudents] = useState<any[]>([]);

  useEffect(() => {
    if (!user) return;
    const fetch = async () => {
      const { data: bt } = await supabase.from('batch_teachers').select('batch_id').eq('teacher_id', user.id);
      const batchIds = bt?.map(b => b.batch_id) || [];
      if (batchIds.length > 0) {
        const { data: bs } = await supabase.from('batch_students').select('students(id, name, father_name, phone, email)').in('batch_id', batchIds);
        const unique = new Map();
        bs?.forEach(b => { if (b.students) unique.set((b.students as any).id, b.students); });
        setStudents(Array.from(unique.values()));
      }
    };
    fetch();
  }, [user]);

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">{t('nav.students')}</h1>
        <Card>
          <CardContent className="p-0 overflow-x-auto">
            <Table>
              <TableHeader><TableRow>
                <TableHead>{t('students.studentName')}</TableHead>
                <TableHead>{t('students.fatherName')}</TableHead>
                <TableHead>{t('common.phone')}</TableHead>
                <TableHead>{t('common.email')}</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {students.length === 0 ? (
                  <TableRow><TableCell colSpan={4} className="text-center py-8 text-muted-foreground">{t('common.noData')}</TableCell></TableRow>
                ) : students.map(s => (
                  <TableRow key={s.id}>
                    <TableCell className="font-medium">{s.name}</TableCell>
                    <TableCell>{s.father_name || '-'}</TableCell>
                    <TableCell>{s.phone || '-'}</TableCell>
                    <TableCell>{s.email || '-'}</TableCell>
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
