import { useState, useEffect, useCallback, useRef } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Progress } from '@/components/ui/progress';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { toast } from 'sonner';
import { Clock, PlayCircle, CheckCircle, Trophy, Loader2, BarChart3, AlertTriangle } from 'lucide-react';
import MockTestAnalysis from '@/components/student/MockTestAnalysis';
import { awardXP, calcMockTestXP } from '@/lib/xpManager';

export default function StudentMockTests() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [studentId, setStudentId] = useState<string | null>(null);
  const [mockTests, setMockTests] = useState<any[]>([]);
  const [myAttempts, setMyAttempts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Taking test state
  const [takingTest, setTakingTest] = useState<any | null>(null);
  const [questions, setQuestions] = useState<any[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [currentQ, setCurrentQ] = useState(0);
  const [timeLeft, setTimeLeft] = useState(0);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Refs to avoid stale closures in timer callback
  const answersRef = useRef<Record<string, string>>({});
  const questionsRef = useRef<any[]>([]);
  const takingTestRef = useRef<any | null>(null);
  const attemptIdRef = useRef<string | null>(null);
  const submittingRef = useRef(false);

  // Results
  const [viewingResults, setViewingResults] = useState<any | null>(null);
  const [rankings, setRankings] = useState<any[]>([]);

  // Analysis
  const [analysisAttempt, setAnalysisAttempt] = useState<any | null>(null);
  const [analysisTest, setAnalysisTest] = useState<any | null>(null);

  useEffect(() => { fetchData(); }, [user]);

  const fetchData = async () => {
    if (!user) return;
    setLoading(true);
    const { data: student } = await supabase.from('students').select('id').eq('student_user_id', user.id).maybeSingle();
    if (!student) { setLoading(false); return; }
    setStudentId(student.id);

    const { data: enrollments } = await supabase.from('batch_students').select('batch_id').eq('student_id', student.id);
    if (!enrollments?.length) { setLoading(false); return; }
    const batchIds = enrollments.map(e => e.batch_id);

    const [{ data: tests }, { data: attempts }] = await Promise.all([
      supabase.from('mock_tests').select('*, batches(name)').in('batch_id', batchIds).eq('is_published', true).order('created_at', { ascending: false }),
      supabase.from('mock_test_attempts').select('*').eq('student_id', student.id),
    ]);
    setMockTests(tests || []);
    setMyAttempts(attempts || []);
    setLoading(false);
  };

  const getAttempt = (testId: string) => myAttempts.find(a => a.mock_test_id === testId && a.is_submitted);
  const getOngoing = (testId: string) => myAttempts.find(a => a.mock_test_id === testId && !a.is_submitted);

  const startTest = async (mt: any) => {
    if (!studentId) return;
    const ongoing = getOngoing(mt.id);
    let aId = ongoing?.id;
    let savedAnswers = ongoing?.answers || {};

    if (!aId) {
      const { data, error } = await supabase.from('mock_test_attempts').insert({
        mock_test_id: mt.id, student_id: studentId,
      }).select('id').single();
      if (error) { toast.error(error.message); return; }
      aId = data.id;
    }

    const { data: qs } = await supabase.from('mock_test_questions').select('*').eq('mock_test_id', mt.id).order('display_order');
    setQuestions(qs || []);
    const initialAnswers = typeof savedAnswers === 'object' ? savedAnswers as Record<string, string> : {};
    setAnswers(initialAnswers);
    answersRef.current = initialAnswers;
    setCurrentQ(0);
    setAttemptId(aId);
    attemptIdRef.current = aId;
    setTimeLeft(mt.duration_minutes * 60);
    setTakingTest(mt);
    takingTestRef.current = mt;
  };

  // Keep refs in sync with state
  useEffect(() => { answersRef.current = answers; }, [answers]);
  useEffect(() => { questionsRef.current = questions; }, [questions]);
  useEffect(() => { takingTestRef.current = takingTest; }, [takingTest]);
  useEffect(() => { attemptIdRef.current = attemptId; }, [attemptId]);
  useEffect(() => { submittingRef.current = submitting; }, [submitting]);

  const submitTest = useCallback(async () => {
    const curAttemptId = attemptIdRef.current;
    const curTakingTest = takingTestRef.current;
    const curAnswers = answersRef.current;
    const curQuestions = questionsRef.current;
    if (!curAttemptId || submittingRef.current) return;
    setSubmitting(true);
    submittingRef.current = true;
    // Auto-grade with negative marking support
    let score = 0;
    const negativeMarks = Number((curTakingTest as any)?.negative_marks) || 0;
    curQuestions.forEach(q => {
      const studentAns = curAnswers[q.id];
      if (studentAns) {
        if (studentAns.toLowerCase() === q.correct_answer.toLowerCase()) {
          score += q.marks;
        } else if (negativeMarks > 0) {
          score -= negativeMarks;
        }
      }
    });
    score = Math.max(0, score); // Don't go below 0

    await supabase.from('mock_test_attempts').update({
      answers: curAnswers, total_score: score, is_submitted: true, submitted_at: new Date().toISOString(),
    }).eq('id', curAttemptId);

    // Award XP
    if (studentId) {
      const xp = calcMockTestXP(score, curTakingTest?.total_marks || 0);
      await awardXP(studentId, xp, 'mock_test_submit', { total_tests_taken_increment: 1 });
    }

    toast.success(`Submitted! Score: ${score}/${curTakingTest?.total_marks || 0}`);
    setTakingTest(null);
    setSubmitting(false);
    submittingRef.current = false;
    fetchData();
  }, [studentId]);

  // Timer — uses submitTest via ref-aware callback, no stale closure
  useEffect(() => {
    if (!takingTest || timeLeft <= 0) return;
    const timer = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) { submitTest(); return 0; }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [takingTest, timeLeft, submitTest]);

  // Auto-save answers periodically
  useEffect(() => {
    if (!attemptId || !takingTest) return;
    const interval = setInterval(() => {
      supabase.from('mock_test_attempts').update({ answers: answersRef.current }).eq('id', attemptIdRef.current);
    }, 30000);
    return () => clearInterval(interval);
  }, [attemptId, takingTest]);

  const viewResults = async (mt: any) => {
    setViewingResults(mt);
    const { data } = await supabase.from('mock_test_attempts').select('*, students(name)')
      .eq('mock_test_id', mt.id).eq('is_submitted', true).order('total_score', { ascending: false });
    setRankings(data || []);
  };

  const formatTime = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;

  if (loading) return <DashboardLayout><div className="p-6"><Loader2 className="h-8 w-8 animate-spin mx-auto" /></div></DashboardLayout>;

  // Taking test view
  if (takingTest && questions.length > 0) {
    const q = questions[currentQ];
    const progress = (Object.keys(answers).length / questions.length) * 100;
    return (
      <DashboardLayout>
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h1 className="text-xl font-bold">{takingTest.title}</h1>
            <div className="flex items-center gap-3">
              <Badge variant={timeLeft < 300 ? 'destructive' : 'outline'} className="text-lg px-3 py-1">
                <Clock className="h-4 w-4 mr-1" />{formatTime(timeLeft)}
              </Badge>
              <Button onClick={submitTest} disabled={submitting} variant="destructive">
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Submit'}
              </Button>
            </div>
          </div>
          <Progress value={progress} className="h-2" />
          <Card>
            <CardContent className="p-6">
              <div className="flex justify-between items-center mb-4">
                <span className="text-sm font-medium">Question {currentQ + 1} of {questions.length}</span>
                <Badge>{q.marks} mark{q.marks > 1 ? 's' : ''}</Badge>
              </div>
              <p className="text-lg mb-6">{q.question_text}</p>
              {q.options ? (
                <RadioGroup value={answers[q.id] || ''} onValueChange={v => { const next = { ...answers, [q.id]: v }; setAnswers(next); answersRef.current = next; }}>
                  {(q.options as any[]).map((o: any) => (
                    <div key={o.label} className="flex items-center space-x-2 p-3 rounded-md border hover:bg-muted/50 cursor-pointer">
                      <RadioGroupItem value={o.label} id={`${q.id}-${o.label}`} />
                      <Label htmlFor={`${q.id}-${o.label}`} className="flex-1 cursor-pointer">{o.label}. {o.text}</Label>
                    </div>
                  ))}
                </RadioGroup>
              ) : (
                <Input value={answers[q.id] || ''} onChange={e => { const next = { ...answers, [q.id]: e.target.value }; setAnswers(next); answersRef.current = next; }} placeholder="Type your answer" />
              )}
            </CardContent>
          </Card>
          <div className="flex justify-between">
            <Button variant="outline" disabled={currentQ === 0} onClick={() => setCurrentQ(currentQ - 1)}>Previous</Button>
            <div className="flex gap-1 flex-wrap justify-center">
              {questions.map((_, i) => (
                <button key={i} onClick={() => setCurrentQ(i)}
                  className={`h-8 w-8 rounded text-xs font-medium border ${i === currentQ ? 'bg-primary text-primary-foreground' : answers[questions[i].id] ? 'bg-green-100 border-green-300 text-green-700 dark:bg-green-900/30 dark:border-green-700 dark:text-green-400' : 'bg-muted'}`}>
                  {i + 1}
                </button>
              ))}
            </div>
            <Button variant="outline" disabled={currentQ === questions.length - 1} onClick={() => setCurrentQ(currentQ + 1)}>Next</Button>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">Mock Tests</h1>
        {mockTests.length === 0 ? (
          <Card><CardContent className="py-12 text-center text-muted-foreground">No mock tests available</CardContent></Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {mockTests.map(mt => {
              const attempt = getAttempt(mt.id);
              const ongoing = getOngoing(mt.id);
              return (
                <Card key={mt.id}>
                  <CardHeader className="pb-2">
                    <div className="flex justify-between items-start">
                      <CardTitle className="text-lg">{mt.title}</CardTitle>
                      {attempt && <Badge variant="default"><CheckCircle className="h-3 w-3 mr-1" />Completed</Badge>}
                      {ongoing && !attempt && <Badge variant="secondary">In Progress</Badge>}
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <p className="text-sm text-muted-foreground">{(mt.batches as any)?.name} {mt.subject ? `• ${mt.subject}` : ''}</p>
                    <div className="flex gap-3 text-xs text-muted-foreground">
                      <span>{mt.total_marks} marks</span>
                      <span>{mt.duration_minutes} min</span>
                      {Number(mt.negative_marks) > 0 && <span className="text-destructive">-{mt.negative_marks} per wrong</span>}
                      {mt.test_date && <span>Date: {mt.test_date}</span>}
                    </div>
                    {attempt && (
                      <div className="bg-muted/50 rounded p-3">
                        <p className="text-sm font-medium">Score: {attempt.total_score}/{mt.total_marks}</p>
                        <Progress value={(attempt.total_score / mt.total_marks) * 100} className="h-2 mt-1" />
                      </div>
                    )}
                    <div className="flex gap-2">
                      {!attempt ? (
                        <Button onClick={() => startTest(mt)} className="flex-1">
                          <PlayCircle className="h-4 w-4 mr-1" />{ongoing ? 'Resume' : 'Start Test'}
                        </Button>
                      ) : (
                        <div className="flex gap-2 flex-1">
                          <Button variant="outline" onClick={() => { setAnalysisAttempt(attempt); setAnalysisTest(mt); }} className="flex-1">
                            <BarChart3 className="h-4 w-4 mr-1" />Analysis
                          </Button>
                          <Button variant="outline" onClick={() => viewResults(mt)} className="flex-1">
                            <Trophy className="h-4 w-4 mr-1" />Rankings
                          </Button>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {/* Rankings Dialog */}
        <Dialog open={!!viewingResults} onOpenChange={() => setViewingResults(null)}>
          <DialogContent className="max-w-lg">
            <DialogHeader><DialogTitle>{viewingResults?.title} — Rankings</DialogTitle></DialogHeader>
            {rankings.length === 0 ? (
              <p className="text-center py-6 text-muted-foreground">No results yet</p>
            ) : (() => {
              const top5 = rankings.slice(0, 5);
              const myRankIndex = rankings.findIndex(r => r.student_id === studentId);
              const myEntry = myRankIndex >= 0 ? rankings[myRankIndex] : null;
              const showSeparator = myEntry && myRankIndex >= 5;
              return (
                <Table>
                  <TableHeader><TableRow>
                    <TableHead>#</TableHead><TableHead>Student</TableHead><TableHead>Score</TableHead>
                  </TableRow></TableHeader>
                  <TableBody>
                    {top5.map((r, i) => (
                      <TableRow key={r.id} className={r.student_id === studentId ? 'bg-primary/5' : ''}>
                        <TableCell>{i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : i + 1}</TableCell>
                        <TableCell>{(r.students as any)?.name} {r.student_id === studentId && <Badge variant="outline" className="ml-1 text-xs">You</Badge>}</TableCell>
                        <TableCell><Badge>{r.total_score}/{viewingResults?.total_marks}</Badge></TableCell>
                      </TableRow>
                    ))}
                    {showSeparator && (
                      <>
                        <TableRow><TableCell colSpan={3} className="text-center text-muted-foreground py-1">···</TableCell></TableRow>
                        <TableRow className="bg-primary/5">
                          <TableCell>{myRankIndex + 1}</TableCell>
                          <TableCell>{(myEntry.students as any)?.name} <Badge variant="outline" className="ml-1 text-xs">You</Badge></TableCell>
                          <TableCell><Badge>{myEntry.total_score}/{viewingResults?.total_marks}</Badge></TableCell>
                        </TableRow>
                      </>
                    )}
                  </TableBody>
                </Table>
              );
            })()}
          </DialogContent>
        </Dialog>

        {/* Analysis Dialog */}
        <MockTestAnalysis
          open={!!analysisAttempt}
          onClose={() => { setAnalysisAttempt(null); setAnalysisTest(null); }}
          attempt={analysisAttempt}
          mockTest={analysisTest}
          onAnalysisSaved={(attemptId, analysis) => {
            setMyAttempts(prev => prev.map(a => a.id === attemptId ? { ...a, ai_analysis: analysis } : a));
          }}
        />
      </div>
    </DashboardLayout>
  );
}
