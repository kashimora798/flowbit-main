import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Progress } from '@/components/ui/progress';
import { useToast } from '@/hooks/use-toast';
import {
  Brain, Play, CheckCircle, XCircle, ArrowRight, RotateCcw, Target, Zap
} from 'lucide-react';
import { RichContent } from '@/components/RichContent';
import { XPCelebration } from '@/components/student/XPCelebration';

type PracticeState = 'setup' | 'question' | 'feedback' | 'summary';

interface PracticeQuestion {
  id: string;
  question_text: string;
  options: any;
  correct_answer: string;
  difficulty: string;
  topic?: string;
  marks: number;
}

export default function StudentPractice() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [state, setState] = useState<PracticeState>('setup');
  const [batches, setBatches] = useState<any[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState('');
  const [loading, setLoading] = useState(true);

  // Practice session
  const [questions, setQuestions] = useState<PracticeQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState('');
  const [currentDifficulty, setCurrentDifficulty] = useState('medium');
  const [results, setResults] = useState<{ correct: boolean; question: PracticeQuestion; answer: string }[]>([]);
  const [consecutiveCorrect, setConsecutiveCorrect] = useState(0);
  const [consecutiveWrong, setConsecutiveWrong] = useState(0);
  const [xpPopup, setXpPopup] = useState({ show: false, amount: 0 });

  useEffect(() => {
    fetchBatches();
  }, [user]);

  const fetchBatches = async () => {
    if (!user) return;
    const { data: student } = await supabase.from('students').select('id').eq('student_user_id', user.id).maybeSingle();
    if (!student) { setLoading(false); return; }
    const { data: bs } = await supabase.from('batch_students').select('batch_id, batches(id, name)').eq('student_id', student.id);
    const batchList = (bs || []).map((b: any) => b.batches).filter(Boolean);
    setBatches(batchList);
    if (batchList.length > 0) setSelectedBatchId(batchList[0].id);
    setLoading(false);
  };

  const startPractice = async () => {
    setLoading(true);
    // Fetch questions from question_bank associated with this batch's subjects
    const { data: qbQuestions } = await supabase
      .from('question_bank')
      .select('id, question_text, options, correct_answer, difficulty, topic, marks')
      .eq('difficulty', currentDifficulty)
      .limit(30);

    if (!qbQuestions || qbQuestions.length === 0) {
      // Fallback: fetch from mock_test_questions for this batch
      const { data: mockTests } = await supabase.from('mock_tests').select('id').eq('batch_id', selectedBatchId);
      const mtIds = (mockTests || []).map(m => m.id);
      if (mtIds.length > 0) {
        const { data: mtQuestions } = await supabase
          .from('mock_test_questions')
          .select('id, question_text, options, correct_answer, marks')
          .in('mock_test_id', mtIds)
          .limit(20);
        
        const mapped = (mtQuestions || []).map(q => ({
          ...q,
          difficulty: 'medium',
          topic: undefined,
        }));
        setQuestions(shuffleArray(mapped));
      }
    } else {
      setQuestions(shuffleArray(qbQuestions));
    }

    setCurrentIndex(0);
    setResults([]);
    setConsecutiveCorrect(0);
    setConsecutiveWrong(0);
    setState('question');
    setLoading(false);
  };

  const shuffleArray = <T,>(arr: T[]): T[] => {
    const shuffled = [...arr];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  };

  const submitAnswer = () => {
    const q = questions[currentIndex];
    const isCorrect = selectedAnswer.toLowerCase() === q.correct_answer.toLowerCase();

    setResults(prev => [...prev, { correct: isCorrect, question: q, answer: selectedAnswer }]);

    if (isCorrect) {
      setXpPopup({ show: true, amount: q.marks * 10 });
      setConsecutiveCorrect(prev => prev + 1);
      setConsecutiveWrong(0);
      // Increase difficulty after 3 correct in a row
      if (consecutiveCorrect + 1 >= 3) {
        if (currentDifficulty === 'easy') setCurrentDifficulty('medium');
        else if (currentDifficulty === 'medium') setCurrentDifficulty('hard');
      }
    } else {
      setConsecutiveWrong(prev => prev + 1);
      setConsecutiveCorrect(0);
      // Decrease difficulty after 2 wrong in a row
      if (consecutiveWrong + 1 >= 2) {
        if (currentDifficulty === 'hard') setCurrentDifficulty('medium');
        else if (currentDifficulty === 'medium') setCurrentDifficulty('easy');
      }
    }

    setState('feedback');
  };

  const nextQuestion = () => {
    if (currentIndex + 1 >= questions.length || results.length >= 15) {
      setState('summary');
      updateStreaks();
    } else {
      setCurrentIndex(prev => prev + 1);
      setSelectedAnswer('');
      setState('question');
    }
  };

  const updateStreaks = async () => {
    if (!user) return;
    const { data: student } = await supabase.from('students').select('id').eq('student_user_id', user.id).maybeSingle();
    if (!student) return;

    const correctCount = results.filter(r => r.correct).length;
    const xpEarned = correctCount * 10 + (results.length >= 10 ? 20 : 0);

    const { awardXP } = await import('@/lib/xpManager');
    await awardXP(student.id, xpEarned, 'practice_correct', { total_tests_taken_increment: 1 });
  };

  const currentQ = questions[currentIndex];
  const correctCount = results.filter(r => r.correct).length;
  const totalAttempted = results.length;

  if (loading && batches.length === 0) {
    return <DashboardLayout><Skeleton className="h-64 rounded-xl" /></DashboardLayout>;
  }

  return (
    <DashboardLayout>
      <XPCelebration xp={xpPopup.amount} show={xpPopup.show} onComplete={() => setXpPopup({ show: false, amount: 0 })} />
      <div className="space-y-4 max-w-3xl mx-auto">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Brain className="h-6 w-6 text-primary" /> Adaptive Practice
        </h1>

        {state === 'setup' && (
          <Card>
            <CardHeader>
              <CardTitle>Start Practice Session</CardTitle>
              <CardDescription>Questions adapt to your level — get better, questions get harder!</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {batches.length > 1 && (
                <Select value={selectedBatchId} onValueChange={setSelectedBatchId}>
                  <SelectTrigger><SelectValue placeholder="Select batch" /></SelectTrigger>
                  <SelectContent>
                    {batches.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              )}
              <div>
                <p className="text-sm text-muted-foreground mb-2">Starting difficulty:</p>
                <div className="flex gap-2">
                  {['easy', 'medium', 'hard'].map(d => (
                    <Button
                      key={d}
                      variant={currentDifficulty === d ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setCurrentDifficulty(d)}
                      className="capitalize"
                    >
                      {d}
                    </Button>
                  ))}
                </div>
              </div>
              <Button onClick={startPractice} className="w-full" size="lg">
                <Play className="h-4 w-4 mr-2" /> Start Practice
              </Button>
            </CardContent>
          </Card>
        )}

        {state === 'question' && currentQ && (
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Question {currentIndex + 1}</CardTitle>
                <div className="flex gap-2">
                  <Badge variant="outline" className="capitalize">{currentDifficulty}</Badge>
                  {currentQ.topic && <Badge variant="secondary">{currentQ.topic}</Badge>}
                  <Badge>{currentQ.marks} mark{currentQ.marks > 1 ? 's' : ''}</Badge>
                </div>
              </div>
              <Progress value={(currentIndex / Math.min(questions.length, 15)) * 100} className="h-2 mt-2" />
            </CardHeader>
            <CardContent className="space-y-4">
              <RichContent text={currentQ.question_text} className="text-base" />

              {currentQ.options && (
                <div className="space-y-2">
                  {(currentQ.options as any[]).map((o: any) => (
                    <button
                      key={o.label}
                      onClick={() => setSelectedAnswer(o.label)}
                      className={`w-full text-left p-3 rounded-lg border transition-colors ${
                        selectedAnswer === o.label
                          ? 'border-primary bg-primary/5 ring-2 ring-primary/20'
                          : 'border-border hover:bg-muted/50'
                      }`}
                    >
                      <RichContent text={`${o.label}. ${o.text}`} className="text-sm" />
                    </button>
                  ))}
                </div>
              )}

              <Button onClick={submitAnswer} disabled={!selectedAnswer} className="w-full">
                Submit Answer <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
            </CardContent>
          </Card>
        )}

        {state === 'feedback' && currentQ && (
          <Card>
            <CardContent className="py-6 space-y-4">
              {results[results.length - 1]?.correct ? (
                <div className="text-center">
                  <CheckCircle className="h-12 w-12 text-green-600 mx-auto mb-2" />
                  <p className="text-lg font-bold text-green-600">Correct! +{currentQ.marks * 10} XP</p>
                </div>
              ) : (
                <div className="text-center">
                  <XCircle className="h-12 w-12 text-destructive mx-auto mb-2" />
                  <p className="text-lg font-bold text-destructive">Incorrect</p>
                  <p className="text-sm text-muted-foreground mt-1">Correct answer: <strong>{currentQ.correct_answer}</strong></p>
                </div>
              )}

              <div className="flex items-center justify-center gap-4 text-sm text-muted-foreground">
                <span>Score: {correctCount}/{totalAttempted}</span>
                <span>Difficulty: <span className="capitalize font-medium">{currentDifficulty}</span></span>
              </div>

              <Button onClick={nextQuestion} className="w-full">
                {currentIndex + 1 >= questions.length || results.length >= 15 ? 'View Summary' : 'Next Question'} <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
            </CardContent>
          </Card>
        )}

        {state === 'summary' && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Target className="h-5 w-5 text-primary" /> Practice Complete!
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-4 rounded-lg bg-muted">
                  <p className="text-2xl font-bold">{correctCount}/{totalAttempted}</p>
                  <p className="text-xs text-muted-foreground">Correct</p>
                </div>
                <div className="p-4 rounded-lg bg-muted">
                  <p className="text-2xl font-bold">{totalAttempted > 0 ? Math.round((correctCount / totalAttempted) * 100) : 0}%</p>
                  <p className="text-xs text-muted-foreground">Accuracy</p>
                </div>
                <div className="p-4 rounded-lg bg-muted">
                  <p className="text-2xl font-bold flex items-center justify-center gap-1"><Zap className="h-4 w-4 text-yellow-500" /> {correctCount * 10 + (totalAttempted >= 10 ? 20 : 0)}</p>
                  <p className="text-xs text-muted-foreground">XP Earned</p>
                </div>
              </div>

              <div className="space-y-2">
                {results.map((r, i) => (
                  <div key={i} className={`flex items-center gap-3 p-2.5 rounded-lg ${r.correct ? 'bg-green-50 dark:bg-green-900/10' : 'bg-red-50 dark:bg-red-900/10'}`}>
                    {r.correct ? <CheckCircle className="h-4 w-4 text-green-600 shrink-0" /> : <XCircle className="h-4 w-4 text-destructive shrink-0" />}
                    <p className="text-sm truncate flex-1">{r.question.question_text.slice(0, 80)}...</p>
                    {!r.correct && <span className="text-xs text-muted-foreground shrink-0">Ans: {r.question.correct_answer}</span>}
                  </div>
                ))}
              </div>

              <Button onClick={() => { setState('setup'); setQuestions([]); setResults([]); }} className="w-full" variant="outline">
                <RotateCcw className="h-4 w-4 mr-2" /> Practice Again
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
}
