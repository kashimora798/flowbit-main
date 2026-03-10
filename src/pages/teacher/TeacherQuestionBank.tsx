import { useState, useEffect, useRef, useCallback } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Checkbox } from '@/components/ui/checkbox';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { Plus, Trash2, Edit, Sparkles, Search, Library, Share2, BookOpen, Loader2, Save, Eye, Upload, Download, FileSpreadsheet, Check, X, Database, RefreshCw, ChevronDown } from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import * as XLSX from 'xlsx';
import { RichContent } from '@/components/RichContent';

interface QuestionBankItem {
  id: string;
  created_by: string;
  subject_id: string | null;
  topic: string | null;
  sub_topic: string | null;
  difficulty: string;
  question_text: string;
  question_type: string;
  options: any;
  correct_answer: string;
  marks: number;
  explanation: string | null;
  source: string;
  source_year: string | null;
  tags: string[];
  is_shared: boolean;
  created_at: string;
  subject_name?: string;
}

interface Subject {
  id: string;
  name: string;
}

interface GeneratedQuestion {
  question_text: string;
  question_type: string;
  options: { label: string; text: string }[] | null;
  correct_answer: string;
  explanation: string;
  difficulty: string;
  topic: string;
  sub_topic: string;
  selected?: boolean;
}

interface UploadedRow {
  question_text: string;
  question_type: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_answer: string;
  difficulty: string;
  topic: string;
  sub_topic: string;
  marks: number;
  explanation: string;
  subject_id: string;
  selected: boolean;
  valid: boolean;
}

const PAGE_SIZE = 20;


