import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { DashboardLayout } from '@/components/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Loader2, ArrowLeft, CheckCircle, XCircle, MinusCircle, Brain } from 'lucide-react';
import { RichContent, markdownToHtml } from '@/components/RichContent';

export default function StudentExamResults() {
  const { examId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState<any>(null);
  const [questions, setQuestions] = useState<any[]>([]);
  const [totalMarks, setTotalMarks] = useState(0);

  useEffect(() => { fetchResults(); }, [examId]);

  const fetchResults = async () => {
    setLoading(true);
    // Get student
    const { data: student } = await supabase
      .from('students')
      .select('id')
      .eq('student_user_id', user?.id || '')
      .single();

    if (!student || !examId) { setLoading(false); return; }

    // Get attempt
    const { data: attemptData } = await supabase
      .from('exam_attempts')
      .select('*')
      .eq('online_exam_id', examId)
      .eq('student_id', student.id)
      .eq('is_submitted', true)
      .single();

    // Get questions with correct answers (only if results released)
    const { data: exam } = await supabase
      .from('online_exams')
      .select('results_released')
      .eq('id', examId)
      .single();

    if (exam?.results_released) {
      const { data: qData } = await supabase
        .from('exam_questions')
        .select('*')
        .eq('online_exam_id', examId)
        .order('display_order');
      setQuestions(qData || []);
      setTotalMarks((qData || []).reduce((s: number, q: any) => s + q.marks, 0));
    }

    setAttempt(attemptData);
    setLoading(false);
  };

  if (loading) {
    return <DashboardLayout><div className="flex items-center justify-center py-12"><Loader2 className="h-8 w-8 animate-spin" /></div></DashboardLayout>;
  }

  if (!attempt) {
    return (
      <DashboardLayout>
        <div className="text-center py-12">
          <p className="text-muted-foreground">No results found for this exam.</p>
          <Button variant="outline" className="mt-4" onClick={() => navigate('/student/online-exams')}>
            <ArrowLeft className="h-4 w-4 mr-2" />Back to Exams
          </Button>
        </div>
      </DashboardLayout>
    );
  }

  const percentage = totalMarks > 0 ? Math.round((attempt.total_marks_obtained / totalMarks) * 100) : 0;
  const answers = attempt.answers || {};

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="sm" onClick={() => navigate('/student/online-exams')}>
            <ArrowLeft className="h-4 w-4 mr-1" />Back
          </Button>
          <div>
            <h1 className="text-2xl font-bold">Exam Results</h1>
            <p className="text-muted-foreground">Detailed performance analysis</p>
          </div>
        </div>

        {/* Score card */}
        <Card>
          <CardContent className="py-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Your Score</p>
                <p className="text-4xl font-bold">{attempt.total_marks_obtained}<span className="text-lg text-muted-foreground">/{totalMarks}</span></p>
              </div>
              <div className={`text-5xl font-bold ${percentage >= 70 ? 'text-green-600' : percentage >= 40 ? 'text-yellow-600' : 'text-red-600'}`}>
                {percentage}%
              </div>
            </div>
            <div className="flex gap-4 mt-4 text-sm text-muted-foreground">
              <span>Tab switches: {attempt.tab_switch_count}</span>
              {attempt.submitted_at && <span>Submitted: {new Date(attempt.submitted_at).toLocaleString()}</span>}
            </div>
          </CardContent>
        </Card>

        {/* AI Analysis */}
        {attempt.ai_analysis && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Brain className="h-5 w-5 text-primary" />AI Performance Analysis</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="prose prose-sm max-w-none dark:prose-invert" dangerouslySetInnerHTML={{ __html: markdownToHtml(attempt.ai_analysis) }} />
            </CardContent>
          </Card>
        )}

        {/* Question-wise breakdown */}
        {questions.length > 0 && (
          <Card>
            <CardHeader><CardTitle>Question-wise Breakdown</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              {questions.map((q: any, idx: number) => {
                const studentAnswer = answers[q.id];
                const isCorrect = studentAnswer?.toLowerCase() === q.correct_answer?.toLowerCase();
                const isSkipped = !studentAnswer;

                return (
                  <div key={q.id} className="p-4 border rounded-lg">
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className="font-medium">Q{idx + 1}.</span>
                        {isSkipped ? (
                          <Badge variant="secondary"><MinusCircle className="h-3 w-3 mr-1" />Skipped</Badge>
                        ) : isCorrect ? (
                          <Badge className="bg-green-100 text-green-700"><CheckCircle className="h-3 w-3 mr-1" />Correct</Badge>
                        ) : (
                          <Badge variant="destructive"><XCircle className="h-3 w-3 mr-1" />Incorrect</Badge>
                        )}
                      </div>
                      <span className="text-sm text-muted-foreground">{isCorrect ? q.marks : 0}/{q.marks} marks</span>
                    </div>
                    <RichContent text={q.question_text} className="text-sm mb-2" />
                    <div className="text-sm space-y-1">
                      {!isSkipped && !isCorrect && (
                        <p className="text-red-600">Your answer: {formatAnswer(studentAnswer, q)}</p>
                      )}
                      <p className="text-green-600">Correct answer: {formatAnswer(q.correct_answer, q)}</p>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
}

function formatAnswer(answer: string, question: any) {
  if (!answer) return 'Not attempted';
  if (question.options) {
    const opt = question.options.find((o: any) => o.label === answer);
    return opt ? `${opt.label}. ${opt.text}` : answer;
  }
  return answer;
}

