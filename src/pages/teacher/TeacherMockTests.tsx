import { useState, useEffect, useCallback, useRef } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SubjectSelect } from '@/components/SubjectSelect';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Checkbox } from '@/components/ui/checkbox';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { toast } from 'sonner';
import { Plus, Trash2, Eye, BarChart3, Loader2, Library, Send, Search } from 'lucide-react';

interface MockTest {
  id: string; title: string; description: string | null; batch_id: string; subject: string | null;
  duration_minutes: number; is_published: boolean; status: string; total_marks: number;
  test_date: string | null; created_at: string;
  batch_name?: string; question_count?: number; attempt_count?: number;
}

interface Question {
  id?: string; question_text: string; question_type: string;
  options: { label: string; text: string }[] | null;
  correct_answer: string; marks: number; display_order: number;
}

const PAGE_SIZE = 20;

export default function TeacherMockTests() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [tests, setTests] = useState<MockTest[]>([]);
  const [batches, setBatches] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [questionsOpen, setQuestionsOpen] = useState(false);
  const [resultsOpen, setResultsOpen] = useState(false);
  const [importBankOpen, setImportBankOpen] = useState(false);
  const [selectedTest, setSelectedTest] = useState<MockTest | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [results, setResults] = useState<any[]>([]);

  // Bank import
  const [bankQuestions, setBankQuestions] = useState<any[]>([]);
  const [bankTotalCount, setBankTotalCount] = useState(0);
  const [bankPage, setBankPage] = useState(0);
  const [selectedBankIds, setSelectedBankIds] = useState<Set<string>>(new Set());
  const [bankLoading, setBankLoading] = useState(false);
  const [bankLoadingMore, setBankLoadingMore] = useState(false);
  const [bankSearch, setBankSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const searchRef = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    clearTimeout(searchRef.current);
    searchRef.current = setTimeout(() => setDebouncedSearch(bankSearch), 400);
    return () => clearTimeout(searchRef.current);
  }, [bankSearch]);

  const [form, setForm] = useState({
    title: '', description: '', batch_id: '', subject: '', duration_minutes: '60',
    instructions: '', test_date: '', negative_marks: '0',
  });

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    setLoading(true);
    const { data: bt } = await supabase.from('batch_teachers').select('batch_id, batches(id, name)').eq('teacher_id', user?.id || '');
    const batchList = (bt || []).map((b: any) => ({ id: b.batches.id, name: b.batches.name }));
    setBatches(batchList);
    const batchIds = batchList.map(b => b.id);
    if (batchIds.length > 0) {
      const { data } = await supabase.from('mock_tests').select('*').in('batch_id', batchIds).order('created_at', { ascending: false });
      const enriched = await Promise.all((data || []).map(async (mt: any) => {
        const batch = batchList.find(b => b.id === mt.batch_id);
        const { count: qc } = await supabase.from('mock_test_questions').select('*', { count: 'exact', head: true }).eq('mock_test_id', mt.id);
        const { count: ac } = await supabase.from('mock_test_attempts').select('*', { count: 'exact', head: true }).eq('mock_test_id', mt.id).eq('is_submitted', true);
        return { ...mt, batch_name: batch?.name, question_count: qc || 0, attempt_count: ac || 0 };
      }));
      setTests(enriched);
    }
    setLoading(false);
  };

  const handleCreate = async () => {
    if (!form.title.trim() || !form.batch_id) { toast.error('Title and batch required'); return; }
    const { error } = await supabase.from('mock_tests').insert({
      title: form.title, description: form.description || null, batch_id: form.batch_id,
      created_by: user?.id || '', subject: form.subject || null,
      duration_minutes: parseInt(form.duration_minutes) || 60,
      instructions: form.instructions || null, test_date: form.test_date || null,
      negative_marks: parseFloat(form.negative_marks) || 0,
    } as any);
    if (error) { toast.error(error.message); return; }
    toast.success('Mock test created');
    setCreateOpen(false);
    setForm({ title: '', description: '', batch_id: '', subject: '', duration_minutes: '60', instructions: '', test_date: '', negative_marks: '0' });
    fetchData();
  };

  const openQuestions = async (mt: MockTest) => {
    setSelectedTest(mt);
    const { data } = await supabase.from('mock_test_questions').select('*').eq('mock_test_id', mt.id).order('display_order');
    setQuestions((data || []).map((q: any) => ({
      id: q.id, question_text: q.question_text, question_type: q.question_type,
      options: q.options, correct_answer: q.correct_answer, marks: q.marks, display_order: q.display_order,
    })));
    setQuestionsOpen(true);
  };

  const addQuestion = () => {
    setQuestions([...questions, {
      question_text: '', question_type: 'mcq',
      options: [{ label: 'A', text: '' }, { label: 'B', text: '' }, { label: 'C', text: '' }, { label: 'D', text: '' }],
      correct_answer: '', marks: 1, display_order: questions.length,
    }]);
  };

  const updateQuestion = (idx: number, field: string, value: any) => {
    const updated = [...questions];
    (updated[idx] as any)[field] = value;
    if (field === 'question_type') {
      if (value === 'mcq') updated[idx].options = [{ label: 'A', text: '' }, { label: 'B', text: '' }, { label: 'C', text: '' }, { label: 'D', text: '' }];
      else if (value === 'true_false') updated[idx].options = [{ label: 'A', text: 'True' }, { label: 'B', text: 'False' }];
      else updated[idx].options = null;
      updated[idx].correct_answer = '';
    }
    setQuestions(updated);
  };

  const updateOption = (qi: number, oi: number, text: string) => {
    const updated = [...questions];
    if (updated[qi].options) updated[qi].options![oi].text = text;
    setQuestions(updated);
  };

  const saveQuestions = async () => {
    if (!selectedTest) return;
    await supabase.from('mock_test_questions').delete().eq('mock_test_id', selectedTest.id);
    const totalMarks = questions.reduce((s, q) => s + q.marks, 0);
    const rows = questions.map((q, i) => ({
      mock_test_id: selectedTest.id, question_text: q.question_text, question_type: q.question_type,
      options: q.options, correct_answer: q.correct_answer, marks: q.marks, display_order: i,
    }));
    if (rows.length > 0) {
      const { error } = await supabase.from('mock_test_questions').insert(rows);
      if (error) { toast.error(error.message); return; }
    }
    await supabase.from('mock_tests').update({ total_marks: totalMarks }).eq('id', selectedTest.id);
    toast.success('Questions saved');
    setQuestionsOpen(false);
    fetchData();
  };

  const togglePublish = async (mt: MockTest) => {
    await supabase.from('mock_tests').update({ is_published: !mt.is_published }).eq('id', mt.id);
    toast.success(mt.is_published ? 'Unpublished' : 'Published');
    fetchData();
  };

  const deleteTest = async (id: string) => {
    if (!confirm('Delete this mock test?')) return;
    await supabase.from('mock_tests').delete().eq('id', id);
    fetchData();
  };

  const openResults = async (mt: MockTest) => {
    setSelectedTest(mt);
    const { data } = await supabase.from('mock_test_attempts').select('*, students(name, student_code)')
      .eq('mock_test_id', mt.id).eq('is_submitted', true).order('total_score', { ascending: false });
    setResults(data || []);
    setResultsOpen(true);
  };

  // Bank import
  const fetchBank = useCallback(async (reset = true) => {
    if (reset) { setBankQuestions([]); setBankPage(0); setBankLoading(true); }
    else setBankLoadingMore(true);
    const page = reset ? 0 : bankPage;
    let query = supabase.from('question_bank').select('*', { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1)
      .or(`created_by.eq.${user?.id},is_shared.eq.true,source.in.(jee,neet)`);
    if (debouncedSearch) query = query.or(`question_text.ilike.%${debouncedSearch}%,topic.ilike.%${debouncedSearch}%`);
    const { data, count } = await query;
    if (reset) setBankQuestions(data || []);
    else setBankQuestions(prev => [...prev, ...(data || [])]);
    setBankTotalCount(count || 0);
    setBankLoading(false); setBankLoadingMore(false);
  }, [debouncedSearch, bankPage, user?.id]);

  const openImport = () => {
    setImportBankOpen(true); setSelectedBankIds(new Set()); setBankSearch(''); setBankPage(0);
    setTimeout(() => fetchBank(true), 100);
  };

  useEffect(() => { if (importBankOpen) fetchBank(true); }, [debouncedSearch]);

  const importSelected = () => {
    const selected = bankQuestions.filter(q => selectedBankIds.has(q.id));
    const imported: Question[] = selected.map((q, i) => ({
      question_text: q.question_text, question_type: q.question_type, options: q.options,
      correct_answer: q.correct_answer, marks: q.marks || 1, display_order: questions.length + i,
    }));
    setQuestions([...questions, ...imported]);
    setImportBankOpen(false);
    toast.success(`${imported.length} questions imported`);
  };

  if (loading) return <DashboardLayout><div className="p-6"><Loader2 className="h-8 w-8 animate-spin mx-auto" /></div></DashboardLayout>;

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">Mock Tests</h1>
          <Button onClick={() => setCreateOpen(true)}><Plus className="h-4 w-4 mr-1" />Create Mock Test</Button>
        </div>

        {tests.length === 0 ? (
          <Card><CardContent className="py-12 text-center text-muted-foreground">No mock tests yet. Create one to get started.</CardContent></Card>
        ) : (
          <div className="grid gap-4">
            {tests.map(mt => (
              <Card key={mt.id}>
                <CardContent className="p-4">
                  <div className="flex flex-col sm:flex-row justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-lg">{mt.title}</h3>
                        <Badge variant={mt.is_published ? 'default' : 'secondary'}>{mt.is_published ? 'Published' : 'Draft'}</Badge>
                        <Badge variant="outline">{mt.status}</Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">{mt.batch_name} {mt.subject ? `• ${mt.subject}` : ''}</p>
                      <p className="text-xs text-muted-foreground">{mt.question_count} questions • {mt.total_marks} marks • {mt.duration_minutes} min • {mt.attempt_count} attempts</p>
                      {mt.test_date && <p className="text-xs text-muted-foreground">Date: {mt.test_date}</p>}
                    </div>
                    <div className="flex gap-1 flex-wrap">
                      <Button variant="outline" size="sm" onClick={() => openQuestions(mt)}><Eye className="h-3 w-3 mr-1" />Questions</Button>
                      <Button variant="outline" size="sm" onClick={() => openResults(mt)}><BarChart3 className="h-3 w-3 mr-1" />Results</Button>
                      <Button variant="outline" size="sm" onClick={() => togglePublish(mt)}><Send className="h-3 w-3 mr-1" />{mt.is_published ? 'Unpublish' : 'Publish'}</Button>
                      <Button variant="ghost" size="sm" onClick={() => deleteTest(mt.id)}><Trash2 className="h-3 w-3 text-destructive" /></Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Create Dialog */}
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogContent>
            <DialogHeader><DialogTitle>Create Mock Test</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2"><Label>Title *</Label><Input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} /></div>
              <div className="space-y-2"><Label>Batch *</Label>
                <Select value={form.batch_id} onValueChange={v => setForm({ ...form, batch_id: v })}>
                  <SelectTrigger><SelectValue placeholder="Select batch" /></SelectTrigger>
                  <SelectContent>{batches.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2"><Label>Subject</Label><SubjectSelect value={form.subject} onValueChange={v => setForm({ ...form, subject: v })} /></div>
                <div className="space-y-2"><Label>Duration (min)</Label><Input type="number" value={form.duration_minutes} onChange={e => setForm({ ...form, duration_minutes: e.target.value })} /></div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2"><Label>Test Date</Label><Input type="date" value={form.test_date} onChange={e => setForm({ ...form, test_date: e.target.value })} /></div>
                <div className="space-y-2"><Label>Negative Marks (per wrong answer)</Label><Input type="number" step="0.25" min="0" value={form.negative_marks} onChange={e => setForm({ ...form, negative_marks: e.target.value })} /></div>
              </div>
              <div className="space-y-2"><Label>Instructions</Label><Textarea value={form.instructions} onChange={e => setForm({ ...form, instructions: e.target.value })} rows={3} /></div>
              <div className="space-y-2"><Label>Description</Label><Textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} rows={2} /></div>
              <Button onClick={handleCreate} className="w-full">Create</Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Questions Builder */}
        <Dialog open={questionsOpen} onOpenChange={setQuestionsOpen}>
          <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
            <DialogHeader><DialogTitle>{selectedTest?.title} — Questions</DialogTitle></DialogHeader>
            <div className="flex gap-2 mb-4">
              <Button onClick={addQuestion} size="sm"><Plus className="h-3 w-3 mr-1" />Add Question</Button>
              <Button onClick={openImport} size="sm" variant="outline"><Library className="h-3 w-3 mr-1" />Import from Bank</Button>
            </div>
            <div className="space-y-4">
              {questions.map((q, qi) => (
                <Card key={qi}>
                  <CardContent className="p-4 space-y-3">
                    <div className="flex justify-between items-start">
                      <span className="text-sm font-medium">Q{qi + 1}</span>
                      <Button variant="ghost" size="icon" onClick={() => setQuestions(questions.filter((_, i) => i !== qi))}><Trash2 className="h-3 w-3 text-destructive" /></Button>
                    </div>
                    <Textarea value={q.question_text} onChange={e => updateQuestion(qi, 'question_text', e.target.value)} placeholder="Question text" rows={2} />
                    <div className="grid grid-cols-3 gap-2">
                      <Select value={q.question_type} onValueChange={v => updateQuestion(qi, 'question_type', v)}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="mcq">MCQ</SelectItem>
                          <SelectItem value="true_false">True/False</SelectItem>
                          <SelectItem value="short_answer">Short Answer</SelectItem>
                        </SelectContent>
                      </Select>
                      <Input type="number" value={q.marks} onChange={e => updateQuestion(qi, 'marks', parseInt(e.target.value) || 1)} placeholder="Marks" />
                      <Input value={q.correct_answer} onChange={e => updateQuestion(qi, 'correct_answer', e.target.value)} placeholder="Answer (A/B/C/D)" />
                    </div>
                    {q.options && (
                      <div className="grid grid-cols-2 gap-2">
                        {q.options.map((o, oi) => (
                          <Input key={oi} value={o.text} onChange={e => updateOption(qi, oi, e.target.value)} placeholder={`Option ${o.label}`} />
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
            <Button onClick={saveQuestions} className="w-full mt-4">Save Questions ({questions.length})</Button>
          </DialogContent>
        </Dialog>

        {/* Results */}
        <Dialog open={resultsOpen} onOpenChange={setResultsOpen}>
          <DialogContent className="max-w-2xl">
            <DialogHeader><DialogTitle>{selectedTest?.title} — Results & Rankings</DialogTitle></DialogHeader>
            {results.length === 0 ? (
              <p className="text-center py-8 text-muted-foreground">No submissions yet</p>
            ) : (
              <Table>
                <TableHeader><TableRow>
                  <TableHead>#</TableHead><TableHead>Student</TableHead><TableHead>Score</TableHead><TableHead>Submitted</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {results.map((r, i) => (
                    <TableRow key={r.id}>
                      <TableCell>{i + 1}</TableCell>
                      <TableCell>{(r.students as any)?.name}</TableCell>
                      <TableCell><Badge>{r.total_score}/{selectedTest?.total_marks}</Badge></TableCell>
                      <TableCell className="text-xs">{r.submitted_at ? new Date(r.submitted_at).toLocaleString() : '-'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </DialogContent>
        </Dialog>

        {/* Import from Bank */}
        <Dialog open={importBankOpen} onOpenChange={setImportBankOpen}>
          <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
            <DialogHeader><DialogTitle>Import from Question Bank</DialogTitle></DialogHeader>
            <div className="flex gap-2 mb-4">
              <div className="relative flex-1">
                <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input className="pl-8" placeholder="Search questions..." value={bankSearch} onChange={e => setBankSearch(e.target.value)} />
              </div>
              <Button onClick={importSelected} disabled={selectedBankIds.size === 0}>Import ({selectedBankIds.size})</Button>
            </div>
            {bankLoading ? <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin" /></div> : (
              <>
                <div className="space-y-2">
                  {bankQuestions.map(q => (
                    <div key={q.id} className="flex items-start gap-2 p-2 border rounded-md">
                      <Checkbox checked={selectedBankIds.has(q.id)} onCheckedChange={() => {
                        setSelectedBankIds(prev => { const n = new Set(prev); if (n.has(q.id)) n.delete(q.id); else n.add(q.id); return n; });
                      }} className="mt-1" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm line-clamp-2">{q.question_text}</p>
                        <div className="flex gap-1 mt-1">
                          <Badge variant="outline" className="text-xs">{q.question_type}</Badge>
                          <Badge variant="outline" className="text-xs">{q.difficulty}</Badge>
                          {q.topic && <Badge variant="secondary" className="text-xs">{q.topic}</Badge>}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                {bankQuestions.length < bankTotalCount && (
                  <Button variant="outline" className="w-full mt-2" onClick={() => { setBankPage(p => p + 1); setTimeout(() => fetchBank(false), 50); }} disabled={bankLoadingMore}>
                    {bankLoadingMore ? <Loader2 className="h-4 w-4 animate-spin" /> : `Load More (${bankQuestions.length}/${bankTotalCount})`}
                  </Button>
                )}
              </>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