export default function TeacherQuestionBank() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('my-questions');
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);

  // Separate question lists
  const [myQuestions, setMyQuestions] = useState<QuestionBankItem[]>([]);
  const [myQCount, setMyQCount] = useState(0);
  const [myQPage, setMyQPage] = useState(0);
  const [myQLoading, setMyQLoading] = useState(false);

  const [sharedQuestions, setSharedQuestions] = useState<QuestionBankItem[]>([]);
  const [sharedQCount, setSharedQCount] = useState(0);
  const [sharedQPage, setSharedQPage] = useState(0);
  const [sharedQLoading, setSharedQLoading] = useState(false);

  const [jeeQuestions, setJeeQuestions] = useState<QuestionBankItem[]>([]);
  const [jeeQCount, setJeeQCount] = useState(0);
  const [jeeQPage, setJeeQPage] = useState(0);
  const [jeeQLoading, setJeeQLoading] = useState(false);

  // Filters
  const [filterSubject, setFilterSubject] = useState('all');
  const [filterDifficulty, setFilterDifficulty] = useState('all');
  const [filterSource, setFilterSource] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // JEE tab filters (use tags for subject since subject_id is null for JEE)
  const [jeeFilterSubject, setJeeFilterSubject] = useState('all');
  const [jeeFilterDifficulty, setJeeFilterDifficulty] = useState('all');
  const [jeeFilterYear, setJeeFilterYear] = useState('all');
  const [jeeFilterTopic, setJeeFilterTopic] = useState('all');
  const [jeeSearchQuery, setJeeSearchQuery] = useState('');
  const [jeeTopicSearch, setJeeTopicSearch] = useState('');

  // Debounced values
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
  const [debouncedJeeSearch, setDebouncedJeeSearch] = useState('');
  const searchTimerRef2 = useRef<ReturnType<typeof setTimeout>>();
  const jeeSearchTimerRef = useRef<ReturnType<typeof setTimeout>>();

  // Dataset metadata for JEE filters
  const [datasetMeta, setDatasetMeta] = useState<{ years: string[]; subjects: string[]; topics: string[]; total: number } | null>(null);

  // Add/Edit dialog
  const [editOpen, setEditOpen] = useState(false);
  const [editQuestion, setEditQuestion] = useState<Partial<QuestionBankItem> | null>(null);

  // AI Generator
  const [aiSubject, setAiSubject] = useState('');
  const [aiTopic, setAiTopic] = useState('');
  const [aiDifficulty, setAiDifficulty] = useState('medium');
  const [aiCount, setAiCount] = useState(5);
  const [aiType, setAiType] = useState('mcq');
  const [aiExamType, setAiExamType] = useState('general');
  const [aiGenerating, setAiGenerating] = useState(false);
  const [generatedQuestions, setGeneratedQuestions] = useState<GeneratedQuestion[]>([]);
  const [savingGenerated, setSavingGenerated] = useState(false);

  // Preview
  const [previewQuestion, setPreviewQuestion] = useState<QuestionBankItem | null>(null);

  // Upload
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadedRows, setUploadedRows] = useState<UploadedRow[]>([]);
  const [uploadSaving, setUploadSaving] = useState(false);
  const [editingRowIdx, setEditingRowIdx] = useState<number | null>(null);

  // Dataset import
  const [importingDataset, setImportingDataset] = useState(false);
  const [importProgress, setImportProgress] = useState<{ total: number; imported: number; skipped: number; done: boolean; message?: string } | null>(null);
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [scanningDataset, setScanningDataset] = useState(false);
  const [selectedYear, setSelectedYear] = useState('all');
  const [selectedSubject, setSelectedSubject] = useState('all');
  const [selectedTopic, setSelectedTopic] = useState('all');
  const [topicSearch, setTopicSearch] = useState('');

  // Debounce search queries
  useEffect(() => {
    clearTimeout(searchTimerRef2.current);
    searchTimerRef2.current = setTimeout(() => setDebouncedSearchQuery(searchQuery), 400);
    return () => clearTimeout(searchTimerRef2.current);
  }, [searchQuery]);

  useEffect(() => {
    clearTimeout(jeeSearchTimerRef.current);
    jeeSearchTimerRef.current = setTimeout(() => setDebouncedJeeSearch(jeeSearchQuery), 400);
    return () => clearTimeout(jeeSearchTimerRef.current);
  }, [jeeSearchQuery]);

  useEffect(() => { fetchSubjects(); }, []);
  useEffect(() => { fetchMyQuestions(true); }, [filterSubject, filterDifficulty, filterSource, debouncedSearchQuery]);
  useEffect(() => { fetchSharedQuestions(true); }, [filterSubject, filterDifficulty, filterSource, debouncedSearchQuery]);
  useEffect(() => { fetchJeeQuestions(true); }, [jeeFilterSubject, jeeFilterDifficulty, jeeFilterYear, jeeFilterTopic, debouncedJeeSearch]);

  // Load dataset metadata for JEE filters
  useEffect(() => {
    loadDatasetMeta();
  }, []);

  const loadDatasetMeta = async () => {
    const { data: cached } = await (supabase as any)
      .from('dataset_metadata')
      .select('*')
      .eq('source', 'jee')
      .maybeSingle();
    if (cached && cached.total_questions > 0) {
      setDatasetMeta({
        years: (cached.years as string[]) || [],
        subjects: (cached.subjects as string[]) || [],
        topics: (cached.topics as string[]) || [],
        total: cached.total_questions,
      });
    }
  };

  const fetchSubjects = async () => {
    const { data } = await supabase.from('subjects').select('id, name').eq('is_active', true);
    setSubjects(data || []);
    setLoading(false);
  };

  const enrichWithSubject = useCallback((qs: any[], subs: Subject[]) => qs.map(q => ({
    ...q,
    subject_name: q.subject_id ? (subs.find(s => s.id === q.subject_id)?.name || 'N/A') :
      (q.tags && q.tags.length > 0 ? q.tags[0] : (q.topic || 'N/A')),
  })), []);

  const buildFilterQuery = (query: any) => {
    if (filterSubject !== 'all') query = query.eq('subject_id', filterSubject);
    if (filterDifficulty !== 'all') query = query.ilike('difficulty', filterDifficulty);
    if (filterSource !== 'all') query = query.eq('source', filterSource);
    if (debouncedSearchQuery) query = query.or(`question_text.ilike.%${debouncedSearchQuery}%,topic.ilike.%${debouncedSearchQuery}%`);
    return query;
  };

  const fetchMyQuestions = async (reset = false) => {
    const page = reset ? 0 : myQPage;
    if (reset) { setMyQuestions([]); setMyQPage(0); }
    setMyQLoading(true);
    try {
      let query = supabase.from('question_bank').select('*', { count: 'exact' })
        .eq('created_by', user?.id || '')
        .not('source', 'eq', 'jee')  // Exclude JEE questions from My Questions
        .order('created_at', { ascending: false })
        .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);
      query = buildFilterQuery(query);
      const { data, count } = await query;
      const enriched = enrichWithSubject(data || [], subjects);
      if (reset) {
        setMyQuestions(enriched);
      } else {
        setMyQuestions(prev => [...prev, ...enriched]);
      }
      setMyQCount(count || 0);
    } finally {
      setMyQLoading(false);
    }
  };

  const fetchSharedQuestions = async (reset = false) => {
    const page = reset ? 0 : sharedQPage;
    if (reset) { setSharedQuestions([]); setSharedQPage(0); }
    setSharedQLoading(true);
    try {
      let query = supabase.from('question_bank').select('*', { count: 'exact' })
        .eq('is_shared', true)
        .neq('created_by', user?.id || '')
        .not('source', 'in', '("jee","neet")')  // Exclude JEE/NEET from shared
        .order('created_at', { ascending: false })
        .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);
      query = buildFilterQuery(query);
      const { data, count } = await query;
      const enriched = enrichWithSubject(data || [], subjects);
      if (reset) {
        setSharedQuestions(enriched);
      } else {
        setSharedQuestions(prev => [...prev, ...enriched]);
      }
      setSharedQCount(count || 0);
    } finally {
      setSharedQLoading(false);
    }
  };

  const fetchJeeQuestions = async (reset = false) => {
    const page = reset ? 0 : jeeQPage;
    if (reset) { setJeeQuestions([]); setJeeQPage(0); }
    setJeeQLoading(true);
    try {
      let query = supabase.from('question_bank').select('*', { count: 'exact' })
        .in('source', ['jee', 'neet'])
        .order('created_at', { ascending: false })
        .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);

      if (jeeFilterDifficulty !== 'all') query = query.ilike('difficulty', jeeFilterDifficulty);
      if (jeeFilterYear !== 'all') query = query.eq('source_year', jeeFilterYear);
      if (jeeFilterTopic !== 'all') query = query.ilike('topic', jeeFilterTopic);
      if (jeeFilterSubject !== 'all') query = query.contains('tags', [jeeFilterSubject]);
      if (debouncedJeeSearch) query = query.or(`question_text.ilike.%${debouncedJeeSearch}%,topic.ilike.%${debouncedJeeSearch}%`);

      const { data, count } = await query;
      const enriched = enrichWithSubject(data || [], subjects);
      if (reset) {
        setJeeQuestions(enriched);
      } else {
        setJeeQuestions(prev => [...prev, ...enriched]);
      }
      setJeeQCount(count || 0);
    } finally {
      setJeeQLoading(false);
    }
  };

  const loadMoreMy = () => {
    const next = myQPage + 1;
    setMyQPage(next);
    fetchMyQuestions(false);
  };

  const loadMoreShared = () => {
    const next = sharedQPage + 1;
    setSharedQPage(next);
    fetchSharedQuestions(false);
  };

  const loadMoreJee = () => {
    const next = jeeQPage + 1;
    setJeeQPage(next);
    fetchJeeQuestions(false);
  };

  const openAddQuestion = () => {
    setEditQuestion({
      question_text: '', question_type: 'mcq', difficulty: 'medium',
      options: [{ label: 'A', text: '' }, { label: 'B', text: '' }, { label: 'C', text: '' }, { label: 'D', text: '' }],
      correct_answer: '', marks: 1, explanation: '', topic: '', sub_topic: '',
      subject_id: '', source: 'manual', tags: [], is_shared: false,
    });
    setEditOpen(true);
  };

  const openEditQuestion = (q: QuestionBankItem) => {
    setEditQuestion({ ...q });
    setEditOpen(true);
  };

  const saveQuestion = async () => {
    if (!editQuestion?.question_text || !editQuestion.correct_answer) {
      toast.error('Fill in question text and correct answer');
      return;
    }
    const payload = {
      created_by: user?.id || '',
      subject_id: editQuestion.subject_id || null,
      topic: editQuestion.topic || null,
      sub_topic: editQuestion.sub_topic || null,
      difficulty: editQuestion.difficulty || 'medium',
      question_text: editQuestion.question_text,
      question_type: editQuestion.question_type || 'mcq',
      options: editQuestion.options || null,
      correct_answer: editQuestion.correct_answer,
      marks: editQuestion.marks || 1,
      explanation: editQuestion.explanation || null,
      source: editQuestion.source || 'manual',
      source_year: editQuestion.source_year || null,
      tags: editQuestion.tags || [],
      is_shared: editQuestion.is_shared || false,
    };

    if (editQuestion.id) {
      const { error } = await supabase.from('question_bank').update(payload).eq('id', editQuestion.id);
      if (error) { toast.error(error.message); return; }
      toast.success('Question updated');
    } else {
      const { error } = await supabase.from('question_bank').insert(payload as any);
      if (error) { toast.error(error.message); return; }
      toast.success('Question added');
    }
    setEditOpen(false);
    fetchMyQuestions(true);
    fetchSharedQuestions(true);
  };

  const deleteQuestion = async (id: string) => {
    const { error } = await supabase.from('question_bank').delete().eq('id', id);
    if (error) { toast.error(error.message); return; }
    toast.success('Question deleted');
    fetchMyQuestions(true);
    fetchSharedQuestions(true);
    fetchJeeQuestions(true);
  };

  const generateQuestions = async () => {
    if (!aiSubject) { toast.error('Select a subject'); return; }
    setAiGenerating(true);
    setGeneratedQuestions([]);
    try {
      const subjectName = subjects.find(s => s.id === aiSubject)?.name || aiSubject;
      const { data, error } = await supabase.functions.invoke('generate-questions', {
        body: {
          subject: subjectName, topic: aiTopic, difficulty: aiDifficulty,
          count: aiCount, question_type: aiType, exam_type: aiExamType,
        },
      });
      if (error) throw error;
      const qs = (data?.questions || []).map((q: any) => ({ ...q, selected: true }));
      setGeneratedQuestions(qs);
      if (qs.length === 0) toast.info('No questions generated. Try different parameters.');
    } catch (e: any) {
      toast.error(e.message || 'Failed to generate questions');
    } finally {
      setAiGenerating(false);
    }
  };

  const saveGeneratedQuestions = async () => {
    const selected = generatedQuestions.filter(q => q.selected);
    if (selected.length === 0) { toast.error('Select at least one question'); return; }
    setSavingGenerated(true);
    try {
      const rows = selected.map(q => ({
        created_by: user?.id || '',
        subject_id: aiSubject || null,
        topic: q.topic || aiTopic || null,
        sub_topic: q.sub_topic || null,
        difficulty: q.difficulty || aiDifficulty,
        question_text: q.question_text,
        question_type: q.question_type || aiType,
        options: q.options || null,
        correct_answer: q.correct_answer,
        marks: 1,
        explanation: q.explanation || null,
        source: aiExamType === 'jee' ? 'jee' : aiExamType === 'neet' ? 'neet' : 'ai_generated',
        source_year: null,
        tags: [],
        is_shared: false,
      }));
      const { error } = await supabase.from('question_bank').insert(rows as any);
      if (error) throw error;
      toast.success(`${selected.length} questions saved to your bank`);
      setGeneratedQuestions([]);
      fetchMyQuestions(true);
    } catch (e: any) {
      toast.error(e.message || 'Failed to save');
    } finally {
      setSavingGenerated(false);
    }
  };

  const toggleGenerated = (idx: number) => {
    setGeneratedQuestions(prev => prev.map((q, i) => i === idx ? { ...q, selected: !q.selected } : q));
  };

  const difficultyColor = (d: string) => {
    if (d === 'easy') return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300';
    if (d === 'hard') return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300';
    return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300';
  };

  const sourceLabel = (s: string) => {
    if (s === 'ai_generated') return 'AI Generated';
    if (s === 'jee') return 'JEE';
    if (s === 'neet') return 'NEET';
    return 'Manual';
  };

  const updateEditType = (type: string) => {
    const updated = { ...editQuestion!, question_type: type };
    if (type === 'mcq') {
      updated.options = [{ label: 'A', text: '' }, { label: 'B', text: '' }, { label: 'C', text: '' }, { label: 'D', text: '' }];
    } else if (type === 'true_false') {
      updated.options = [{ label: 'A', text: 'True' }, { label: 'B', text: 'False' }];
    } else {
      updated.options = null;
    }
    updated.correct_answer = '';
    setEditQuestion(updated);
  };

  // ===== EXCEL UPLOAD =====
  const downloadSampleTemplate = () => {
    const sampleData = [
      { question_text: 'What is the SI unit of force?', question_type: 'mcq', option_a: 'Newton', option_b: 'Joule', option_c: 'Watt', option_d: 'Pascal', correct_answer: 'A', difficulty: 'easy', topic: 'Mechanics', sub_topic: 'Force', marks: 1, explanation: 'The SI unit of force is Newton.' },
    ];
    const ws = XLSX.utils.json_to_sheet(sampleData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Questions');
    XLSX.writeFile(wb, 'question_bank_template.xlsx');
    toast.success('Sample template downloaded');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const data = evt.target?.result;
        const workbook = XLSX.read(data, { type: 'binary' });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const jsonData = XLSX.utils.sheet_to_json(sheet) as any[];
        if (jsonData.length === 0) { toast.error('No data found'); return; }
        const rows: UploadedRow[] = jsonData.map(row => {
          const qType = (row.question_type || 'mcq').toLowerCase().trim();
          const difficulty = (row.difficulty || 'medium').toLowerCase().trim();
          const questionText = (row.question_text || '').toString().trim();
          const correctAnswer = (row.correct_answer || '').toString().trim();
          const valid = questionText.length > 0 && correctAnswer.length > 0;
          return {
            question_text: questionText, question_type: ['mcq', 'true_false', 'short_answer'].includes(qType) ? qType : 'mcq',
            option_a: (row.option_a || '').toString().trim(), option_b: (row.option_b || '').toString().trim(),
            option_c: (row.option_c || '').toString().trim(), option_d: (row.option_d || '').toString().trim(),
            correct_answer: correctAnswer, difficulty: ['easy', 'medium', 'hard'].includes(difficulty) ? difficulty : 'medium',
            topic: (row.topic || '').toString().trim(), sub_topic: (row.sub_topic || '').toString().trim(),
            marks: parseInt(row.marks) || 1, explanation: (row.explanation || '').toString().trim(),
            subject_id: '', selected: valid, valid,
          };
        });
        setUploadedRows(rows);
        setActiveTab('upload');
        toast.success(`${rows.length} questions parsed from file`);
      } catch { toast.error('Failed to parse file.'); }
    };
    reader.readAsBinaryString(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const updateUploadedRow = (idx: number, field: keyof UploadedRow, value: any) => {
    setUploadedRows(prev => prev.map((r, i) => {
      if (i !== idx) return r;
      const updated = { ...r, [field]: value };
      updated.valid = updated.question_text.length > 0 && updated.correct_answer.length > 0;
      return updated;
    }));
  };

  const toggleUploadRow = (idx: number) => {
    setUploadedRows(prev => prev.map((r, i) => i === idx ? { ...r, selected: !r.selected } : r));
  };

  const selectAllUploadRows = (selected: boolean) => {
    setUploadedRows(prev => prev.map(r => ({ ...r, selected: r.valid ? selected : false })));
  };

  const removeUploadRow = (idx: number) => {
    setUploadedRows(prev => prev.filter((_, i) => i !== idx));
  };

  const saveUploadedQuestions = async () => {
    const selected = uploadedRows.filter(r => r.selected && r.valid);
    if (selected.length === 0) { toast.error('Select at least one valid question'); return; }
    setUploadSaving(true);
    try {
      const rows = selected.map(r => {
        let options = null;
        if (r.question_type === 'mcq') {
          options = [{ label: 'A', text: r.option_a }, { label: 'B', text: r.option_b }, { label: 'C', text: r.option_c }, { label: 'D', text: r.option_d }];
        } else if (r.question_type === 'true_false') {
          options = [{ label: 'A', text: 'True' }, { label: 'B', text: 'False' }];
        }
        return {
          created_by: user?.id || '', subject_id: r.subject_id || null, topic: r.topic || null,
          sub_topic: r.sub_topic || null, difficulty: r.difficulty, question_text: r.question_text,
          question_type: r.question_type, options, correct_answer: r.correct_answer, marks: r.marks,
          explanation: r.explanation || null, source: 'manual' as const, source_year: null, tags: [], is_shared: false,
        };
      });
      const { error } = await supabase.from('question_bank').insert(rows as any);
      if (error) throw error;
      toast.success(`${selected.length} questions uploaded successfully!`);
      setUploadedRows([]);
      setActiveTab('my-questions');
      fetchMyQuestions(true);
    } catch (e: any) {
      toast.error(e.message || 'Failed to save');
    } finally {
      setUploadSaving(false);
    }
  };

  // ===== DATASET IMPORT =====
  const openImportDialog = async () => {
    setImportDialogOpen(true);
    setImportProgress(null);
    setSelectedYear('all');
    setSelectedSubject('all');
    setSelectedTopic('all');
    setTopicSearch('');

    if (!datasetMeta) {
      scanDataset();
    }
  };

  const scanDataset = async () => {
    setScanningDataset(true);
    try {
      const { data, error } = await supabase.functions.invoke('import-question-dataset', {
        body: { action: 'scan' },
      });
      if (error) throw error;
      if (data.error) throw new Error(data.error);
      const meta = { years: data.years || [], subjects: data.subjects || [], topics: data.topics || [], total: data.total || 0 };
      setDatasetMeta(meta);
      toast.success('Dataset scanned successfully');
    } catch (e: any) {
      toast.error(e.message || 'Failed to scan dataset');
    } finally {
      setScanningDataset(false);
    }
  };

  const importDataset = async () => {
    setImportingDataset(true);
    setImportProgress({ total: 0, imported: 0, skipped: 0, done: false });
    try {
      const { data, error } = await supabase.functions.invoke('import-question-dataset', {
        body: {
          action: 'import',
          filter_year: selectedYear !== 'all' ? selectedYear : undefined,
          filter_subject: selectedSubject !== 'all' ? selectedSubject : undefined,
          filter_topic: selectedTopic !== 'all' ? selectedTopic : undefined,
        },
      });
      if (error) throw error;
      if (data.error) throw new Error(data.error);
      setImportProgress({ total: data.total, imported: data.inserted, skipped: data.skipped || 0, done: true, message: data.message });
      if (data.inserted > 0) {
        toast.success(`Successfully imported ${data.inserted} questions!${data.capped ? ' (capped at 500)' : ''}`);
      } else if (data.message) {
        toast.info(data.message);
      }
      fetchJeeQuestions(true);
    } catch (e: any) {
      toast.error(e.message || 'Import failed');
    } finally {
      setImportingDataset(false);
    }
  };

  const getFilteredTopics = () => {
    if (!datasetMeta) return [];
    let topics = datasetMeta.topics;
    if (topicSearch) {
      const search = topicSearch.toLowerCase();
      topics = topics.filter(t => t.toLowerCase().includes(search));
    }
    return topics;
  };

  const getJeeFilteredTopics = () => {
    if (!datasetMeta) return [];
    let topics = datasetMeta.topics;
    if (jeeTopicSearch) {
      const search = jeeTopicSearch.toLowerCase();
      topics = topics.filter(t => t.toLowerCase().includes(search));
    }
    return topics;
  };

  const QuestionCard = ({ q, showActions = true, isOwn = true }: { q: QuestionBankItem; showActions?: boolean; isOwn?: boolean }) => {
    const truncatedText = q.question_text.length > 200 ? q.question_text.slice(0, 200) + '...' : q.question_text;

    return (
      <Card className="group">
        <CardContent className="pt-4 space-y-2">
          <div className="flex flex-col sm:flex-row items-start justify-between gap-2">
            <div className="font-medium text-sm flex-1 min-w-0">
              <RichContent text={truncatedText} className="line-clamp-3 [&_img]:max-h-16 [&_img]:inline" />
            </div>
            <div className="flex items-center gap-1 shrink-0 flex-wrap">
              <Badge variant="outline" className={difficultyColor(q.difficulty)}>{q.difficulty}</Badge>
              <Badge variant="secondary">{sourceLabel(q.source)}</Badge>
              {q.source_year && <Badge variant="outline">{q.source_year}</Badge>}
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground flex-wrap">
            <span>{q.subject_name}</span>
            {q.topic && <><span>•</span><span>{q.topic}</span></>}
            <span>•</span><span>{q.question_type.toUpperCase()}</span>
            <span>•</span><span>{q.marks} mark{q.marks > 1 ? 's' : ''}</span>
            {q.is_shared && <><span>•</span><Share2 className="h-3 w-3" /></>}
          </div>
          {showActions && (
            <div className="flex gap-1 pt-1 flex-wrap">
              <Button size="sm" variant="ghost" onClick={() => setPreviewQuestion(q)}><Eye className="h-3 w-3 mr-1" />View</Button>
              {isOwn && (
                <>
                  <Button size="sm" variant="ghost" onClick={() => openEditQuestion(q)}><Edit className="h-3 w-3 mr-1" />Edit</Button>
                  <Button size="sm" variant="ghost" className="text-destructive" onClick={() => deleteQuestion(q.id)}><Trash2 className="h-3 w-3 mr-1" />Delete</Button>
                </>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    );
  };

  const FilterBar = () => (
    <div className="flex flex-col sm:flex-row flex-wrap gap-3 items-stretch sm:items-center">
      <div className="relative flex-1 min-w-[200px]">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Search questions..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="pl-9" />
      </div>
      <Select value={filterSubject} onValueChange={setFilterSubject}>
        <SelectTrigger className="w-full sm:w-[160px]"><SelectValue placeholder="Subject" /></SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Subjects</SelectItem>
          {subjects.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
        </SelectContent>
      </Select>
      <Select value={filterDifficulty} onValueChange={setFilterDifficulty}>
        <SelectTrigger className="w-full sm:w-[130px]"><SelectValue placeholder="Difficulty" /></SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Levels</SelectItem>
          <SelectItem value="easy">Easy</SelectItem>
          <SelectItem value="medium">Medium</SelectItem>
          <SelectItem value="hard">Hard</SelectItem>
        </SelectContent>
      </Select>
      <Select value={filterSource} onValueChange={setFilterSource}>
        <SelectTrigger className="w-full sm:w-[140px]"><SelectValue placeholder="Source" /></SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Sources</SelectItem>
          <SelectItem value="manual">Manual</SelectItem>
          <SelectItem value="ai_generated">AI Generated</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );

  const JeeFilterBar = () => (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col sm:flex-row flex-wrap gap-3 items-stretch sm:items-center">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search JEE/NEET questions..." value={jeeSearchQuery} onChange={e => setJeeSearchQuery(e.target.value)} className="pl-9" />
        </div>
        {datasetMeta && datasetMeta.subjects.length > 0 && (
          <Select value={jeeFilterSubject} onValueChange={setJeeFilterSubject}>
            <SelectTrigger className="w-full sm:w-[160px]"><SelectValue placeholder="Subject" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Subjects</SelectItem>
              {datasetMeta.subjects.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
        <Select value={jeeFilterDifficulty} onValueChange={setJeeFilterDifficulty}>
          <SelectTrigger className="w-full sm:w-[130px]"><SelectValue placeholder="Difficulty" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Levels</SelectItem>
            <SelectItem value="easy">Easy</SelectItem>
            <SelectItem value="medium">Medium</SelectItem>
            <SelectItem value="hard">Hard</SelectItem>
          </SelectContent>
        </Select>
        {datasetMeta && datasetMeta.years.length > 0 && (
          <Select value={jeeFilterYear} onValueChange={setJeeFilterYear}>
            <SelectTrigger className="w-full sm:w-[120px]"><SelectValue placeholder="Year" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Years</SelectItem>
              {datasetMeta.years.map(y => <SelectItem key={y} value={y}>{y}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
      </div>
      {datasetMeta && datasetMeta.topics.length > 0 && (
        <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
          <div className="relative flex-1 sm:max-w-[250px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input placeholder="Search topics..." value={jeeTopicSearch} onChange={e => setJeeTopicSearch(e.target.value)} className="pl-9 h-9 text-sm" />
          </div>
          <Select value={jeeFilterTopic} onValueChange={setJeeFilterTopic}>
            <SelectTrigger className="w-full sm:w-[220px]"><SelectValue placeholder="Topic" /></SelectTrigger>
            <SelectContent className="max-h-[200px]">
              <SelectItem value="all">All Topics</SelectItem>
              {getJeeFilteredTopics().map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      )}
    </div>
  );

  const LoadMoreButton = ({ onClick, loading, shown, total }: { onClick: () => void; loading: boolean; shown: number; total: number }) => {
    if (shown >= total) return null;
    return (
      <div className="flex justify-center pt-4">
        <Button variant="outline" onClick={onClick} disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <ChevronDown className="h-4 w-4 mr-2" />}
          Load More ({shown} of {total})
        </Button>
      </div>
    );
  };

  const selectedUploadCount = uploadedRows.filter(r => r.selected && r.valid).length;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2"><Library className="h-6 w-6" />Question Bank</h1>
            <p className="text-muted-foreground">Build, organize, and reuse questions across exams</p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Button variant="outline" size="sm" onClick={downloadSampleTemplate}>
              <Download className="h-4 w-4 mr-2" />Template
            </Button>
            <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
              <Upload className="h-4 w-4 mr-2" />Upload Excel
            </Button>
            <input ref={fileInputRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={handleFileUpload} />
            <Button size="sm" onClick={openAddQuestion}><Plus className="h-4 w-4 mr-2" />Add Question</Button>
          </div>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className={`grid w-full ${uploadedRows.length > 0 ? 'grid-cols-3 sm:grid-cols-5' : 'grid-cols-2 sm:grid-cols-4'}`}>
            <TabsTrigger value="my-questions" className="text-xs sm:text-sm">My Questions ({myQCount})</TabsTrigger>
            <TabsTrigger value="shared" className="text-xs sm:text-sm">Shared Library</TabsTrigger>
            <TabsTrigger value="jee-neet" className="text-xs sm:text-sm">JEE/NEET Bank ({jeeQCount})</TabsTrigger>
            <TabsTrigger value="ai-generator" className="text-xs sm:text-sm">AI Generator</TabsTrigger>
            {uploadedRows.length > 0 && (
              <TabsTrigger value="upload" className="flex items-center gap-1 text-xs sm:text-sm">
                <FileSpreadsheet className="h-3.5 w-3.5" />Upload ({uploadedRows.length})
              </TabsTrigger>
            )}
          </TabsList>

          <TabsContent value="my-questions" className="space-y-4">
            <FilterBar />
            {loading ? (
              <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin" /></div>
            ) : myQuestions.length === 0 ? (
              <Card><CardContent className="py-12 text-center text-muted-foreground">No questions found. Add your first question or use the AI Generator.</CardContent></Card>
            ) : (
              <>
                <div className="grid gap-3">
                  {myQuestions.map(q => <QuestionCard key={q.id} q={q} />)}
                </div>
                <LoadMoreButton onClick={loadMoreMy} loading={myQLoading} shown={myQuestions.length} total={myQCount} />
              </>
            )}
          </TabsContent>

          <TabsContent value="shared" className="space-y-4">
            <FilterBar />
            {loading ? (
              <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin" /></div>
            ) : sharedQuestions.length === 0 ? (
              <Card><CardContent className="py-12 text-center text-muted-foreground">No shared questions available yet.</CardContent></Card>
            ) : (
              <>
                <div className="grid gap-3">
                  {sharedQuestions.map(q => <QuestionCard key={q.id} q={q} isOwn={false} />)}
                </div>
                <LoadMoreButton onClick={loadMoreShared} loading={sharedQLoading} shown={sharedQuestions.length} total={sharedQCount} />
              </>
            )}
          </TabsContent>

          <TabsContent value="jee-neet" className="space-y-4">
            <div className="flex flex-col gap-4">
              <JeeFilterBar />
              <div className="flex justify-end">
                <Button variant="outline" onClick={openImportDialog}>
                  <Database className="h-4 w-4 mr-2" />Import from Dataset
                </Button>
              </div>
            </div>

            {jeeQLoading && jeeQuestions.length === 0 ? (
              <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin" /></div>
            ) : jeeQuestions.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center space-y-3">
                  <BookOpen className="h-12 w-12 mx-auto text-muted-foreground" />
                  <p className="text-muted-foreground">No JEE/NEET questions found.</p>
                  <p className="text-sm text-muted-foreground">Click "Import from Dataset" to load questions.</p>
                </CardContent>
              </Card>
            ) : (
              <>
                <div className="grid gap-3">
                  {jeeQuestions.map(q => <QuestionCard key={q.id} q={q} isOwn={q.created_by === user?.id} />)}
                </div>
                <LoadMoreButton onClick={loadMoreJee} loading={jeeQLoading} shown={jeeQuestions.length} total={jeeQCount} />
              </>
            )}
          </TabsContent>

          <TabsContent value="ai-generator" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><Sparkles className="h-5 w-5" />AI Question Generator</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label>Subject</Label>
                    <Select value={aiSubject} onValueChange={setAiSubject}>
                      <SelectTrigger><SelectValue placeholder="Select subject" /></SelectTrigger>
                      <SelectContent>{subjects.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Topic</Label>
                    <Input value={aiTopic} onChange={e => setAiTopic(e.target.value)} placeholder="e.g. Thermodynamics..." />
                  </div>
                  <div>
                    <Label>Difficulty</Label>
                    <Select value={aiDifficulty} onValueChange={setAiDifficulty}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="easy">Easy</SelectItem>
                        <SelectItem value="medium">Medium</SelectItem>
                        <SelectItem value="hard">Hard</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Question Type</Label>
                    <Select value={aiType} onValueChange={setAiType}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="mcq">MCQ</SelectItem>
                        <SelectItem value="true_false">True/False</SelectItem>
                        <SelectItem value="short_answer">Short Answer</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Exam Style</Label>
                    <Select value={aiExamType} onValueChange={setAiExamType}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="general">General</SelectItem>
                        <SelectItem value="jee">JEE Style</SelectItem>
                        <SelectItem value="neet">NEET Style</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Number of Questions</Label>
                    <Input type="number" min={1} max={20} value={aiCount} onChange={e => setAiCount(parseInt(e.target.value) || 5)} />
                  </div>
                </div>
                <Button onClick={generateQuestions} disabled={aiGenerating} className="w-full">
                  {aiGenerating ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Generating...</> : <><Sparkles className="h-4 w-4 mr-2" />Generate Questions</>}
                </Button>
              </CardContent>
            </Card>

            {generatedQuestions.length > 0 && (
              <Card>
                <CardHeader>
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                    <CardTitle>Generated Questions ({generatedQuestions.filter(q => q.selected).length}/{generatedQuestions.length} selected)</CardTitle>
                    <Button onClick={saveGeneratedQuestions} disabled={savingGenerated}>
                      {savingGenerated ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
                      Save Selected to Bank
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {generatedQuestions.map((q, idx) => (
                    <div key={idx} className={`border rounded-lg p-3 space-y-2 ${q.selected ? 'border-primary bg-primary/5' : 'opacity-60'}`}>
                      <div className="flex items-start gap-3">
                        <Checkbox checked={q.selected} onCheckedChange={() => toggleGenerated(idx)} className="mt-1" />
                        <div className="flex-1 space-y-1">
                          <RichContent text={q.question_text} className="text-sm" />
                          {q.options && q.options.map((opt: any, i: number) => (
                            <div key={i} className={`text-xs flex gap-1 ${opt.label === q.correct_answer ? 'text-green-600 font-semibold' : 'text-muted-foreground'}`}>
                              <span>{opt.label}.</span><span>{opt.text}</span>
                              {opt.label === q.correct_answer && <Check className="h-3 w-3" />}
                            </div>
                          ))}
                          <div className="flex gap-2 mt-1">
                            <Badge variant="outline" className={`text-xs ${difficultyColor(q.difficulty)}`}>{q.difficulty}</Badge>
                            {q.topic && <Badge variant="outline" className="text-xs">{q.topic}</Badge>}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {uploadedRows.length > 0 && (
            <TabsContent value="upload" className="space-y-4">
              <Card>
                <CardHeader>
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <CardTitle>Uploaded Questions ({uploadedRows.length})</CardTitle>
                    <div className="flex gap-2 flex-wrap">
                      <Button variant="outline" size="sm" onClick={() => selectAllUploadRows(true)}>Select All</Button>
                      <Button variant="outline" size="sm" onClick={() => selectAllUploadRows(false)}>Deselect All</Button>
                      <Button size="sm" disabled={uploadSaving || selectedUploadCount === 0} onClick={saveUploadedQuestions}>
                        {uploadSaving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
                        Save {selectedUploadCount} Questions
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="border rounded-lg overflow-auto max-h-[60vh]">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-10">✓</TableHead>
                          <TableHead className="w-8">#</TableHead>
                          <TableHead className="min-w-[250px]">Question</TableHead>
                          <TableHead className="w-[100px]">Type</TableHead>
                          <TableHead className="w-[80px]">Answer</TableHead>
                          <TableHead className="w-[100px]">Difficulty</TableHead>
                          <TableHead className="w-[120px]">Topic</TableHead>
                          <TableHead className="w-[60px]">Marks</TableHead>
                          <TableHead className="w-[80px]">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {uploadedRows.map((row, idx) => (
                          <TableRow key={idx} className={`${!row.valid ? 'bg-destructive/10' : row.selected ? 'bg-primary/5' : ''}`}>
                            <TableCell>
                              <Checkbox checked={row.selected} disabled={!row.valid} onCheckedChange={() => toggleUploadRow(idx)} />
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">{idx + 1}</TableCell>
                            <TableCell>
                              {editingRowIdx === idx ? (
                                <Textarea value={row.question_text} onChange={e => updateUploadedRow(idx, 'question_text', e.target.value)} className="min-h-[60px] text-xs" />
                              ) : (
                                <p className="text-xs line-clamp-2">{row.question_text || <span className="text-destructive">Missing</span>}</p>
                              )}
                            </TableCell>
                            <TableCell>
                              <Select value={row.question_type} onValueChange={v => updateUploadedRow(idx, 'question_type', v)}>
                                <SelectTrigger className="h-7 text-xs"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="mcq">MCQ</SelectItem>
                                  <SelectItem value="true_false">True/False</SelectItem>
                                  <SelectItem value="short_answer">Short Ans</SelectItem>
                                </SelectContent>
                              </Select>
                            </TableCell>
                            <TableCell>
                              {editingRowIdx === idx ? (
                                <Input value={row.correct_answer} onChange={e => updateUploadedRow(idx, 'correct_answer', e.target.value)} className="h-7 text-xs" />
                              ) : (
                                <span className="text-xs font-medium">{row.correct_answer || <span className="text-destructive">Missing</span>}</span>
                              )}
                            </TableCell>
                            <TableCell>
                              <Select value={row.difficulty} onValueChange={v => updateUploadedRow(idx, 'difficulty', v)}>
                                <SelectTrigger className="h-7 text-xs"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="easy">Easy</SelectItem>
                                  <SelectItem value="medium">Medium</SelectItem>
                                  <SelectItem value="hard">Hard</SelectItem>
                                </SelectContent>
                              </Select>
                            </TableCell>
                            <TableCell>
                              {editingRowIdx === idx ? (
                                <Input value={row.topic} onChange={e => updateUploadedRow(idx, 'topic', e.target.value)} className="h-7 text-xs" />
                              ) : (
                                <span className="text-xs">{row.topic || '-'}</span>
                              )}
                            </TableCell>
                            <TableCell>
                              <Input type="number" value={row.marks} onChange={e => updateUploadedRow(idx, 'marks', parseInt(e.target.value) || 1)} className="h-7 text-xs w-14" />
                            </TableCell>
                            <TableCell>
                              <div className="flex gap-1">
                                <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => setEditingRowIdx(editingRowIdx === idx ? null : idx)}>
                                  <Edit className="h-3 w-3" />
                                </Button>
                                <Button size="icon" variant="ghost" className="h-6 w-6 text-destructive" onClick={() => removeUploadRow(idx)}>
                                  <Trash2 className="h-3 w-3" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          )}
        </Tabs>

        {/* Add/Edit Question Dialog */}
        <Dialog open={editOpen} onOpenChange={setEditOpen}>
          <DialogContent className="max-w-[95vw] sm:max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader><DialogTitle>{editQuestion?.id ? 'Edit Question' : 'Add Question'}</DialogTitle></DialogHeader>
            {editQuestion && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label>Subject</Label>
                    <Select value={editQuestion.subject_id || ''} onValueChange={v => setEditQuestion({ ...editQuestion, subject_id: v })}>
                      <SelectTrigger><SelectValue placeholder="Select subject" /></SelectTrigger>
                      <SelectContent>{subjects.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Question Type</Label>
                    <Select value={editQuestion.question_type || 'mcq'} onValueChange={updateEditType}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="mcq">MCQ</SelectItem>
                        <SelectItem value="true_false">True/False</SelectItem>
                        <SelectItem value="short_answer">Short Answer</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Topic</Label>
                    <Input value={editQuestion.topic || ''} onChange={e => setEditQuestion({ ...editQuestion, topic: e.target.value })} placeholder="e.g. Kinematics" />
                  </div>
                  <div>
                    <Label>Sub-Topic</Label>
                    <Input value={editQuestion.sub_topic || ''} onChange={e => setEditQuestion({ ...editQuestion, sub_topic: e.target.value })} />
                  </div>
                  <div>
                    <Label>Difficulty</Label>
                    <Select value={editQuestion.difficulty || 'medium'} onValueChange={v => setEditQuestion({ ...editQuestion, difficulty: v })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="easy">Easy</SelectItem>
                        <SelectItem value="medium">Medium</SelectItem>
                        <SelectItem value="hard">Hard</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Marks</Label>
                    <Input type="number" value={editQuestion.marks || 1} onChange={e => setEditQuestion({ ...editQuestion, marks: parseInt(e.target.value) || 1 })} />
                  </div>
                </div>
                <div>
                  <Label>Question Text</Label>
                  <Textarea value={editQuestion.question_text || ''} onChange={e => setEditQuestion({ ...editQuestion, question_text: e.target.value })} rows={3} />
                </div>
                {editQuestion.options && Array.isArray(editQuestion.options) && (
                  <div className="space-y-2">
                    <Label>Options</Label>
                    {editQuestion.options.map((opt: any, i: number) => (
                      <div key={i} className="flex items-center gap-2">
                        <span className="text-sm font-medium w-6">{opt.label}.</span>
                        <Input value={opt.text} onChange={e => {
                          const opts = [...editQuestion.options];
                          opts[i] = { ...opts[i], text: e.target.value };
                          setEditQuestion({ ...editQuestion, options: opts });
                        }} />
                      </div>
                    ))}
                  </div>
                )}
                <div>
                  <Label>Correct Answer</Label>
                  {editQuestion.question_type === 'mcq' && editQuestion.options ? (
                    <Select value={editQuestion.correct_answer || ''} onValueChange={v => setEditQuestion({ ...editQuestion, correct_answer: v })}>
                      <SelectTrigger><SelectValue placeholder="Select correct option" /></SelectTrigger>
                      <SelectContent>
                        {editQuestion.options.map((o: any) => <SelectItem key={o.label} value={o.label}>{o.label}. {o.text}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  ) : editQuestion.question_type === 'true_false' ? (
                    <Select value={editQuestion.correct_answer || ''} onValueChange={v => setEditQuestion({ ...editQuestion, correct_answer: v })}>
                      <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="A">True</SelectItem>
                        <SelectItem value="B">False</SelectItem>
                      </SelectContent>
                    </Select>
                  ) : (
                    <Input value={editQuestion.correct_answer || ''} onChange={e => setEditQuestion({ ...editQuestion, correct_answer: e.target.value })} />
                  )}
                </div>
                <div>
                  <Label>Explanation</Label>
                  <Textarea value={editQuestion.explanation || ''} onChange={e => setEditQuestion({ ...editQuestion, explanation: e.target.value })} rows={2} />
                </div>
                <div className="flex items-center justify-between">
                  <Label>Share with other teachers</Label>
                  <Switch checked={editQuestion.is_shared || false} onCheckedChange={v => setEditQuestion({ ...editQuestion, is_shared: v })} />
                </div>
                <Button className="w-full" onClick={saveQuestion}>
                  <Save className="h-4 w-4 mr-2" />{editQuestion.id ? 'Update Question' : 'Save Question'}
                </Button>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Preview Dialog */}
        <Dialog open={!!previewQuestion} onOpenChange={() => setPreviewQuestion(null)}>
          <DialogContent className="max-w-[95vw] sm:max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader><DialogTitle>Question Preview</DialogTitle></DialogHeader>
            {previewQuestion && (
              <div className="space-y-4">
                <div className="font-medium">
                  <RichContent text={previewQuestion.question_text} />
                </div>
                {previewQuestion.options && Array.isArray(previewQuestion.options) && (
                  <div className="space-y-2">
                    {previewQuestion.options.map((opt: any, i: number) => (
                      <div key={i} className={`text-sm flex items-start gap-2 ${opt.label === previewQuestion.correct_answer ? 'text-green-600 font-semibold' : ''}`}>
                        <span className="shrink-0">{opt.label}.</span>
                        <RichContent text={opt.text} />
                        {opt.label === previewQuestion.correct_answer && <span className="shrink-0">✓</span>}
                      </div>
                    ))}
                  </div>
                )}
                {previewQuestion.question_type === 'short_answer' && (
                  <p className="text-sm"><strong>Answer:</strong> {previewQuestion.correct_answer}</p>
                )}
                {previewQuestion.explanation && (
                  <div className="border-t pt-3">
                    <p className="text-sm font-medium mb-1">Explanation:</p>
                    <div className="text-sm text-muted-foreground">
                      <RichContent text={previewQuestion.explanation} />
                    </div>
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  <Badge variant="outline" className={difficultyColor(previewQuestion.difficulty)}>{previewQuestion.difficulty}</Badge>
                  <Badge variant="secondary">{previewQuestion.subject_name}</Badge>
                  {previewQuestion.topic && <Badge variant="outline">{previewQuestion.topic}</Badge>}
                  <Badge variant="secondary">{sourceLabel(previewQuestion.source)}</Badge>
                  {previewQuestion.source_year && <Badge variant="outline">{previewQuestion.source_year}</Badge>}
                  {previewQuestion.tags && previewQuestion.tags.length > 0 && previewQuestion.tags.map((t, i) => (
                    <Badge key={i} variant="outline" className="text-xs">{t}</Badge>
                  ))}
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Dataset Import Dialog */}
        <Dialog open={importDialogOpen} onOpenChange={setImportDialogOpen}>
          <DialogContent className="max-w-[95vw] sm:max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Database className="h-5 w-5" />Import JEE Questions from Dataset
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="rounded-lg border p-3 bg-muted/30 space-y-1">
                <p className="text-sm text-muted-foreground">
                  Import questions from the dataset file stored in your backend storage. Use filters to import specific subsets. Duplicates are allowed.
                </p>
              </div>

              {scanningDataset && (
                <div className="flex items-center justify-center gap-2 py-6">
                  <Loader2 className="h-5 w-5 animate-spin" />
                  <span className="text-sm text-muted-foreground">Scanning dataset...</span>
                </div>
              )}

              {!scanningDataset && !datasetMeta && (
                <div className="text-center py-6 space-y-2">
                  <p className="text-sm text-muted-foreground">Could not load dataset metadata.</p>
                  <Button variant="outline" onClick={scanDataset}>
                    <Search className="h-4 w-4 mr-2" />Retry Scan
                  </Button>
                </div>
              )}

              {datasetMeta && (
                <>
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-muted-foreground">Found <strong>{datasetMeta.total.toLocaleString()}</strong> total questions in dataset.</p>
                    <Button variant="ghost" size="sm" onClick={scanDataset} disabled={scanningDataset}>
                      <RefreshCw className={`h-4 w-4 mr-1 ${scanningDataset ? 'animate-spin' : ''}`} />Re-scan
                    </Button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {datasetMeta.years.length > 0 && (
                      <div>
                        <Label className="text-xs">Year</Label>
                        <Select value={selectedYear} onValueChange={setSelectedYear}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="all">All Years</SelectItem>
                            {datasetMeta.years.map(y => <SelectItem key={y} value={y}>{y}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                    )}

                    {datasetMeta.subjects.length > 0 && (
                      <div>
                        <Label className="text-xs">Subject</Label>
                        <Select value={selectedSubject} onValueChange={setSelectedSubject}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="all">All Subjects</SelectItem>
                            {datasetMeta.subjects.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                    )}

                    {datasetMeta.topics.length > 0 && (
                      <div className="col-span-1 sm:col-span-2">
                        <Label className="text-xs">Topic / Chapter</Label>
                        <div className="space-y-2">
                          <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                            <Input placeholder="Search topics..." value={topicSearch} onChange={e => setTopicSearch(e.target.value)} className="pl-9 h-9 text-sm" />
                          </div>
                          <Select value={selectedTopic} onValueChange={setSelectedTopic}>
                            <SelectTrigger><SelectValue placeholder="Select topic" /></SelectTrigger>
                            <SelectContent className="max-h-[200px]">
                              <SelectItem value="all">All Topics ({datasetMeta.topics.length})</SelectItem>
                              {getFilteredTopics().map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    )}
                  </div>

                  <p className="text-xs text-muted-foreground">Maximum 500 questions per import.</p>

                  {importProgress && importProgress.done && (
                    <div className="rounded-md border p-3 bg-muted/50 space-y-1">
                      <p className="text-sm font-medium text-primary">
                        ✓ Import complete! {importProgress.imported} questions imported.
                      </p>
                      {importProgress.message && (
                        <p className="text-xs text-muted-foreground">{importProgress.message}</p>
                      )}
                    </div>
                  )}

                  <Button className="w-full" disabled={importingDataset} onClick={importDataset}>
                    {importingDataset ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Importing...</> : <><Database className="h-4 w-4 mr-2" />Import Questions (max 500)</>}
                  </Button>
                </>
              )}
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
