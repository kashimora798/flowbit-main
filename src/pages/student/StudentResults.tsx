import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { FileText, Trophy } from 'lucide-react';

export default function StudentResults() {
  const { t, language } = useLanguage();
  const { user } = useAuth();
  const [scores, setScores] = useState<any[]>([]);
  const [ranks, setRanks] = useState<Record<string, number>>({});

  useEffect(() => {
    if (user) fetchData();
  }, [user]);

  const fetchData = async () => {
    const { data: student } = await supabase.from('students').select('id').eq('student_user_id', user!.id).maybeSingle();
    if (!student) return;
    const { data } = await supabase.from('test_scores').select('*, tests(name, total_marks, date, subject, batch_id)').eq('student_id', student.id).order('created_at', { ascending: false });
    setScores(data || []);

    // Compute rank for each test
    const rankMap: Record<string, number> = {};
    for (const score of data || []) {
      if (score.marks_obtained !== null && score.tests?.batch_id) {
        const { data: allScores } = await supabase.from('test_scores').select('student_id, marks_obtained').eq('test_id', score.test_id).not('marks_obtained', 'is', null).order('marks_obtained', { ascending: false });
        if (allScores) {
          const rank = allScores.findIndex(s => s.student_id === student.id) + 1;
          rankMap[score.test_id] = rank;
        }
      }
    }
    setRanks(rankMap);
  };

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <FileText className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold">{t('tests.results')}</h1>
        </div>

        <Card>
          <CardContent className="p-0 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('tests.testName')}</TableHead>
                  <TableHead>{t('teachers.subject')}</TableHead>
                  <TableHead>{t('common.date')}</TableHead>
                  <TableHead>{t('tests.marksObtained')}</TableHead>
                  <TableHead>{t('tests.totalMarks')}</TableHead>
                  <TableHead>%</TableHead>
                  <TableHead>{language === 'hi' ? 'रैंक' : 'Rank'}</TableHead>
                  <TableHead>{t('tests.remarks')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {scores.map(s => {
                  const pct = s.tests?.total_marks > 0 ? Math.round((s.marks_obtained / s.tests.total_marks) * 100) : 0;
                  const rank = ranks[s.test_id];
                  return (
                    <TableRow key={s.id}>
                      <TableCell className="font-medium">{s.tests?.name}</TableCell>
                      <TableCell>{s.tests?.subject || '-'}</TableCell>
                      <TableCell>{s.tests?.date || '-'}</TableCell>
                      <TableCell>{s.marks_obtained}</TableCell>
                      <TableCell>{s.tests?.total_marks}</TableCell>
                      <TableCell><Badge variant={pct >= 60 ? 'default' : 'destructive'}>{pct}%</Badge></TableCell>
                      <TableCell>
                        {rank ? (
                          <div className="flex items-center gap-1">
                            {rank <= 3 && <Trophy className="h-3 w-3 text-amber-500" />}
                            <span className="font-medium">#{rank}</span>
                          </div>
                        ) : '-'}
                      </TableCell>
                      <TableCell>{s.remarks || '-'}</TableCell>
                    </TableRow>
                  );
                })}
                {scores.length === 0 && <TableRow><TableCell colSpan={8} className="text-center py-8 text-muted-foreground">{t('common.noData')}</TableCell></TableRow>}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}