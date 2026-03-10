import { useState } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart';
import {
  CalendarCheck, FileText, IndianRupee, BookOpen, TrendingUp, Target,
  Trophy, Flame, AlertTriangle, Clock, Award, BarChart3, Activity, Zap, CheckCircle2, XCircle, ChevronRight
} from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, BarChart, Bar,
  ResponsiveContainer, Cell
} from 'recharts';
import TopicAnalytics from '@/components/student/TopicAnalytics';
import BatchLeaderboard from '@/components/student/BatchLeaderboard';

// ─── Types ───────────────────────────────────────────────────────────────────
interface AnalyticsData {
  student: any;
  attendance: { present: number; total: number; streak: number; monthly: { month: string; pct: number }[] };
  scores: { all: any[]; avgPct: number; subjectAvg: { subject: string; avg: number }[] };
  fees: { paid: number; pending: number; nextDue: { amount: number; date: string } | null };
  lmsProgress: { overall: { completed: number; total: number }; bySubject: { subject: string; completed: number; total: number }[] };
  performanceTrend: { date: string; pct: number; label: string }[];
  leaderboard: { examName: string; rank: number; totalStudents: number; score: number; totalMarks: number }[];
  mistakes: { topic: string; count: number; exams: number; questionText: string; correctAnswer: string; studentAnswer: string; options: any; }[];
  topicScores: { topic: string; score: number; total: number; pct: number }[];
  streakData: { currentStreak: number; longestStreak: number; xp: number } | null;
  batchIds: string[];
  upcomingExams: { id: string; name: string; startTime: string; duration: number }[];
  recentActivity: { type: string; title: string; detail: string; date: string }[];
}

