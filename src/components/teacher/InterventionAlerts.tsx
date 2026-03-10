import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { AlertTriangle, TrendingDown, HelpCircle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Skeleton } from '@/components/ui/skeleton';

interface StrugglStudent {
  studentId: string;
  studentName: string;
  failCount: number;
  batchName: string;
}

interface HardQuestion {
  questionText: string;
  failRate: number;
  examName: string;
  topic: string | null;
}

interface Props {
  batchIds: string[];
}

export function InterventionAlerts({ batchIds }: Props) {
  const [struggling, setStruggling] = useState<StrugglStudent[]>([]);
  const [hardQuestions, setHardQuestions] = useState<HardQuestion[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (batchIds.length === 0) { setLoading(false); return; }
    fetchInterventions();
  }, [batchIds]);

  async function fetchInterventions() {
    setLoading(true);
    try {
      // Get exams for teacher's batches
      const { data: exams } = await supabase
        .from('online_exams')
        .select('id, batch_id, batches(name)')
        .in('batch_id', batchIds)
        .eq('is_published', true)
        .order('created_at', { ascending: false })
        .limit(20);

      if (!exams || exams.length === 0) { setLoading(false); return; }
      const examIds = exams.map(e => e.id);
      const examMap = Object.fromEntries(exams.map(e => [e.id, e]));

      // Get attempts
      const { data: attempts } = await supabase
        .from('exam_attempts')
        .select('student_id, online_exam_id, auto_score, total_marks_obtained, answers')
        .in('online_exam_id', examIds)
        .eq('is_submitted', true);

      if (!attempts || attempts.length === 0) { setLoading(false); return; }

      // Get student names
      const studentIds = [...new Set(attempts.map(a => a.student_id))];
      const { data: students } = await supabase
        .from('students')
        .select('id, name')
        .in('id', studentIds);
      const studentMap = Object.fromEntries((students || []).map(s => [s.id, s.name]));

      // Get exam questions for total marks and failure analysis
      const { data: questions } = await supabase
        .from('exam_questions')
        .select('id, online_exam_id, marks, correct_answer, question_text, topic')
        .in('online_exam_id', examIds);

      // Calculate total marks per exam
      const examTotalMarks: Record<string, number> = {};
      (questions || []).forEach(q => {
        examTotalMarks[q.online_exam_id] = (examTotalMarks[q.online_exam_id] || 0) + q.marks;
      });

      // Find struggling students: score < 40% in 3+ exams
      const studentExamScores: Record<string, { fails: number; batchName: string }> = {};
      attempts.forEach(a => {
        const total = examTotalMarks[a.online_exam_id] || 100;
        const score = (a.total_marks_obtained || a.auto_score || 0);
        const pct = (score / total) * 100;
        if (!studentExamScores[a.student_id]) {
          const exam = examMap[a.online_exam_id];
          studentExamScores[a.student_id] = { fails: 0, batchName: (exam?.batches as any)?.name || '' };
        }
        if (pct < 40) studentExamScores[a.student_id].fails++;
      });

      const strugglingStudents: StrugglStudent[] = Object.entries(studentExamScores)
        .filter(([_, v]) => v.fails >= 3)
        .map(([sid, v]) => ({
          studentId: sid,
          studentName: studentMap[sid] || 'Unknown',
          failCount: v.fails,
          batchName: v.batchName,
        }))
        .sort((a, b) => b.failCount - a.failCount)
        .slice(0, 10);

      // Find questions with >60% failure rate
      const questionStats: Record<string, { total: number; wrong: number; text: string; examId: string; topic: string | null }> = {};
      (questions || []).forEach(q => {
        questionStats[q.id] = { total: 0, wrong: 0, text: q.question_text, examId: q.online_exam_id, topic: q.topic };
      });

      attempts.forEach(a => {
        const answers = a.answers as Record<string, string> | null;
        if (!answers) return;
        Object.entries(answers).forEach(([qId, ans]) => {
          if (questionStats[qId]) {
            questionStats[qId].total++;
            const q = (questions || []).find(qq => qq.id === qId);
            if (q && ans !== q.correct_answer) questionStats[qId].wrong++;
          }
        });
      });

      const hardQs: HardQuestion[] = Object.values(questionStats)
        .filter(s => s.total >= 3 && (s.wrong / s.total) > 0.6)
        .map(s => ({
          questionText: s.text.slice(0, 100) + (s.text.length > 100 ? '...' : ''),
          failRate: Math.round((s.wrong / s.total) * 100),
          examName: '',
          topic: s.topic,
        }))
        .sort((a, b) => b.failRate - a.failRate)
        .slice(0, 8);

      setStruggling(strugglingStudents);
      setHardQuestions(hardQs);
    } catch (e) {
      console.error('Intervention fetch error:', e);
    } finally {
      setLoading(false);
    }
  }

  if (loading) return <Skeleton className="h-48 rounded-xl" />;
  if (struggling.length === 0 && hardQuestions.length === 0) return null;

  return (
    <Card className="border-destructive/30">
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2 text-destructive">
          <AlertTriangle className="h-5 w-5" /> Intervention Alerts
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {struggling.length > 0 && (
          <div>
            <h4 className="text-sm font-semibold flex items-center gap-1.5 mb-2">
              <TrendingDown className="h-4 w-4" /> Struggling Students (scored &lt;40% in 3+ tests)
            </h4>
            <div className="space-y-2">
              {struggling.map(s => (
                <div key={s.studentId} className="flex items-center justify-between p-2 rounded-lg bg-destructive/5">
                  <div>
                    <span className="font-medium text-sm">{s.studentName}</span>
                    <span className="text-xs text-muted-foreground ml-2">{s.batchName}</span>
                  </div>
                  <Badge variant="destructive" className="text-xs">
                    {s.failCount} low scores
                  </Badge>
                </div>
              ))}
            </div>
          </div>
        )}
        {hardQuestions.length > 0 && (
          <div>
            <h4 className="text-sm font-semibold flex items-center gap-1.5 mb-2">
              <HelpCircle className="h-4 w-4" /> High Failure Questions (&gt;60% got wrong)
            </h4>
            <div className="space-y-2">
              {hardQuestions.map((q, i) => (
                <div key={i} className="flex items-center justify-between p-2 rounded-lg bg-muted/50">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm truncate">{q.questionText}</p>
                    {q.topic && <span className="text-xs text-muted-foreground">{q.topic}</span>}
                  </div>
                  <Badge variant="outline" className="text-xs text-destructive ml-2 shrink-0">
                    {q.failRate}% failed
                  </Badge>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
