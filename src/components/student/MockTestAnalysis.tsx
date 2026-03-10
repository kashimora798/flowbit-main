import { useState, useEffect, useMemo } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { RichContent, markdownToHtml } from '@/components/RichContent';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { CheckCircle, XCircle, MinusCircle, Brain, Loader2, BarChart3, Target, TrendingUp } from 'lucide-react';

interface MockTestAnalysisProps {
  open: boolean;
  onClose: () => void;
  attempt: any;
  mockTest: any;
  studentName?: string;
  onAnalysisSaved?: (attemptId: string, analysis: string) => void;
}

type QuestionFilter = 'all' | 'correct' | 'incorrect' | 'skipped';

export default function MockTestAnalysis({ open, onClose, attempt, mockTest, studentName, onAnalysisSaved }: MockTestAnalysisProps) {
  const [questions, setQuestions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [aiAnalysis, setAiAnalysis] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [filter, setFilter] = useState<QuestionFilter>('all');

  // Reset state when dialog opens with new attempt
  useEffect(() => {
    if (open && mockTest?.id) {
      setFilter('all');
      setAiAnalysis(attempt?.ai_analysis || null);
      loadQuestions();
    }
  }, [open, mockTest?.id, attempt?.id]);

  const loadQuestions = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('mock_test_questions')
      .select('*')
      .eq('mock_test_id', mockTest.id)
      .order('display_order');
    setQuestions(data || []);
    setLoading(false);

    // Only trigger AI analysis if not cached in DB AND not already loaded locally
    if (!attempt?.ai_analysis && data?.length) {
      generateAIAnalysis(data);
    }
  };

  const generateAIAnalysis = async (qs: any[]) => {
    // Double-check: don't call if we already have analysis in state
    if (aiAnalysis) return;

    setAiLoading(true);
    try {
      const answers = (attempt.answers || {}) as Record<string, string>;
      const { data, error } = await supabase.functions.invoke('analyze-exam-result', {
        body: {
          questions: qs.map(q => ({
            id: q.id,
            question_text: q.question_text,
            correct_answer: q.correct_answer,
            marks: q.marks,
            question_type: q.question_type,
          })),
          answers,
          score: attempt.total_score,
          totalMarks: mockTest.total_marks,
          examName: mockTest.title,
          studentName: studentName || 'Student',
        },
      });

      if (error) throw error;

      const analysis = data?.analysis || 'Analysis could not be generated.';
      setAiAnalysis(analysis);

      // Cache in DB so it's never called again for this attempt
      await supabase
        .from('mock_test_attempts')
        .update({ ai_analysis: analysis } as any)
        .eq('id', attempt.id);

      // Notify parent to update its state so reopening shows cached analysis
      onAnalysisSaved?.(attempt.id, analysis);
    } catch (e: any) {
      console.error('AI analysis error:', e);
      toast.error('Could not generate AI analysis');
    } finally {
      setAiLoading(false);
    }
  };

  const answers = (attempt?.answers || {}) as Record<string, string>;

  const stats = useMemo(() => questions.reduce(
    (acc, q) => {
      const studentAns = answers[q.id];
      if (!studentAns) acc.skipped++;
      else if (studentAns.toLowerCase() === q.correct_answer.toLowerCase()) acc.correct++;
      else acc.incorrect++;
      return acc;
    },
    { correct: 0, incorrect: 0, skipped: 0 }
  ), [questions, answers]);

  const filteredQuestions = useMemo(() => {
    if (filter === 'all') return questions;
    return questions.filter(q => {
      const studentAns = answers[q.id];
      if (filter === 'skipped') return !studentAns;
      if (filter === 'correct') return studentAns && studentAns.toLowerCase() === q.correct_answer.toLowerCase();
      if (filter === 'incorrect') return studentAns && studentAns.toLowerCase() !== q.correct_answer.toLowerCase();
      return true;
    });
  }, [questions, answers, filter]);

  const percentage = mockTest?.total_marks ? Math.round((attempt?.total_score / mockTest.total_marks) * 100) : 0;

  return (
    <Dialog open={open} onOpenChange={() => onClose()}>
      <DialogContent className="max-w-3xl max-h-[90vh] p-0">
        <DialogHeader className="p-6 pb-0">
          <DialogTitle className="text-xl">{mockTest?.title} — Detailed Analysis</DialogTitle>
        </DialogHeader>
        <ScrollArea className="max-h-[calc(90vh-80px)] px-6 pb-6">
          {loading ? (
            <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin" /></div>
          ) : (
            <div className="space-y-6 mt-4">
              {/* Score Summary */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <Card>
                  <CardContent className="p-4 text-center">
                    <BarChart3 className="h-5 w-5 mx-auto mb-1 text-primary" />
                    <p className="text-2xl font-bold">{attempt?.total_score}/{mockTest?.total_marks}</p>
                    <p className="text-xs text-muted-foreground">Score</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4 text-center">
                    <Target className="h-5 w-5 mx-auto mb-1 text-primary" />
                    <p className="text-2xl font-bold">{percentage}%</p>
                    <p className="text-xs text-muted-foreground">Percentage</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4 text-center">
                    <TrendingUp className="h-5 w-5 mx-auto mb-1 text-primary" />
                    <p className="text-2xl font-bold">{questions.length}</p>
                    <p className="text-xs text-muted-foreground">Questions</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4 text-center">
                    <p className="text-xs text-muted-foreground mb-1">Submitted</p>
                    <p className="text-sm font-medium">
                      {attempt?.submitted_at ? new Date(attempt.submitted_at).toLocaleString() : '—'}
                    </p>
                  </CardContent>
                </Card>
              </div>

              {/* Filter Buttons */}
              <div className="flex gap-2 flex-wrap">
                <Button
                  variant={filter === 'all' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setFilter('all')}
                >
                  All ({questions.length})
                </Button>
                <Button
                  variant={filter === 'correct' ? 'default' : 'outline'}
                  size="sm"
                  className={filter === 'correct' ? '' : 'border-green-300 text-green-700 hover:bg-green-50 dark:border-green-700 dark:text-green-400 dark:hover:bg-green-900/20'}
                  onClick={() => setFilter('correct')}
                >
                  <CheckCircle className="h-3.5 w-3.5 mr-1" /> Correct ({stats.correct})
                </Button>
                <Button
                  variant={filter === 'incorrect' ? 'default' : 'outline'}
                  size="sm"
                  className={filter === 'incorrect' ? '' : 'border-red-300 text-red-700 hover:bg-red-50 dark:border-red-700 dark:text-red-400 dark:hover:bg-red-900/20'}
                  onClick={() => setFilter('incorrect')}
                >
                  <XCircle className="h-3.5 w-3.5 mr-1" /> Incorrect ({stats.incorrect})
                </Button>
                <Button
                  variant={filter === 'skipped' ? 'default' : 'outline'}
                  size="sm"
                  className={filter === 'skipped' ? '' : 'border-yellow-300 text-yellow-700 hover:bg-yellow-50 dark:border-yellow-700 dark:text-yellow-400 dark:hover:bg-yellow-900/20'}
                  onClick={() => setFilter('skipped')}
                >
                  <MinusCircle className="h-3.5 w-3.5 mr-1" /> Skipped ({stats.skipped})
                </Button>
              </div>

              <Progress value={percentage} className="h-3" />

              <Separator />

              {/* Question-wise Breakdown */}
              <div>
                <h3 className="font-semibold text-lg mb-3">
                  Question-wise Breakdown
                  {filter !== 'all' && <span className="text-sm font-normal text-muted-foreground ml-2">({filteredQuestions.length} shown)</span>}
                </h3>
                {filteredQuestions.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-6">No questions match this filter.</p>
                ) : (
                  <div className="space-y-3">
                    {filteredQuestions.map((q) => {
                      const originalIndex = questions.indexOf(q);
                      const studentAns = answers[q.id];
                      const isCorrect = studentAns && studentAns.toLowerCase() === q.correct_answer.toLowerCase();
                      const isSkipped = !studentAns;

                      return (
                        <Card key={q.id} className={`border-l-4 ${isSkipped ? 'border-l-yellow-400' : isCorrect ? 'border-l-green-500' : 'border-l-red-500'}`}>
                          <CardContent className="p-4">
                            <div className="flex justify-between items-start mb-2">
                              <span className="text-sm font-medium text-muted-foreground">Q{originalIndex + 1} • {q.marks} mark{q.marks > 1 ? 's' : ''}</span>
                              {isSkipped ? (
                                <Badge className="bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400">Skipped</Badge>
                              ) : isCorrect ? (
                                <Badge className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400">Correct</Badge>
                              ) : (
                                <Badge className="bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400">Incorrect</Badge>
                              )}
                            </div>
                            <RichContent text={q.question_text} className="mb-3" />

                            {q.options && (
                              <div className="space-y-1 mb-3">
                                {(q.options as any[]).map((o: any) => {
                                  const isThisCorrect = o.label === q.correct_answer;
                                  const isThisSelected = o.label === studentAns;
                                  return (
                                    <div
                                      key={o.label}
                                      className={`text-sm px-3 py-1.5 rounded ${
                                        isThisCorrect
                                          ? 'bg-green-50 dark:bg-green-900/20 text-green-800 dark:text-green-300 font-medium'
                                          : isThisSelected
                                          ? 'bg-red-50 dark:bg-red-900/20 text-red-800 dark:text-red-300'
                                          : 'text-muted-foreground'
                                      }`}
                                    >
                                      <RichContent text={`${o.label}. ${o.text}`} />
                                      {isThisCorrect && <span className="ml-1 text-green-600">✓</span>}
                                      {isThisSelected && !isThisCorrect && <span className="ml-1 text-red-600">✗</span>}
                                    </div>
                                  );
                                })}
                              </div>
                            )}

                            {!q.options && (
                              <div className="text-sm space-y-1">
                                <p><span className="text-muted-foreground">Your answer:</span> {studentAns || '—'}</p>
                                <p><span className="text-muted-foreground">Correct answer:</span> <span className="text-green-700 dark:text-green-400 font-medium">{q.correct_answer}</span></p>
                              </div>
                            )}
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>
                )}
              </div>

              <Separator />

              {/* AI Analysis */}
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <Brain className="h-5 w-5 text-primary" />
                  <h3 className="font-semibold text-lg">AI Analysis</h3>
                </div>
                {aiLoading ? (
                  <Card>
                    <CardContent className="p-6 text-center">
                      <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2" />
                      <p className="text-sm text-muted-foreground">Generating personalized analysis...</p>
                    </CardContent>
                  </Card>
                ) : aiAnalysis ? (
                  <Card>
                    <CardContent className="p-4">
                      <div
                        className="prose prose-sm max-w-none dark:prose-invert"
                        dangerouslySetInnerHTML={{ __html: markdownToHtml(aiAnalysis) }}
                      />
                    </CardContent>
                  </Card>
                ) : (
                  <Card>
                    <CardContent className="p-6 text-center">
                      <p className="text-sm text-muted-foreground mb-3">AI analysis not available</p>
                      <Button variant="outline" size="sm" onClick={() => generateAIAnalysis(questions)}>
                        <Brain className="h-4 w-4 mr-1" /> Generate Analysis
                      </Button>
                    </CardContent>
                  </Card>
                )}
              </div>
            </div>
          )}
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
