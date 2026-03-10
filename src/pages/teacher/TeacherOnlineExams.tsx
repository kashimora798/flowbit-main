import { useState, useEffect, useCallback, useRef } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Checkbox } from '@/components/ui/checkbox';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { Plus, Trash2, Eye, Send, BarChart3, Loader2, Library, Search } from 'lucide-react';
import { RichContent as RichText } from '@/components/RichContent';
import { WhatsAppBulkSender, WhatsAppRecipient } from '@/components/WhatsAppBulkSender';

interface OnlineExam {
  id: string;
  batch_id: string;
  test_id: string | null;
  duration_minutes: number;
  instructions: string | null;
  is_published: boolean;
  results_released: boolean;
  require_camera: boolean;
  require_microphone: boolean;
  created_at: string;
  batch_name?: string;
  test_name?: string;
  question_count?: number;
  attempt_count?: number;
}

interface ExamQuestion {
  id?: string;
  question_text: string;
  question_type: string;
  options: { label: string; text: string }[] | null;
  correct_answer: string;
  marks: number;
  display_order: number;
}

const PAGE_SIZE = 20;

export default function TeacherOnlineExams() {
  const { user } = useAuth();
  const [exams, setExams] = useState<OnlineExam[]>([]);
  const [batches, setBatches] = useState<{ id: string; name: string }[]>([]);
  const [tests, setTests] = useState<{ id: string; name: string; batch_id: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [questionsOpen, setQuestionsOpen] = useState(false);
  const [submissionsOpen, setSubmissionsOpen] = useState(false);
  const [importBankOpen, setImportBankOpen] = useState(false);
  const [selectedExam, setSelectedExam] = useState<OnlineExam | null>(null);
  const [questions, setQuestions] = useState<ExamQuestion[]>([]);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [releasingResults, setReleasingResults] = useState(false);
  const [whatsappOpen, setWhatsappOpen] = useState(false);
  const [whatsappRecipients, setWhatsappRecipients] = useState<WhatsAppRecipient[]>([]);
  const [whatsappBatchId, setWhatsappBatchId] = useState('');

  // Bank import state - server-side paginated
  const [bankQuestions, setBankQuestions] = useState<any[]>([]);
  const [bankTotalCount, setBankTotalCount] = useState(0);
  const [bankPage, setBankPage] = useState(0);
  const [selectedBankIds, setSelectedBankIds] = useState<Set<string>>(new Set());
  const [bankLoading, setBankLoading] = useState(false);
  const [bankLoadingMore, setBankLoadingMore] = useState(false);

  // Bank filters
  const [bankSearch, setBankSearch] = useState('');
  const [debouncedBankSearch, setDebouncedBankSearch] = useState('');
  const [bankFilterDifficulty, setBankFilterDifficulty] = useState('all');
  const [bankFilterType, setBankFilterType] = useState('all');
  const [bankFilterSource, setBankFilterSource] = useState('all');
  const [bankFilterSubject, setBankFilterSubject] = useState('all');
  const [bankFilterTopic, setBankFilterTopic] = useState('');
  const [debouncedBankTopic, setDebouncedBankTopic] = useState('');
  const [bankSubjects, setBankSubjects] = useState<{ id: string; name: string }[]>([]);
  const searchTimerRef = useRef<ReturnType<typeof setTimeout>>();
  const topicTimerRef = useRef<ReturnType<typeof setTimeout>>();

  // Dataset metadata for JEE subjects/topics
  const [datasetMeta, setDatasetMeta] = useState<{ years: string[]; subjects: string[]; topics: string[] } | null>(null);

  // Debounce search
  useEffect(() => {
    clearTimeout(searchTimerRef.current);
    searchTimerRef.current = setTimeout(() => setDebouncedBankSearch(bankSearch), 400);
    return () => clearTimeout(searchTimerRef.current);
  }, [bankSearch]);

  // Debounce topic
  useEffect(() => {
    clearTimeout(topicTimerRef.current);
    topicTimerRef.current = setTimeout(() => setDebouncedBankTopic(bankFilterTopic), 400);
    return () => clearTimeout(topicTimerRef.current);
  }, [bankFilterTopic]);

  // Create form
  const [newExam, setNewExam] = useState({
    batch_id: '', test_id: '', exam_name: '', duration_minutes: 60, instructions: '',
    require_camera: true, require_microphone: true, negative_marks: 0,
  });

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    setLoading(true);
    const { data: bt } = await supabase
      .from('batch_teachers')
      .select('batch_id, batches(id, name)')
      .eq('teacher_id', user?.id || '');

    const batchList = (bt || []).map((b: any) => ({ id: b.batches.id, name: b.batches.name }));
    setBatches(batchList);

    const batchIds = batchList.map(b => b.id);
    if (batchIds.length > 0) {
      // Fetch tests for these batches
      const { data: testData } = await supabase
        .from('tests')
        .select('id, name, batch_id')
        .in('batch_id', batchIds)
        .order('created_at', { ascending: false });
      setTests(testData || []);

      const { data: examData } = await supabase
        .from('online_exams')
        .select('*')
        .in('batch_id', batchIds)
        .order('created_at', { ascending: false });

      const enriched = await Promise.all((examData || []).map(async (exam: any) => {
        const batch = batchList.find(b => b.id === exam.batch_id);
        const test = (testData || []).find((t: any) => t.id === exam.test_id);
        const { count: qCount } = await supabase
          .from('exam_questions')
          .select('*', { count: 'exact', head: true })
          .eq('online_exam_id', exam.id);
        const { count: aCount } = await supabase
          .from('exam_attempts')
          .select('*', { count: 'exact', head: true })
          .eq('online_exam_id', exam.id)
          .eq('is_submitted', true);
        return { ...exam, batch_name: batch?.name, test_name: test?.name, question_count: qCount || 0, attempt_count: aCount || 0 };
      }));
      setExams(enriched);
    }
    setLoading(false);
  };

  const handleCreateExam = async () => {
    if (!newExam.batch_id) { toast.error('Select a batch'); return; }
    if (!newExam.exam_name.trim() && !newExam.test_id) { toast.error('Enter an exam name or select a test'); return; }

    // If exam_name provided but no test selected, create a test first
    let testId = newExam.test_id || null;
    if (newExam.exam_name.trim() && !testId) {
      const { data: newTest, error: testErr } = await supabase.from('tests').insert({
        name: newExam.exam_name.trim(),
        batch_id: newExam.batch_id,
        total_marks: 0,
        created_by: user?.id || '',
      }).select('id').single();
      if (testErr) { toast.error(testErr.message); return; }
      testId = newTest.id;
    }

    const { error } = await supabase.from('online_exams').insert({
      batch_id: newExam.batch_id,
      test_id: testId,
      created_by: user?.id || '',
      duration_minutes: newExam.duration_minutes,
      instructions: newExam.instructions || null,
      require_camera: newExam.require_camera,
      require_microphone: newExam.require_microphone,
      negative_marks: newExam.negative_marks || 0,
    } as any);
    if (error) { toast.error(error.message); return; }
    toast.success('Exam created');
    setCreateOpen(false);
    setNewExam({ batch_id: '', test_id: '', exam_name: '', duration_minutes: 60, instructions: '', require_camera: true, require_microphone: true, negative_marks: 0 });
    fetchData();
  };

  const openQuestionBuilder = async (exam: OnlineExam) => {
    setSelectedExam(exam);
    const { data } = await supabase
      .from('exam_questions')
      .select('*')
      .eq('online_exam_id', exam.id)
      .order('display_order');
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
      if (value === 'mcq') {
        updated[idx].options = [{ label: 'A', text: '' }, { label: 'B', text: '' }, { label: 'C', text: '' }, { label: 'D', text: '' }];
      } else if (value === 'true_false') {
        updated[idx].options = [{ label: 'A', text: 'True' }, { label: 'B', text: 'False' }];
      } else {
        updated[idx].options = null;
      }
      updated[idx].correct_answer = '';
    }
    setQuestions(updated);
  };

  const updateOption = (qIdx: number, oIdx: number, text: string) => {
    const updated = [...questions];
    if (updated[qIdx].options) {
      updated[qIdx].options![oIdx].text = text;
    }
    setQuestions(updated);
  };

  const removeQuestion = (idx: number) => {
    setQuestions(questions.filter((_, i) => i !== idx));
  };

  // Server-side bank fetch with filters
  const fetchBankQuestions = useCallback(async (reset = true) => {
    const page = reset ? 0 : bankPage;
    if (reset) {
      setBankQuestions([]);
      setBankPage(0);
      setBankLoading(true);
    } else {
      setBankLoadingMore(true);
    }

    try {
      let query = supabase.from('question_bank').select('*', { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);

      // For JEE/NEET source filter, include shared questions
      if (bankFilterSource === 'jee' || bankFilterSource === 'neet') {
        query = query.eq('source', bankFilterSource);
      } else if (bankFilterSource !== 'all') {
        query = query.eq('source', bankFilterSource);
      }
      // Always show own + shared + jee/neet
      query = query.or(`created_by.eq.${user?.id},is_shared.eq.true,source.in.(jee,neet)`);

      if (bankFilterDifficulty !== 'all') query = query.ilike('difficulty', bankFilterDifficulty);
      if (bankFilterType !== 'all') query = query.eq('question_type', bankFilterType);
      if (bankFilterSubject !== 'all') {
        // Case-insensitive: check subject_id OR tags containing the value (case-insensitive via ilike on topic/tags)
        const subjectName = bankSubjects.find(s => s.id === bankFilterSubject)?.name || bankFilterSubject;
        const isUuid = bankFilterSubject.includes('-');
        if (isUuid) {
          // It's a DB subject id
          query = query.eq('subject_id', bankFilterSubject);
        } else {
          // It's a dataset subject string - search in tags case-insensitively
          query = query.contains('tags', [bankFilterSubject]);
        }
      }
      if (debouncedBankTopic) query = query.ilike('topic', `%${debouncedBankTopic}%`);
      if (debouncedBankSearch) query = query.or(`question_text.ilike.%${debouncedBankSearch}%,topic.ilike.%${debouncedBankSearch}%`);

      const { data, count } = await query;

      const enriched = (data || []).map(q => ({
        ...q,
        subject_name: q.subject_id
          ? (bankSubjects.find(s => s.id === q.subject_id)?.name || 'N/A')
          : (q.tags && q.tags.length > 0 ? q.tags[0] : (q.topic || 'N/A')),
      }));

      if (reset) {
        setBankQuestions(enriched);
      } else {
        setBankQuestions(prev => [...prev, ...enriched]);
      }
      setBankTotalCount(count || 0);
    } finally {
      setBankLoading(false);
      setBankLoadingMore(false);
    }
  }, [bankFilterDifficulty, bankFilterType, bankFilterSource, bankFilterSubject, debouncedBankTopic, debouncedBankSearch, bankPage, user?.id, bankSubjects]);

  const openImportFromBank = async () => {
    setImportBankOpen(true);
    setSelectedBankIds(new Set());
    setBankSearch('');
    setBankFilterDifficulty('all');
    setBankFilterType('all');
    setBankFilterSource('all');
    setBankFilterSubject('all');
    setBankFilterTopic('');
    setBankPage(0);

    // Load subjects + dataset metadata
    const [{ data: subData }, { data: metaData }] = await Promise.all([
      supabase.from('subjects').select('id, name').eq('is_active', true),
      (supabase as any).from('dataset_metadata').select('*').eq('source', 'jee').maybeSingle(),
    ]);
    setBankSubjects(subData || []);
    if (metaData) {
      setDatasetMeta({
        years: metaData.years || [],
        subjects: metaData.subjects || [],
        topics: metaData.topics || [],
      });
    }

    // Fetch first page
    setBankLoading(true);
    // We need subjects loaded before enriching, so do initial fetch after
    setTimeout(() => fetchBankQuestions(true), 100);
  };

  // Re-fetch when filters change while dialog is open
  useEffect(() => {
    if (importBankOpen && bankSubjects.length >= 0) {
      fetchBankQuestions(true);
    }
  }, [bankFilterDifficulty, bankFilterType, bankFilterSource, bankFilterSubject, debouncedBankTopic, debouncedBankSearch]);

  const loadMoreBank = () => {
    const next = bankPage + 1;
    setBankPage(next);
    setBankLoadingMore(true);
    const doFetch = async () => {
      let query = supabase.from('question_bank').select('*', { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(next * PAGE_SIZE, (next + 1) * PAGE_SIZE - 1)
        .or(`created_by.eq.${user?.id},is_shared.eq.true,source.in.(jee,neet)`);

      if (bankFilterSource !== 'all') query = query.eq('source', bankFilterSource);
      if (bankFilterDifficulty !== 'all') query = query.ilike('difficulty', bankFilterDifficulty);
      if (bankFilterType !== 'all') query = query.eq('question_type', bankFilterType);
      if (bankFilterSubject !== 'all') {
        const isUuid = bankFilterSubject.includes('-');
        if (isUuid) {
          query = query.eq('subject_id', bankFilterSubject);
        } else {
          query = query.contains('tags', [bankFilterSubject]);
        }
      }
      if (debouncedBankTopic) query = query.ilike('topic', `%${debouncedBankTopic}%`);
      if (debouncedBankSearch) query = query.or(`question_text.ilike.%${debouncedBankSearch}%,topic.ilike.%${debouncedBankSearch}%`);

      const { data } = await query;
      const enriched = (data || []).map(q => ({
        ...q,
        subject_name: q.subject_id
          ? (bankSubjects.find(s => s.id === q.subject_id)?.name || 'N/A')
          : (q.tags && q.tags.length > 0 ? q.tags[0] : (q.topic || 'N/A')),
      }));
      setBankQuestions(prev => [...prev, ...enriched]);
      setBankLoadingMore(false);
    };
    doFetch();
  };

  const toggleBankSelection = (id: string) => {
    setSelectedBankIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const importSelectedFromBank = () => {
    const selected = bankQuestions.filter(q => selectedBankIds.has(q.id));
    const imported: ExamQuestion[] = selected.map((q, i) => ({
      question_text: q.question_text,
      question_type: q.question_type,
      options: q.options,
      correct_answer: q.correct_answer,
      marks: q.marks || 1,
      display_order: questions.length + i,
    }));
    setQuestions([...questions, ...imported]);
    setImportBankOpen(false);
    toast.success(`${imported.length} questions imported from bank`);
  };

  const saveQuestions = async () => {
    if (!selectedExam) return;
    await supabase.from('exam_questions').delete().eq('online_exam_id', selectedExam.id);
    const rows = questions.map((q, i) => ({
      online_exam_id: selectedExam.id,
      question_text: q.question_text,
      question_type: q.question_type,
      options: q.options,
      correct_answer: q.correct_answer,
      marks: q.marks,
      display_order: i,
    }));
    if (rows.length > 0) {
      const { error } = await supabase.from('exam_questions').insert(rows);
      if (error) { toast.error(error.message); return; }
    }
    toast.success('Questions saved');
    setQuestionsOpen(false);
    fetchData();
  };

  const togglePublish = async (exam: OnlineExam) => {
    const { error } = await supabase.from('online_exams')
      .update({ is_published: !exam.is_published })
      .eq('id', exam.id);
    if (error) { toast.error(error.message); return; }
    toast.success(exam.is_published ? 'Unpublished' : 'Published');
    fetchData();
  };

  const openSubmissions = async (exam: OnlineExam) => {
    setSelectedExam(exam);
    const { data } = await supabase
      .from('exam_attempts')
      .select('*, students(name, student_code)')
      .eq('online_exam_id', exam.id)
      .eq('is_submitted', true)
      .order('submitted_at');
    setSubmissions(data || []);
    setSubmissionsOpen(true);
  };

  const releaseResults = async () => {
    if (!selectedExam) return;
    setReleasingResults(true);
    try {
      const { data: qData } = await supabase
        .from('exam_questions')
        .select('*')
        .eq('online_exam_id', selectedExam.id)
        .order('display_order');

      for (const sub of submissions) {
        if (sub.ai_analysis) continue;
        try {
          const { data: fnData, error: fnError } = await supabase.functions.invoke('analyze-exam-result', {
            body: {
              questions: qData || [],
              answers: sub.answers || {},
              score: sub.total_marks_obtained || 0,
              totalMarks: (qData || []).reduce((s: number, q: any) => s + q.marks, 0),
              examName: selectedExam.test_name || `Exam`,
              studentName: sub.students?.name || 'Student',
            },
          });
          if (fnError) throw fnError;
          await supabase.from('exam_attempts')
            .update({ ai_analysis: fnData.analysis })
            .eq('id', sub.id);
        } catch (e) {
          console.error('AI analysis failed for', sub.id, e);
        }
      }

      await supabase.from('online_exams')
        .update({ results_released: true })
        .eq('id', selectedExam.id);

      // Build WhatsApp messages for students with results
      const totalMarks = (qData || []).reduce((s: number, q: any) => s + q.marks, 0);
      const examName = selectedExam.test_name || 'Exam';

      // Fetch student phone numbers
      const studentIds = submissions.map((s: any) => s.student_id);
      const { data: studentData } = await supabase
        .from('students')
        .select('id, name, phone, whatsapp')
        .in('id', studentIds);

      const studentMap = new Map((studentData || []).map(s => [s.id, s]));

      // Fetch WhatsApp template
      let template = `Hi {{student_name}}, your result for *{{exam_name}}* is ready!\n\nScore: *{{score}}/{{total_marks}}*\n\nKeep up the good work! 📚`;
      try {
        const { data: tpl } = await supabase
          .from('whatsapp_templates')
          .select('body')
          .eq('category', 'test_result')
          .eq('is_active', true)
          .limit(1)
          .maybeSingle();
        if (tpl?.body) template = tpl.body;
      } catch {}

      const recipients: WhatsAppRecipient[] = submissions.map((sub: any) => {
        const student = studentMap.get(sub.student_id);
        const score = sub.total_marks_obtained || sub.auto_score || 0;
        const msg = template
          .replace(/\{\{student_name\}\}/g, student?.name || sub.students?.name || 'Student')
          .replace(/\{\{exam_name\}\}/g, examName)
          .replace(/\{\{score\}\}/g, String(score))
          .replace(/\{\{total_marks\}\}/g, String(totalMarks));
        return {
          studentName: student?.name || sub.students?.name || 'Student',
          phone: student?.whatsapp || student?.phone || '',
          message: msg,
          studentId: sub.student_id,
        };
      });

      setWhatsappRecipients(recipients);
      setWhatsappBatchId(selectedExam.batch_id);
      setWhatsappOpen(true);

      toast.success('Results released with AI analysis');
      setSubmissionsOpen(false);
      fetchData();
    } catch (e) {
      toast.error('Failed to release results');
    } finally {
      setReleasingResults(false);
    }
  };

  const deleteExam = async (id: string) => {
    const { error } = await supabase.from('online_exams').delete().eq('id', id);
    if (error) { toast.error(error.message); return; }
    toast.success('Exam deleted');
    fetchData();
  };

  const difficultyColor = (d: string) => {
    const dl = d?.toLowerCase();
    if (dl === 'easy') return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300';
    if (dl === 'hard') return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300';
    return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300';
  };

  const sourceLabel = (s: string) => {
    if (s === 'ai_generated') return 'AI';
    if (s === 'jee') return 'JEE';
    if (s === 'neet') return 'NEET';
    return 'Manual';
  };

  // Get available topics from datasetMeta filtered by topic search
  const filteredTopics = (datasetMeta?.topics || []).filter(t =>
    bankFilterTopic && t.toLowerCase().includes(bankFilterTopic.toLowerCase()) && t.toLowerCase() !== bankFilterTopic.toLowerCase()
  ).slice(0, 50);

  // Get all unique subject options (DB subjects + dataset subjects)
  const allSubjectOptions = [
    ...bankSubjects.map(s => ({ value: s.id, label: s.name })),
    ...(datasetMeta?.subjects || [])
      .filter(ds => !bankSubjects.some(s => s.name.toLowerCase() === ds.toLowerCase()))
      .map(ds => ({ value: ds, label: ds.charAt(0).toUpperCase() + ds.slice(1) })),
  ];

  const batchTests = tests.filter(t => t.batch_id === newExam.batch_id);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold">Online Exams</h1>
            <p className="text-muted-foreground">Create and manage online exams for your batches</p>
          </div>
          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger asChild>
              <Button><Plus className="h-4 w-4 mr-2" />Create Exam</Button>
            </DialogTrigger>
            <DialogContent className="max-w-[95vw] sm:max-w-lg">
              <DialogHeader><DialogTitle>Create Online Exam</DialogTitle></DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label>Exam Name *</Label>
                  <Input
                    value={newExam.exam_name}
                    onChange={e => setNewExam({ ...newExam, exam_name: e.target.value })}
                    placeholder="e.g. Weekly Physics Test - Week 5"
                  />
                </div>
                <div>
                  <Label>Batch *</Label>
                  <Select value={newExam.batch_id} onValueChange={v => setNewExam({ ...newExam, batch_id: v, test_id: '' })}>
                    <SelectTrigger><SelectValue placeholder="Select batch" /></SelectTrigger>
                    <SelectContent>
                      {batches.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                {batchTests.length > 0 && (
                  <div>
                    <Label>Link to Existing Test (optional)</Label>
                    <Select value={newExam.test_id || '__none__'} onValueChange={v => setNewExam({ ...newExam, test_id: v === '__none__' ? '' : v })}>
                      <SelectTrigger><SelectValue placeholder="Select test (optional)" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none__">None</SelectItem>
                        {batchTests.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                <div>
                  <Label>Duration (minutes)</Label>
                  <Input type="number" value={newExam.duration_minutes} onChange={e => setNewExam({ ...newExam, duration_minutes: parseInt(e.target.value) || 60 })} />
                </div>
                <div>
                  <Label>Instructions</Label>
                  <Textarea value={newExam.instructions} onChange={e => setNewExam({ ...newExam, instructions: e.target.value })} placeholder="Exam instructions for students..." />
                </div>
                <div className="flex items-center justify-between">
                  <Label>Require Camera</Label>
                  <Switch checked={newExam.require_camera} onCheckedChange={v => setNewExam({ ...newExam, require_camera: v })} />
                </div>
                <div className="flex items-center justify-between">
                  <Label>Require Microphone</Label>
                  <Switch checked={newExam.require_microphone} onCheckedChange={v => setNewExam({ ...newExam, require_microphone: v })} />
                </div>
                <div>
                  <Label>Negative Marks (per wrong answer)</Label>
                  <Input type="number" step="0.25" min="0" value={newExam.negative_marks} onChange={e => setNewExam({ ...newExam, negative_marks: parseFloat(e.target.value) || 0 })} />
                  <p className="text-xs text-muted-foreground mt-1">Set 0 for no negative marking</p>
                </div>
                <Button className="w-full" onClick={handleCreateExam}>Create Exam</Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12"><Loader2 className="h-8 w-8 animate-spin" /></div>
        ) : exams.length === 0 ? (
          <Card><CardContent className="py-12 text-center text-muted-foreground">No exams created yet. Create your first exam.</CardContent></Card>
        ) : (
          <div className="grid gap-4">
            {exams.map(exam => (
              <Card key={exam.id}>
                <CardHeader className="pb-3">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                    <div>
                      <CardTitle className="text-lg">{exam.test_name || 'Untitled Exam'} — {exam.batch_name}</CardTitle>
                      <p className="text-sm text-muted-foreground">{exam.duration_minutes} min • {exam.question_count} questions • {exam.attempt_count} submissions</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {exam.is_published ? <Badge>Published</Badge> : <Badge variant="secondary">Draft</Badge>}
                      {exam.results_released && <Badge variant="outline" className="text-green-600">Results Released</Badge>}
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex gap-2 flex-wrap">
                    <Button size="sm" variant="outline" onClick={() => openQuestionBuilder(exam)}>
                      <Plus className="h-3 w-3 mr-1" />Questions
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => togglePublish(exam)}>
                      <Send className="h-3 w-3 mr-1" />{exam.is_published ? 'Unpublish' : 'Publish'}
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => openSubmissions(exam)}>
                      <BarChart3 className="h-3 w-3 mr-1" />Submissions
                    </Button>
                    <Button size="sm" variant="destructive" onClick={() => deleteExam(exam.id)}>
                      <Trash2 className="h-3 w-3 mr-1" />Delete
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Question Builder Dialog */}
        <Dialog open={questionsOpen} onOpenChange={setQuestionsOpen}>
          <DialogContent className="max-w-[95vw] sm:max-w-3xl max-h-[85vh] overflow-y-auto">
            <DialogHeader><DialogTitle>Question Builder — {selectedExam?.test_name || selectedExam?.batch_name}</DialogTitle></DialogHeader>
            <div className="space-y-6">
              {questions.map((q, idx) => (
                <Card key={idx}>
                  <CardContent className="pt-4 space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="font-medium">Q{idx + 1}</span>
                      <Button size="sm" variant="ghost" onClick={() => removeQuestion(idx)}><Trash2 className="h-4 w-4" /></Button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <Label>Type</Label>
                        <Select value={q.question_type} onValueChange={v => updateQuestion(idx, 'question_type', v)}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="mcq">MCQ</SelectItem>
                            <SelectItem value="true_false">True/False</SelectItem>
                            <SelectItem value="short_answer">Short Answer</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label>Marks</Label>
                        <Input type="number" value={q.marks} onChange={e => updateQuestion(idx, 'marks', parseInt(e.target.value) || 1)} />
                      </div>
                    </div>
                    <div>
                      <Label>Question</Label>
                      <Textarea value={q.question_text} onChange={e => updateQuestion(idx, 'question_text', e.target.value)} placeholder="Enter question..." />
                      {q.question_text && (
                        <div className="mt-1 p-2 bg-muted/50 rounded text-sm">
                          <RichText text={q.question_text} />
                        </div>
                      )}
                    </div>
                    {q.options && (
                      <div className="space-y-2">
                        <Label>Options</Label>
                        {q.options.map((opt, oIdx) => (
                          <div key={oIdx} className="flex items-center gap-2">
                            <span className="text-sm font-medium w-6">{opt.label}.</span>
                            <Input value={opt.text} onChange={e => updateOption(idx, oIdx, e.target.value)} placeholder={`Option ${opt.label}`} />
                          </div>
                        ))}
                      </div>
                    )}
                    <div>
                      <Label>Correct Answer</Label>
                      {q.question_type === 'mcq' ? (
                        <Select value={q.correct_answer} onValueChange={v => updateQuestion(idx, 'correct_answer', v)}>
                          <SelectTrigger><SelectValue placeholder="Select correct option" /></SelectTrigger>
                          <SelectContent>
                            {q.options?.map(o => <SelectItem key={o.label} value={o.label}>{o.label}. {o.text}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      ) : q.question_type === 'true_false' ? (
                        <Select value={q.correct_answer} onValueChange={v => updateQuestion(idx, 'correct_answer', v)}>
                          <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="A">True</SelectItem>
                            <SelectItem value="B">False</SelectItem>
                          </SelectContent>
                        </Select>
                      ) : (
                        <Input value={q.correct_answer} onChange={e => updateQuestion(idx, 'correct_answer', e.target.value)} placeholder="Expected answer" />
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
              <div className="flex flex-col sm:flex-row gap-2">
                <Button variant="outline" onClick={addQuestion} className="flex-1"><Plus className="h-4 w-4 mr-2" />Add Question</Button>
                <Button variant="outline" onClick={openImportFromBank} className="flex-1"><Library className="h-4 w-4 mr-2" />Import from Bank</Button>
                <Button onClick={saveQuestions} className="flex-1">Save Questions</Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Submissions Dialog */}
        <Dialog open={submissionsOpen} onOpenChange={setSubmissionsOpen}>
          <DialogContent className="max-w-[95vw] sm:max-w-2xl">
            <DialogHeader><DialogTitle>Submissions — {selectedExam?.test_name || selectedExam?.batch_name}</DialogTitle></DialogHeader>
            {submissions.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">No submissions yet.</p>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Student</TableHead>
                        <TableHead>Score</TableHead>
                        <TableHead>Tab Switches</TableHead>
                        <TableHead>Submitted</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {submissions.map(sub => (
                        <TableRow key={sub.id}>
                          <TableCell>{sub.students?.name || 'Unknown'}</TableCell>
                          <TableCell>{sub.total_marks_obtained}</TableCell>
                          <TableCell>{sub.tab_switch_count}</TableCell>
                          <TableCell>{sub.submitted_at ? new Date(sub.submitted_at).toLocaleString() : '-'}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
                {!selectedExam?.results_released && (
                  <Button onClick={releaseResults} disabled={releasingResults} className="w-full">
                    {releasingResults ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Generating AI Analysis...</> : 'Release Results with AI Analysis'}
                  </Button>
                )}
              </>
            )}
          </DialogContent>
        </Dialog>

        {/* Import from Question Bank Dialog — Server-side paginated with topic search */}
        <Dialog open={importBankOpen} onOpenChange={setImportBankOpen}>
          <DialogContent className="max-w-[95vw] sm:max-w-3xl max-h-[85vh] overflow-y-auto">
            <DialogHeader><DialogTitle>Import from Question Bank</DialogTitle></DialogHeader>
            {bankLoading ? (
              <div className="flex justify-center py-8"><Loader2 className="h-8 w-8 animate-spin" /></div>
            ) : (
              <div className="space-y-4">
                {/* Search & Filters */}
                <div className="space-y-3">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search question text or topic..."
                      value={bankSearch}
                      onChange={e => setBankSearch(e.target.value)}
                      className="pl-9"
                    />
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <Select value={bankFilterSubject} onValueChange={setBankFilterSubject}>
                      <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Subject" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Subjects</SelectItem>
                        {allSubjectOptions.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <Select value={bankFilterDifficulty} onValueChange={setBankFilterDifficulty}>
                      <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Difficulty" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Levels</SelectItem>
                        <SelectItem value="easy">Easy</SelectItem>
                        <SelectItem value="medium">Medium</SelectItem>
                        <SelectItem value="hard">Hard</SelectItem>
                      </SelectContent>
                    </Select>
                    <Select value={bankFilterType} onValueChange={setBankFilterType}>
                      <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Type" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Types</SelectItem>
                        <SelectItem value="mcq">MCQ</SelectItem>
                        <SelectItem value="true_false">True/False</SelectItem>
                        <SelectItem value="short_answer">Short Answer</SelectItem>
                      </SelectContent>
                    </Select>
                    <Select value={bankFilterSource} onValueChange={setBankFilterSource}>
                      <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Source" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Sources</SelectItem>
                        <SelectItem value="manual">Manual</SelectItem>
                        <SelectItem value="ai_generated">AI Generated</SelectItem>
                        <SelectItem value="jee">JEE</SelectItem>
                        <SelectItem value="neet">NEET</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {/* Topic search */}
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search by topic..."
                      value={bankFilterTopic}
                      onChange={e => setBankFilterTopic(e.target.value)}
                      className="pl-9 h-8 text-xs"
                    />
                    {bankFilterTopic && filteredTopics.length > 0 && (
                      <div className="absolute top-full left-0 right-0 z-50 mt-1 bg-popover border rounded-md shadow-md max-h-40 overflow-y-auto">
                        {filteredTopics.map(t => (
                          <button
                            key={t}
                            className="w-full text-left px-3 py-1.5 text-xs hover:bg-muted transition-colors"
                            onClick={() => setBankFilterTopic(t)}
                          >
                            {t}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <p className="text-sm text-muted-foreground">
                  {selectedBankIds.size} selected • {bankQuestions.length} of {bankTotalCount} questions loaded
                </p>

                <div className="space-y-2 max-h-[40vh] overflow-y-auto">
                  {bankQuestions.length === 0 ? (
                    <p className="text-center text-muted-foreground py-6">No questions match your filters.</p>
                  ) : (
                    bankQuestions.map(q => (
                      <div key={q.id} className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${selectedBankIds.has(q.id) ? 'border-primary bg-primary/5' : 'border-border hover:bg-muted/50'}`} onClick={() => toggleBankSelection(q.id)}>
                        <Checkbox checked={selectedBankIds.has(q.id)} onCheckedChange={() => toggleBankSelection(q.id)} className="mt-1" />
                        <div className="flex-1 min-w-0">
                          <RichText text={q.question_text.length > 150 ? q.question_text.slice(0, 150) + '...' : q.question_text} className="text-sm" />
                          <div className="flex flex-wrap gap-1.5 mt-1.5">
                            <Badge variant="outline" className={`text-xs ${difficultyColor(q.difficulty)}`}>{q.difficulty}</Badge>
                            <Badge variant="secondary" className="text-xs">{(q.question_type || 'mcq').toUpperCase()}</Badge>
                            <Badge variant="outline" className="text-xs">{sourceLabel(q.source)}</Badge>
                            {q.subject_name && q.subject_name !== 'N/A' && <Badge variant="secondary" className="text-xs">{q.subject_name}</Badge>}
                            {q.topic && <span className="text-xs text-muted-foreground">• {q.topic}</span>}
                            <span className="text-xs text-muted-foreground">• {q.marks} mark{q.marks > 1 ? 's' : ''}</span>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {bankQuestions.length < bankTotalCount && (
                  <Button variant="outline" className="w-full" onClick={loadMoreBank} disabled={bankLoadingMore}>
                    {bankLoadingMore ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                    Load More ({bankTotalCount - bankQuestions.length} remaining)
                  </Button>
                )}

                <Button onClick={importSelectedFromBank} disabled={selectedBankIds.size === 0} className="w-full">
                  Import {selectedBankIds.size} Question{selectedBankIds.size !== 1 ? 's' : ''}
                </Button>
              </div>
            )}
          </DialogContent>
        </Dialog>

        <WhatsAppBulkSender
          open={whatsappOpen}
          onOpenChange={setWhatsappOpen}
          recipients={whatsappRecipients}
          title="Send Exam Results via WhatsApp"
          batchId={whatsappBatchId}
          reportType="test_result"
        />
      </div>
    </DashboardLayout>
  );
}