// ─── Fetch ───────────────────────────────────────────────────────────────────
async function fetchStudentAnalytics(userId: string): Promise<AnalyticsData | null> {
  const { data: student } = await supabase.from('students').select('*').eq('student_user_id', userId).maybeSingle();
  if (!student) return null;

  const [attRes, scoresRes, installRes, batchStudentsRes, examAttemptsRes, lmsProgressRes] = await Promise.all([
    supabase.from('attendance').select('status, date').eq('student_id', student.id).order('date', { ascending: true }),
    supabase.from('test_scores').select('*, tests(name, total_marks, date, subject)').eq('student_id', student.id).order('created_at', { ascending: false }),
    supabase.from('fee_installments').select('amount, status, due_date').eq('student_id', student.id).order('due_date', { ascending: true }),
    supabase.from('batch_students').select('batch_id').eq('student_id', student.id),
    supabase.from('exam_attempts').select('*, online_exams(id, batch_id, duration_minutes, start_time, test_id)').eq('student_id', student.id).eq('is_submitted', true),
    supabase.from('lms_progress').select('*, lms_content(id, title, chapter_id, lms_chapters(subject_id, subjects(name)))').eq('student_id', student.id),
  ]);

  const att = attRes.data || [];
  const scores = scoresRes.data || [];
  const installments = installRes.data || [];
  const batchIds = (batchStudentsRes.data || []).map(b => b.batch_id);
  const examAttempts = (examAttemptsRes.data || []) as any[];

  // ── Attendance ──
  const present = att.filter(a => a.status === 'present').length;
  let streak = 0;
  for (let i = att.length - 1; i >= 0; i--) {
    if (att[i].status === 'present') streak++;
    else break;
  }
  const monthlyMap: Record<string, { p: number; t: number }> = {};
  att.forEach(a => {
    const m = a.date.substring(0, 7);
    if (!monthlyMap[m]) monthlyMap[m] = { p: 0, t: 0 };
    monthlyMap[m].t++;
    if (a.status === 'present') monthlyMap[m].p++;
  });
  const monthly = Object.entries(monthlyMap).slice(-6).map(([month, v]) => ({
    month: new Date(month + '-01').toLocaleDateString('en', { month: 'short' }),
    pct: v.t > 0 ? Math.round((v.p / v.t) * 100) : 0,
  }));

  // ── Fees ──
  const paid = installments.filter(i => i.status === 'paid').reduce((s, i) => s + Number(i.amount), 0);
  const pending = installments.filter(i => i.status !== 'paid').reduce((s, i) => s + Number(i.amount), 0);
  const nextDueInstall = installments.find(i => i.status !== 'paid');
  const nextDue = nextDueInstall ? { amount: Number(nextDueInstall.amount), date: nextDueInstall.due_date } : null;

  // ── Scores & Subject Analysis ──
  const subjectMap: Record<string, { total: number; sum: number }> = {};
  const trend: { date: string; pct: number; label: string }[] = [];

  scores.forEach((s: any) => {
    const subj = s.tests?.subject || 'Unknown';
    if (!subjectMap[subj]) subjectMap[subj] = { total: 0, sum: 0 };
    subjectMap[subj].total++;
    const pct = s.tests?.total_marks > 0 ? (s.marks_obtained / s.tests.total_marks) * 100 : 0;
    subjectMap[subj].sum += pct;
    trend.push({ date: s.tests?.date || s.created_at.substring(0, 10), pct: Math.round(pct), label: s.tests?.name || 'Test' });
  });

  // Fetch exam question totals for accurate percentage calculation
  const examQuestionTotals: Record<string, number> = {};
  if (examAttempts.length > 0) {
    const onlineExamIds = [...new Set(examAttempts.map(ea => ea.online_exam_id))];
    const { data: eqData } = await supabase
      .from('exam_questions')
      .select('online_exam_id, marks')
      .in('online_exam_id', onlineExamIds);
    (eqData || []).forEach((q: any) => {
      examQuestionTotals[q.online_exam_id] = (examQuestionTotals[q.online_exam_id] || 0) + q.marks;
    });
  }

  examAttempts.forEach((ea: any) => {
    if (ea.total_marks_obtained != null) {
      const totalPossible = examQuestionTotals[ea.online_exam_id] || ea.total_marks_obtained || 1;
      const pct = totalPossible > 0 ? Math.round((ea.total_marks_obtained / totalPossible) * 100) : 0;
      trend.push({
        date: ea.submitted_at?.substring(0, 10) || ea.started_at.substring(0, 10),
        pct,
        label: 'Online Exam',
      });
    }
  });

  trend.sort((a, b) => a.date.localeCompare(b.date));

  const subjectAvg = Object.entries(subjectMap).map(([subject, v]) => ({
    subject,
    avg: Math.round(v.sum / v.total),
  })).sort((a, b) => a.avg - b.avg);

  const totalPct = scores.reduce((sum, s: any) => {
    return sum + (s.tests?.total_marks > 0 ? (s.marks_obtained / s.tests.total_marks) * 100 : 0);
  }, 0);
  const avgPct = scores.length > 0 ? Math.round(totalPct / scores.length) : 0;

  // ── Leaderboard ──
  const leaderboard: AnalyticsData['leaderboard'] = [];
  const examIds = [...new Set(examAttempts.map(ea => ea.online_exam_id))];
  if (examIds.length > 0) {
    const { data: allAttempts } = await supabase
      .from('exam_attempts')
      .select('student_id, online_exam_id, total_marks_obtained, online_exams(test_id, tests(name))')
      .in('online_exam_id', examIds)
      .eq('is_submitted', true)
      .order('total_marks_obtained', { ascending: false });

    const grouped: Record<string, any[]> = {};
    (allAttempts || []).forEach((a: any) => {
      if (!grouped[a.online_exam_id]) grouped[a.online_exam_id] = [];
      grouped[a.online_exam_id].push(a);
    });

    Object.entries(grouped).forEach(([examId, attempts]) => {
      const sorted = attempts.sort((a: any, b: any) => (b.total_marks_obtained || 0) - (a.total_marks_obtained || 0));
      const myIndex = sorted.findIndex((a: any) => a.student_id === student.id);
      if (myIndex >= 0) {
        const my = sorted[myIndex];
        // Use actual exam total from questions, not top student's score
        const examTotal = examQuestionTotals[examId] || 100;
        leaderboard.push({
          examName: my.online_exams?.tests?.name || 'Exam',
          rank: myIndex + 1,
          totalStudents: sorted.length,
          score: Number(my.total_marks_obtained || 0),
          totalMarks: examTotal,
        });
      }
    });
  }

  // ── Mistake Analysis & Topic Scores (Online Exams + Mock Tests) ──
  const mistakesList: AnalyticsData['mistakes'] = [];
  const topicScoreMap: Record<string, { score: number; total: number }> = {};
  const topicErrors: Record<string, { count: number; exams: Set<string>; questionText: string; correctAnswer: string; studentAnswer: string; options: any }> = {};
  
  // From online exam attempts
  if (examAttempts.length > 0) {
    const attemptExamIds = examAttempts.map(ea => ea.online_exam_id);
    const { data: questions } = await supabase
      .from('exam_questions')
      .select('id, online_exam_id, correct_answer, question_text, topic, marks, options')
      .in('online_exam_id', attemptExamIds);

    if (questions) {
      examAttempts.forEach((ea: any) => {
        const answers = ea.answers as Record<string, string> | null;
        if (!answers) return;
        const examQs = questions.filter(q => q.online_exam_id === ea.online_exam_id);
        examQs.forEach(q => {
          const studentAns = answers[q.id];
          const topicName = (q as any).topic || 'General';
          
          if (!topicScoreMap[topicName]) topicScoreMap[topicName] = { score: 0, total: 0 };
          topicScoreMap[topicName].total += q.marks;
          if (studentAns && studentAns.toLowerCase() === q.correct_answer.toLowerCase()) {
            topicScoreMap[topicName].score += q.marks;
          }
          
          if (studentAns && studentAns !== q.correct_answer) {
            const label = q.question_text.length > 50 ? q.question_text.substring(0, 50) + '…' : q.question_text;
            if (!topicErrors[label]) topicErrors[label] = { count: 0, exams: new Set(), questionText: q.question_text, correctAnswer: q.correct_answer, studentAnswer: studentAns, options: (q as any).options };
            topicErrors[label].count++;
            topicErrors[label].exams.add(ea.online_exam_id);
          }
        });
      });
    }
  }

  // From mock test attempts
  const { data: mockAttempts } = await supabase
    .from('mock_test_attempts')
    .select('id, mock_test_id, answers, total_score, submitted_at')
    .eq('student_id', student.id)
    .eq('is_submitted', true);

  if (mockAttempts && mockAttempts.length > 0) {
    const mockTestIds = [...new Set(mockAttempts.map(a => a.mock_test_id))];
    const { data: mockQuestions } = await supabase
      .from('mock_test_questions')
      .select('id, mock_test_id, correct_answer, question_text, topic, marks, options')
      .in('mock_test_id', mockTestIds);

    if (mockQuestions) {
      mockAttempts.forEach((ma: any) => {
        const answers = ma.answers as Record<string, string> | null;
        if (!answers) return;
        const mqs = mockQuestions.filter(q => q.mock_test_id === ma.mock_test_id);
        mqs.forEach(q => {
          const studentAns = answers[q.id];
          const topicName = (q as any).topic || 'General';

          if (!topicScoreMap[topicName]) topicScoreMap[topicName] = { score: 0, total: 0 };
          topicScoreMap[topicName].total += q.marks;
          if (studentAns && studentAns.toLowerCase() === q.correct_answer.toLowerCase()) {
            topicScoreMap[topicName].score += q.marks;
          }

          if (studentAns && studentAns !== q.correct_answer) {
            const label = q.question_text.length > 50 ? q.question_text.substring(0, 50) + '…' : q.question_text;
            if (!topicErrors[label]) topicErrors[label] = { count: 0, exams: new Set(), questionText: q.question_text, correctAnswer: q.correct_answer, studentAnswer: studentAns, options: (q as any).options };
            topicErrors[label].count++;
            topicErrors[label].exams.add(ma.mock_test_id);
          }
        });

        // Add mock test scores to performance trend
        if (ma.total_score != null) {
          const totalMarks = mqs.reduce((s, q) => s + q.marks, 0);
          const pct = totalMarks > 0 ? Math.round((ma.total_score / totalMarks) * 100) : 0;
          trend.push({
            date: ma.submitted_at?.substring(0, 10) || '',
            pct,
            label: 'Mock Test',
          });
        }
      });
    }
  }

  // Re-sort trend after adding mock test data
  trend.sort((a, b) => a.date.localeCompare(b.date));

  Object.entries(topicErrors)
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, 10)
    .forEach(([topic, v]) => mistakesList.push({ topic, count: v.count, exams: v.exams.size, questionText: v.questionText, correctAnswer: v.correctAnswer, studentAnswer: v.studentAnswer, options: v.options }));

  const topicScores: AnalyticsData['topicScores'] = Object.entries(topicScoreMap)
    .map(([topic, v]) => ({ topic, score: v.score, total: v.total, pct: v.total > 0 ? Math.round((v.score / v.total) * 100) : 0 }))
    .sort((a, b) => a.pct - b.pct);

  // ── Streak Data ──
  const { data: streakRow } = await supabase
    .from('student_streaks')
    .select('current_streak, longest_streak, xp_points')
    .eq('student_id', student.id)
    .maybeSingle();
  
  const streakData = streakRow ? {
    currentStreak: streakRow.current_streak,
    longestStreak: streakRow.longest_streak,
    xp: streakRow.xp_points,
  } : null;

  // ── LMS Progress ──
  let lmsOverall = { completed: 0, total: 0 };
  const lmsBySubject: Record<string, { completed: number; total: number }> = {};

  if (batchIds.length > 0) {
    const { data: chapters } = await supabase.from('lms_chapters').select('id, subject_id, subjects(name)').in('batch_id', batchIds);
    if (chapters && chapters.length > 0) {
      const { data: content } = await supabase.from('lms_content').select('id, chapter_id').in('chapter_id', chapters.map(c => c.id));
      const { data: progress } = await supabase.from('lms_progress').select('content_id, status').eq('student_id', student.id);

      const completedIds = new Set((progress || []).filter(p => p.status === 'completed').map(p => p.content_id));
      const chapterSubjectMap: Record<string, string> = {};
      chapters.forEach((ch: any) => { chapterSubjectMap[ch.id] = (ch.subjects as any)?.name || 'General'; });

      (content || []).forEach(c => {
        const subj = chapterSubjectMap[c.chapter_id] || 'General';
        if (!lmsBySubject[subj]) lmsBySubject[subj] = { completed: 0, total: 0 };
        lmsBySubject[subj].total++;
        lmsOverall.total++;
        if (completedIds.has(c.id)) {
          lmsBySubject[subj].completed++;
          lmsOverall.completed++;
        }
      });
    }
  }

  // ── Upcoming Exams ──
  const upcomingExams: AnalyticsData['upcomingExams'] = [];
  if (batchIds.length > 0) {
    const attemptedExamIds = new Set(examAttempts.map(ea => ea.online_exam_id));
    const { data: publishedExams } = await supabase
      .from('online_exams')
      .select('id, duration_minutes, start_time, test_id, tests(name)')
      .in('batch_id', batchIds)
      .eq('is_published', true);

    (publishedExams || []).forEach((e: any) => {
      if (!attemptedExamIds.has(e.id)) {
        upcomingExams.push({
          id: e.id,
          name: e.tests?.name || 'Online Exam',
          startTime: e.start_time || '',
          duration: e.duration_minutes,
        });
      }
    });
  }

  // ── Recent Activity ──
  const recentActivity: AnalyticsData['recentActivity'] = [];
  scores.slice(0, 5).forEach((s: any) => {
    recentActivity.push({
      type: 'test',
      title: s.tests?.name || 'Test',
      detail: `${s.marks_obtained}/${s.tests?.total_marks}`,
      date: s.tests?.date || s.created_at.substring(0, 10),
    });
  });
  const lmsData = lmsProgressRes.data || [];
  lmsData
    .filter((p: any) => p.status === 'completed')
    .sort((a: any, b: any) => (b.completed_at || b.updated_at).localeCompare(a.completed_at || a.updated_at))
    .slice(0, 5)
    .forEach((p: any) => {
      recentActivity.push({
        type: 'lms',
        title: (p.lms_content as any)?.title || 'Content',
        detail: 'Completed',
        date: (p.completed_at || p.updated_at).substring(0, 10),
      });
    });
  recentActivity.sort((a, b) => b.date.localeCompare(a.date));

  return {
    student,
    attendance: { present, total: att.length, streak, monthly },
    scores: { all: scores, avgPct, subjectAvg },
    fees: { paid, pending, nextDue },
    lmsProgress: { overall: lmsOverall, bySubject: Object.entries(lmsBySubject).map(([subject, v]) => ({ subject, ...v })) },
    performanceTrend: trend,
    leaderboard,
    mistakes: mistakesList,
    topicScores,
    streakData,
    batchIds,
    upcomingExams,
    recentActivity,
  };
}

