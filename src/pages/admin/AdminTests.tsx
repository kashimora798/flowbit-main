import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SubjectSelect } from '@/components/SubjectSelect';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { Plus, FileText, ArrowLeft, Trophy } from 'lucide-react';

export default function AdminTests() {
  const { t, language } = useLanguage();
  const { toast } = useToast();
  const { user } = useAuth();
  const [tests, setTests] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState({ name: '', subject: '', batch_id: '', date: '', total_marks: '100', duration_minutes: '' });

  // Marks entry state
  const [selectedTest, setSelectedTest] = useState<any>(null);
  const [students, setStudents] = useState<any[]>([]);
  const [scores, setScores] = useState<Record<string, { marks: string; remarks: string }>>({});
  const [savingMarks, setSavingMarks] = useState(false);

  const fetchTests = async () => {
    const [t2, b] = await Promise.all([
      supabase.from('tests').select('*, batches(name)').order('created_at', { ascending: false }),
      supabase.from('batches').select('id, name').eq('is_active', true),
    ]);
    setTests(t2.data || []);
    setBatches(b.data || []);
  };

  useEffect(() => { fetchTests(); }, []);

  const handleSave = async () => {
    try {
      const { error } = await supabase.from('tests').insert({
        name: form.name, subject: form.subject || null, batch_id: form.batch_id,
        date: form.date || null, total_marks: parseInt(form.total_marks) || 100, created_by: user?.id,
      });
      if (error) throw error;
      toast({ title: t('common.success') });
      setDialogOpen(false);
      setForm({ name: '', subject: '', batch_id: '', date: '', total_marks: '100', duration_minutes: '' });
      fetchTests();
    } catch (err: any) {
      toast({ title: t('common.error'), description: err.message, variant: 'destructive' });
    }
  };

  const openMarksEntry = async (test: any) => {
    setSelectedTest(test);
    const { data: bs } = await supabase.from('batch_students').select('student_id, students(id, name)').eq('batch_id', test.batch_id);
    const studentList = bs?.map(b => b.students).filter(Boolean) || [];
    setStudents(studentList);

    const { data: existingScores } = await supabase.from('test_scores').select('student_id, marks_obtained, remarks').eq('test_id', test.id);
    const map: Record<string, { marks: string; remarks: string }> = {};
    studentList.forEach((s: any) => {
      const existing = existingScores?.find(sc => sc.student_id === s.id);
      map[s.id] = { marks: existing?.marks_obtained?.toString() || '', remarks: existing?.remarks || '' };
    });
    setScores(map);
  };

  const saveMarks = async () => {
    setSavingMarks(true);
    try {
      const records = students.map((s: any) => ({
        test_id: selectedTest.id,
        student_id: s.id,
        marks_obtained: scores[s.id]?.marks ? parseFloat(scores[s.id].marks) : null,
        remarks: scores[s.id]?.remarks || null,
      }));
      await supabase.from('test_scores').delete().eq('test_id', selectedTest.id);
      const { error } = await supabase.from('test_scores').insert(records);
      if (error) throw error;
      toast({ title: t('common.success') });
    } catch (err: any) {
      toast({ title: t('common.error'), description: err.message, variant: 'destructive' });
    } finally { setSavingMarks(false); }
  };

  // Compute ranks for marks entry view
  const getRankedStudents = () => {
    const withMarks = students.map((s: any) => ({
      ...s,
      marks: scores[s.id]?.marks ? parseFloat(scores[s.id].marks) : null,
      remarks: scores[s.id]?.remarks || '',
    }));
    const sorted = [...withMarks].filter(s => s.marks !== null).sort((a, b) => (b.marks || 0) - (a.marks || 0));
    const rankMap: Record<string, number> = {};
    sorted.forEach((s, i) => { rankMap[s.id] = i + 1; });
    return { students: withMarks, rankMap };
  };

  if (selectedTest) {
    const { students: rankedStudents, rankMap } = getRankedStudents();
    return (
      <DashboardLayout>
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => setSelectedTest(null)}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div>
              <h1 className="text-2xl font-bold">{selectedTest.name}</h1>
              <p className="text-sm text-muted-foreground">{selectedTest.batches?.name} • {t('tests.totalMarks')}: {selectedTest.total_marks}</p>
            </div>
          </div>
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader><TableRow>
                  <TableHead>{language === 'hi' ? 'रैंक' : 'Rank'}</TableHead>
                  <TableHead>{t('students.studentName')}</TableHead>
                  <TableHead className="w-32">{t('tests.marksObtained')}</TableHead>
                  <TableHead>%</TableHead>
                  <TableHead>{t('tests.remarks')}</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {students.length === 0 ? (
                    <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">{t('common.noData')}</TableCell></TableRow>
                  ) : students.map((s: any) => {
                    const pct = scores[s.id]?.marks && selectedTest.total_marks > 0 ? Math.round((parseFloat(scores[s.id].marks) / selectedTest.total_marks) * 100) : null;
                    return (
                      <TableRow key={s.id}>
                        <TableCell>
                          {rankMap[s.id] ? (
                            <div className="flex items-center gap-1">
                              {rankMap[s.id] <= 3 && <Trophy className="h-3 w-3 text-amber-500" />}
                              <span className="font-medium">#{rankMap[s.id]}</span>
                            </div>
                          ) : '-'}
                        </TableCell>
                        <TableCell className="font-medium">{s.name}</TableCell>
                        <TableCell>
                          <Input type="number" value={scores[s.id]?.marks || ''} onChange={e => setScores(prev => ({ ...prev, [s.id]: { ...prev[s.id], marks: e.target.value } }))} placeholder={`/ ${selectedTest.total_marks}`} className="w-24" />
                        </TableCell>
                        <TableCell>{pct !== null ? <Badge variant={pct >= 60 ? 'default' : 'destructive'}>{pct}%</Badge> : '-'}</TableCell>
                        <TableCell>
                          <Input value={scores[s.id]?.remarks || ''} onChange={e => setScores(prev => ({ ...prev, [s.id]: { ...prev[s.id], remarks: e.target.value } }))} placeholder={t('tests.remarks')} />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
          {students.length > 0 && (
            <Button onClick={saveMarks} disabled={savingMarks}>
              {savingMarks ? t('common.loading') : t('common.save')}
            </Button>
          )}
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">{t('tests.title')}</h1>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild><Button><Plus className="h-4 w-4 mr-1" />{t('tests.addTest')}</Button></DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>{t('tests.addTest')}</DialogTitle></DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2"><Label>{t('tests.testName')} *</Label><Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></div>
                <div className="space-y-2"><Label>{t('teachers.subject')}</Label><SubjectSelect value={form.subject} onValueChange={v => setForm({ ...form, subject: v })} /></div>
                <div className="space-y-2">
                  <Label>{t('students.batch')} *</Label>
                  <Select value={form.batch_id} onValueChange={v => setForm({ ...form, batch_id: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{batches.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-2"><Label>{t('common.date')}</Label><Input type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} /></div>
                  <div className="space-y-2"><Label>{t('tests.totalMarks')}</Label><Input type="number" value={form.total_marks} onChange={e => setForm({ ...form, total_marks: e.target.value })} /></div>
                  <div className="space-y-2"><Label>{language === 'hi' ? 'अवधि (मिनट)' : 'Duration (min)'}</Label><Input type="number" placeholder="60" value={form.duration_minutes} onChange={e => setForm({ ...form, duration_minutes: e.target.value })} /></div>
                </div>
                <Button onClick={handleSave} className="w-full">{t('common.save')}</Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader><TableRow>
                <TableHead>{t('tests.testName')}</TableHead>
                <TableHead>{t('teachers.subject')}</TableHead>
                <TableHead>{t('students.batch')}</TableHead>
                <TableHead>{t('common.date')}</TableHead>
                <TableHead>{t('tests.totalMarks')}</TableHead>
                <TableHead>{t('common.actions')}</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {tests.length === 0 ? (
                  <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">{t('common.noData')}</TableCell></TableRow>
                ) : tests.map(test => (
                  <TableRow key={test.id}>
                    <TableCell className="font-medium">{test.name}</TableCell>
                    <TableCell>{test.subject || '-'}</TableCell>
                    <TableCell>{test.batches?.name || '-'}</TableCell>
                    <TableCell>{test.date || '-'}</TableCell>
                    <TableCell>{test.total_marks}</TableCell>
                    <TableCell>
                      <Button variant="outline" size="sm" onClick={() => openMarksEntry(test)}>
                        <FileText className="h-4 w-4 mr-1" />{t('tests.enterMarks')}
                      </Button>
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