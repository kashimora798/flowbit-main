import { useEffect, useState } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

export default function ParentPerformance() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [scores, setScores] = useState<any[]>([]);
  const [trendData, setTrendData] = useState<any[]>([]);

  useEffect(() => {
    if (!user) return;
    const fetch = async () => {
      const { data: kids } = await supabase.from('students').select('id, name').eq('parent_user_id', user.id);
      if (kids && kids.length > 0) {
        const { data } = await supabase.from('test_scores').select('*, tests(name, total_marks, subject, date), students(name)')
          .in('student_id', kids.map(k => k.id)).order('created_at', { ascending: false });
        setScores(data || []);

        // Build trend data
        if (data && data.length > 0) {
          const trend = data.slice().reverse().map(s => ({
            name: s.tests?.name?.slice(0, 10) || '',
            percent: s.tests?.total_marks ? Math.round((s.marks_obtained / s.tests.total_marks) * 100) : 0,
          }));
          setTrendData(trend.slice(-8));
        }
      }
    };
    fetch();
  }, [user]);

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">{t('performance.title')}</h1>

        {/* Trend Chart */}
        {trendData.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">{t('performance.trend')}</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={250}>
                <LineChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 100]} />
                  <Tooltip formatter={(v: number) => `${v}%`} />
                  <Line type="monotone" dataKey="percent" stroke="hsl(var(--primary))" strokeWidth={2} dot={{ r: 4 }} name="%" />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        )}

        {/* Scores Table */}
        <Card>
          <CardContent className="p-0 overflow-x-auto">
            <Table>
              <TableHeader><TableRow>
                <TableHead>{t('students.studentName')}</TableHead>
                <TableHead>{t('tests.testName')}</TableHead>
                <TableHead>{t('teachers.subject')}</TableHead>
                <TableHead>{t('tests.marksObtained')}</TableHead>
                <TableHead>{t('tests.totalMarks')}</TableHead>
                <TableHead>%</TableHead>
                <TableHead>{t('common.date')}</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {scores.length === 0 ? (
                  <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">{t('common.noData')}</TableCell></TableRow>
                ) : scores.map(s => {
                  const pct = s.tests?.total_marks ? Math.round((s.marks_obtained / s.tests.total_marks) * 100) : 0;
                  return (
                    <TableRow key={s.id}>
                      <TableCell>{s.students?.name || '-'}</TableCell>
                      <TableCell>{s.tests?.name || '-'}</TableCell>
                      <TableCell>{s.tests?.subject || '-'}</TableCell>
                      <TableCell className="font-medium">{s.marks_obtained}</TableCell>
                      <TableCell>{s.tests?.total_marks}</TableCell>
                      <TableCell>
                        <Badge variant={pct >= 75 ? 'default' : pct >= 50 ? 'secondary' : 'destructive'}>
                          {pct}%
                        </Badge>
                      </TableCell>
                      <TableCell>{s.tests?.date || '-'}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