// ─── Skeleton ────────────────────────────────────────────────────────────────
function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-8 w-64" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Skeleton className="h-72 rounded-xl" />
        <Skeleton className="h-72 rounded-xl" />
      </div>
      <Skeleton className="h-64 rounded-xl" />
    </div>
  );
}

// ─── Stat Card ───────────────────────────────────────────────────────────────
function StatCard({ icon: Icon, label, value, sub, color }: {
  icon: any; label: string; value: string | number; sub?: string; color?: string;
}) {
  return (
    <Card>
      <CardContent className="pt-5 pb-4 flex items-center gap-3">
        <div className={`p-2.5 rounded-lg ${color || 'bg-primary/10'}`}>
          <Icon className={`h-5 w-5 ${color ? 'text-primary-foreground' : 'text-primary'}`} />
        </div>
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground truncate">{label}</p>
          <p className="text-xl font-bold leading-tight">{value}</p>
          {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Attendance Color ────────────────────────────────────────────────────────
function attendanceColor(pct: number) {
  if (pct >= 85) return 'text-green-600';
  if (pct >= 70) return 'text-yellow-600';
  return 'text-destructive';
}

// ─── Main Component ──────────────────────────────────────────────────────────
export default function StudentDashboard() {
  const { t } = useLanguage();
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [selectedMistake, setSelectedMistake] = useState<AnalyticsData['mistakes'][0] | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['student-analytics', user?.id],
    queryFn: () => fetchStudentAnalytics(user!.id),
    enabled: !!user,
    staleTime: 5 * 60 * 1000,
  });

  if (isLoading || !data) {
    return <DashboardLayout><div className="space-y-6"><DashboardSkeleton /></div></DashboardLayout>;
  }

  const { student, attendance, scores, fees, lmsProgress, performanceTrend, leaderboard, mistakes, topicScores, streakData, batchIds, upcomingExams, recentActivity } = data;
  const attPct = attendance.total > 0 ? Math.round((attendance.present / attendance.total) * 100) : 0;
  const lmsPct = lmsProgress.overall.total > 0 ? Math.round((lmsProgress.overall.completed / lmsProgress.overall.total) * 100) : 0;

  const chartConfig = {
    pct: { label: 'Score %', color: 'hsl(var(--primary))' },
    avg: { label: 'Average', color: 'hsl(var(--primary))' },
    attendance: { label: 'Attendance', color: 'hsl(var(--primary))' },
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            {student.photo_url ? (
              <img src={student.photo_url} alt={student.name} className="h-14 w-14 rounded-full object-cover border-2 border-primary/20" />
            ) : (
              <div className="h-14 w-14 rounded-full bg-primary/10 flex items-center justify-center text-xl font-bold text-primary">
                {(student.name || profile?.full_name || '?').charAt(0).toUpperCase()}
              </div>
            )}
            <div>
              <h1 className="text-2xl font-bold">{t('dashboard.welcome')}, {profile?.full_name || ''}</h1>
              {student.roll_number && <p className="text-sm text-muted-foreground">Roll No: {student.roll_number}</p>}
            </div>
          </div>
          {attendance.streak > 0 && (
            <Badge variant="secondary" className="gap-1 text-sm">
              <Flame className="h-4 w-4 text-orange-500" /> {attendance.streak} day streak
            </Badge>
          )}
        </div>

        {/* ── Quick Stats ── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard icon={CalendarCheck} label="Attendance" value={`${attPct}%`} sub={`${attendance.present}/${attendance.total}`} />
          <StatCard icon={FileText} label="Tests Taken" value={scores.all.length} sub="total tests" />
          <StatCard icon={TrendingUp} label="Avg Score" value={`${scores.avgPct}%`} sub="across all tests" />
          <StatCard icon={IndianRupee} label="Fee Pending" value={`₹${fees.pending.toLocaleString()}`}
            sub={fees.nextDue ? `Due: ${fees.nextDue.date}` : 'All clear'} />
        </div>

        {/* ── Tabs ── */}
        <Tabs defaultValue="overview" className="space-y-4">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="overview" className="gap-1.5"><Activity className="h-4 w-4" /> Overview</TabsTrigger>
            <TabsTrigger value="performance" className="gap-1.5"><BarChart3 className="h-4 w-4" /> Performance</TabsTrigger>
            <TabsTrigger value="leaderboard" className="gap-1.5"><Trophy className="h-4 w-4" /> Rankings</TabsTrigger>
          </TabsList>

          {/* ── OVERVIEW TAB ── */}
          <TabsContent value="overview" className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Attendance Chart */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base flex items-center gap-2">
                    <CalendarCheck className="h-4 w-4 text-primary" /> Attendance Trend
                  </CardTitle>
                  <CardDescription>
                    Monthly attendance — <span className={attendanceColor(attPct)}>{attPct}% overall</span>
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {attendance.monthly.length > 0 ? (
                    <ChartContainer config={chartConfig} className="h-48 w-full">
                      <BarChart data={attendance.monthly}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="month" tickLine={false} axisLine={false} />
                        <YAxis domain={[0, 100]} tickLine={false} axisLine={false} />
                        <ChartTooltip content={<ChartTooltipContent />} />
                        <Bar dataKey="pct" name="attendance" radius={[4, 4, 0, 0]}>
                          {attendance.monthly.map((entry, i) => (
                            <Cell key={i} fill={entry.pct >= 85 ? 'hsl(var(--primary))' : entry.pct >= 70 ? 'hsl(45 93% 47%)' : 'hsl(var(--destructive))'} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ChartContainer>
                  ) : <p className="text-muted-foreground text-sm py-8 text-center">No attendance data yet</p>}
                </CardContent>
              </Card>

              {/* LMS Progress */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base flex items-center gap-2">
                    <BookOpen className="h-4 w-4 text-primary" /> Course Progress
                  </CardTitle>
                  <CardDescription>{lmsProgress.overall.completed}/{lmsProgress.overall.total} items — {lmsPct}%</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {lmsProgress.bySubject.length > 0 ? lmsProgress.bySubject.map(s => {
                    const pct = s.total > 0 ? Math.round((s.completed / s.total) * 100) : 0;
                    return (
                      <div key={s.subject}>
                        <div className="flex justify-between text-sm mb-1">
                          <span className="font-medium">{s.subject}</span>
                          <span className="text-muted-foreground">{s.completed}/{s.total}</span>
                        </div>
                        <Progress value={pct} className="h-2" />
                      </div>
                    );
                  }) : <p className="text-muted-foreground text-sm py-8 text-center">No LMS data yet</p>}
                </CardContent>
              </Card>
            </div>

            {/* Upcoming & Activity */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Upcoming Exams */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Clock className="h-4 w-4 text-primary" /> Upcoming Exams
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {upcomingExams.length === 0 ? (
                    <p className="text-muted-foreground text-sm py-4 text-center">No upcoming exams 🎉</p>
                  ) : (
                    <div className="space-y-2">
                      {upcomingExams.slice(0, 5).map(e => (
                        <div key={e.id} className="flex justify-between items-center p-2.5 rounded-lg bg-muted/50">
                          <div>
                            <p className="font-medium text-sm">{e.name}</p>
                            <p className="text-xs text-muted-foreground">{e.duration} min</p>
                          </div>
                          {e.startTime && <Badge variant="outline" className="text-xs">{new Date(e.startTime).toLocaleDateString()}</Badge>}
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Recent Activity */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Activity className="h-4 w-4 text-primary" /> Recent Activity
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {recentActivity.length === 0 ? (
                    <p className="text-muted-foreground text-sm py-4 text-center">No activity yet</p>
                  ) : (
                    <div className="space-y-2">
                      {recentActivity.slice(0, 6).map((a, i) => (
                        <div key={i} className="flex items-center gap-3 p-2.5 rounded-lg bg-muted/50">
                          {a.type === 'test' ? <FileText className="h-4 w-4 text-primary shrink-0" /> : <BookOpen className="h-4 w-4 text-green-600 shrink-0" />}
                          <div className="min-w-0 flex-1">
                            <p className="font-medium text-sm truncate">{a.title}</p>
                            <p className="text-xs text-muted-foreground">{a.date}</p>
                          </div>
                          <Badge variant={a.type === 'test' ? 'default' : 'secondary'} className="text-xs shrink-0">{a.detail}</Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Fee Summary */}
            <div className="grid grid-cols-2 gap-4">
              <Card className="border-green-200 dark:border-green-900">
                <CardContent className="pt-5 flex items-center gap-3">
                  <IndianRupee className="h-6 w-6 text-green-600" />
                  <div>
                    <p className="text-xs text-muted-foreground">Total Paid</p>
                    <p className="text-xl font-bold text-green-600">₹{fees.paid.toLocaleString()}</p>
                  </div>
                </CardContent>
              </Card>
              <Card className="border-red-200 dark:border-red-900">
                <CardContent className="pt-5 flex items-center gap-3">
                  <IndianRupee className="h-6 w-6 text-destructive" />
                  <div>
                    <p className="text-xs text-muted-foreground">Pending</p>
                    <p className="text-xl font-bold text-destructive">₹{fees.pending.toLocaleString()}</p>
                    {fees.nextDue && <p className="text-xs text-muted-foreground">Next: {fees.nextDue.date}</p>}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* ── PERFORMANCE TAB ── */}
          <TabsContent value="performance" className="space-y-4">
            {/* Topic-wise Radar */}
            <TopicAnalytics topicScores={topicScores} />
            {/* Trend Chart */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-primary" /> Performance Trend
                </CardTitle>
                <CardDescription>Score % across tests and online exams over time</CardDescription>
              </CardHeader>
              <CardContent>
                {performanceTrend.length > 0 ? (
                  <ChartContainer config={chartConfig} className="h-64 w-full">
                    <LineChart data={performanceTrend}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="date" tickLine={false} axisLine={false} fontSize={11} />
                      <YAxis domain={[0, 100]} tickLine={false} axisLine={false} />
                      <ChartTooltip content={<ChartTooltipContent />} />
                      <Line type="monotone" dataKey="pct" name="pct" stroke="hsl(var(--primary))" strokeWidth={2} dot={{ r: 4 }} />
                    </LineChart>
                  </ChartContainer>
                ) : <p className="text-muted-foreground text-sm py-12 text-center">No performance data yet</p>}
              </CardContent>
            </Card>

            {/* Subject Analysis */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <Target className="h-4 w-4 text-primary" /> Subject-wise Analysis
                </CardTitle>
              </CardHeader>
              <CardContent>
                {scores.subjectAvg.length > 0 ? (
                  <>
                    <ChartContainer config={chartConfig} className="h-56 w-full">
                      <BarChart data={scores.subjectAvg} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                        <XAxis type="number" domain={[0, 100]} tickLine={false} axisLine={false} />
                        <YAxis type="category" dataKey="subject" tickLine={false} axisLine={false} width={80} fontSize={12} />
                        <ChartTooltip content={<ChartTooltipContent />} />
                        <Bar dataKey="avg" name="avg" radius={[0, 4, 4, 0]}>
                          {scores.subjectAvg.map((entry, i) => (
                            <Cell key={i} fill={i === 0 ? 'hsl(var(--destructive))' : i === scores.subjectAvg.length - 1 ? 'hsl(142 71% 45%)' : 'hsl(var(--primary))'} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ChartContainer>
                    <div className="flex gap-4 mt-3 text-xs">
                      <Badge variant="destructive">Weakest: {scores.subjectAvg[0]?.subject} ({scores.subjectAvg[0]?.avg}%)</Badge>
                      <Badge className="bg-green-600 hover:bg-green-700">Strongest: {scores.subjectAvg[scores.subjectAvg.length - 1]?.subject} ({scores.subjectAvg[scores.subjectAvg.length - 1]?.avg}%)</Badge>
                    </div>
                  </>
                ) : <p className="text-muted-foreground text-sm py-8 text-center">No subject data yet</p>}
              </CardContent>
            </Card>

            {/* Mistake Analysis */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-destructive" /> Mistake Analysis
                </CardTitle>
                <CardDescription>Click on a question to see the correct answer</CardDescription>
              </CardHeader>
              <CardContent>
                {mistakes.length === 0 ? (
                  <p className="text-muted-foreground text-sm py-8 text-center">No mistakes found — great job! 🎉</p>
                ) : (
                  <div className="space-y-2">
                    {mistakes.map((m, i) => (
                      <button
                        key={i}
                        onClick={() => setSelectedMistake(m)}
                        className="w-full flex items-center gap-3 p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors text-left"
                      >
                        <span className="font-mono text-xs bg-destructive/10 text-destructive rounded px-1.5 py-0.5 shrink-0">×{m.count}</span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium leading-snug">{m.topic}</p>
                          <p className="text-xs text-muted-foreground">across {m.exams} exam{m.exams > 1 ? 's' : ''}</p>
                        </div>
                        <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                      </button>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Mistake Detail Dialog */}
            <Dialog open={!!selectedMistake} onOpenChange={() => setSelectedMistake(null)}>
              <DialogContent className="max-w-lg">
                <DialogHeader>
                  <DialogTitle className="text-base flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-destructive" /> Question Review
                  </DialogTitle>
                </DialogHeader>
                {selectedMistake && (
                  <div className="space-y-4">
                    <div className="p-3 rounded-lg bg-muted/50">
                      <p className="text-sm font-medium leading-relaxed">{selectedMistake.questionText}</p>
                    </div>

                    {/* Options */}
                    {selectedMistake.options && Array.isArray(selectedMistake.options) && (
                      <div className="space-y-2">
                        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Options</p>
                        {(selectedMistake.options as any[]).map((opt: any, idx: number) => {
                          const optLabel = typeof opt === 'object' ? (opt.label || String.fromCharCode(65 + idx)) : String.fromCharCode(65 + idx);
                          const optText = typeof opt === 'object' ? opt.text : String(opt);
                          const isCorrect = selectedMistake.correctAnswer.toLowerCase() === optLabel.toLowerCase() || selectedMistake.correctAnswer === optText;
                          const isStudentPick = selectedMistake.studentAnswer.toLowerCase() === optLabel.toLowerCase() || selectedMistake.studentAnswer === optText;
                          return (
                            <div
                              key={idx}
                              className={`flex items-center gap-2 p-2.5 rounded-lg border text-sm ${
                                isCorrect ? 'border-green-500 bg-green-500/10' : isStudentPick ? 'border-destructive bg-destructive/10' : 'border-border'
                              }`}
                            >
                              {isCorrect && <CheckCircle2 className="h-4 w-4 text-green-600 shrink-0" />}
                              {isStudentPick && !isCorrect && <XCircle className="h-4 w-4 text-destructive shrink-0" />}
                              {!isCorrect && !isStudentPick && <span className="h-4 w-4 shrink-0" />}
                              <span className="font-medium mr-1">{optLabel}.</span>
                              <span>{optText}</span>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Answer summary */}
                    <div className="grid grid-cols-2 gap-3">
                      <div className="p-3 rounded-lg border border-destructive/30 bg-destructive/5">
                        <p className="text-xs text-muted-foreground mb-1">Your Answer</p>
                        <p className="text-sm font-bold text-destructive">{selectedMistake.studentAnswer}</p>
                      </div>
                      <div className="p-3 rounded-lg border border-green-500/30 bg-green-500/5">
                        <p className="text-xs text-muted-foreground mb-1">Correct Answer</p>
                        <p className="text-sm font-bold text-green-600">{selectedMistake.correctAnswer}</p>
                      </div>
                    </div>
                  </div>
                )}
              </DialogContent>
            </Dialog>
          </TabsContent>

          {/* ── LEADERBOARD TAB ── */}
          <TabsContent value="leaderboard" className="space-y-4">
            {/* XP & Streak Stats */}
            {streakData && (
              <div className="grid grid-cols-3 gap-3">
                <StatCard icon={Zap} label="XP Points" value={streakData.xp} />
                <StatCard icon={Flame} label="Current Streak" value={`${streakData.currentStreak} days`} />
                <StatCard icon={Trophy} label="Longest Streak" value={`${streakData.longestStreak} days`} />
              </div>
            )}

            {/* Batch Leaderboard */}
            {batchIds.length > 0 && <BatchLeaderboard batchId={batchIds[0]} currentStudentId={student.id} />}

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <Trophy className="h-4 w-4 text-yellow-500" /> Exam Rankings
                </CardTitle>
                <CardDescription>Your rank in each online exam vs all students</CardDescription>
              </CardHeader>
              <CardContent>
                {leaderboard.length === 0 ? (
                  <p className="text-muted-foreground text-sm py-8 text-center">No exam rankings yet — attempt an online exam!</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Exam</TableHead>
                        <TableHead className="text-center">Rank</TableHead>
                        <TableHead className="text-center">Score</TableHead>
                        <TableHead className="text-center">Students</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {leaderboard.map((l, i) => (
                        <TableRow key={i}>
                          <TableCell className="font-medium">{l.examName}</TableCell>
                          <TableCell className="text-center">
                            <div className="flex items-center justify-center gap-1">
                              {l.rank <= 3 && <Trophy className={`h-4 w-4 ${l.rank === 1 ? 'text-yellow-500' : l.rank === 2 ? 'text-gray-400' : 'text-amber-700'}`} />}
                              <span className="font-bold">#{l.rank}</span>
                            </div>
                          </TableCell>
                          <TableCell className="text-center">
                            <Badge variant={l.score >= l.totalMarks * 0.6 ? 'default' : 'destructive'}>
                              {l.score}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-center text-muted-foreground">{l.totalStudents}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>

            {/* Score History */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Recent Test Scores</CardTitle>
              </CardHeader>
              <CardContent>
                {scores.all.length === 0 ? (
                  <p className="text-muted-foreground text-sm py-4 text-center">{t('common.noData')}</p>
                ) : (
                  <div className="space-y-2">
                    {scores.all.slice(0, 10).map((s: any) => (
                      <div key={s.id} className="flex justify-between items-center p-3 rounded-lg bg-muted/50">
                        <div>
                          <p className="font-medium text-sm">{s.tests?.name || 'Test'}</p>
                          <p className="text-xs text-muted-foreground">{s.tests?.subject || 'N/A'} • {s.tests?.date || '-'}</p>
                        </div>
                        <Badge variant={s.marks_obtained >= (s.tests?.total_marks * 0.6) ? 'default' : 'destructive'}>
                          {s.marks_obtained}/{s.tests?.total_marks}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
