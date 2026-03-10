import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { DashboardLayout } from '@/components/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { Camera, Mic, Monitor, AlertTriangle, Clock, ChevronLeft, ChevronRight, Loader2, CheckCircle } from 'lucide-react';
import { RichContent } from '@/components/RichContent';
import { awardXP, calcOnlineExamXP } from '@/lib/xpManager';

interface Exam {
  id: string;
  batch_id: string;
  duration_minutes: number;
  instructions: string | null;
  require_camera: boolean;
  require_microphone: boolean;
  results_released: boolean;
  batch_name?: string;
  attempted?: boolean;
}

interface Question {
  id: string;
  question_text: string;
  question_type: string;
  options: { label: string; text: string }[] | null;
  marks: number;
  display_order: number;
}

export default function StudentOnlineExams() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [exams, setExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);
  const [studentId, setStudentId] = useState<string | null>(null);

  // Exam mode state
  const [activeExam, setActiveExam] = useState<Exam | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentQ, setCurrentQ] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [timeLeft, setTimeLeft] = useState(0);
  const [tabSwitches, setTabSwitches] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const timerRef = useRef<any>(null);

  useEffect(() => { fetchExams(); return () => { cleanupMedia(); }; }, []);

  const fetchExams = async () => {
    setLoading(true);
    // Get student record
    const { data: student } = await supabase
      .from('students')
      .select('id')
      .eq('student_user_id', user?.id || '')
      .single();

    if (!student) { setLoading(false); return; }
    setStudentId(student.id);

    // Get batch IDs
    const { data: bs } = await supabase
      .from('batch_students')
      .select('batch_id, batches(name)')
      .eq('student_id', student.id);

    const batchIds = (bs || []).map((b: any) => b.batch_id);
    if (batchIds.length === 0) { setLoading(false); return; }

    // Get published exams
    const { data: examData } = await supabase
      .from('online_exams')
      .select('*')
      .in('batch_id', batchIds)
      .eq('is_published', true)
      .order('created_at', { ascending: false });

    // Check attempts
    const { data: attempts } = await supabase
      .from('exam_attempts')
      .select('online_exam_id')
      .eq('student_id', student.id)
      .eq('is_submitted', true);

    const attemptedIds = new Set((attempts || []).map((a: any) => a.online_exam_id));

    const enriched = (examData || []).map((exam: any) => {
      const batch = (bs || []).find((b: any) => b.batch_id === exam.batch_id);
      return { ...exam, batch_name: (batch as any)?.batches?.name, attempted: attemptedIds.has(exam.id) };
    });

    setExams(enriched);
    setLoading(false);
  };

  const cleanupMedia = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach(t => t.stop());
      setCameraStream(null);
    }
    if (timerRef.current) clearInterval(timerRef.current);
  };

  const startExam = async (exam: Exam) => {
    if (!studentId) return;

    try {
      // Request media
      let stream: MediaStream | null = null;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: exam.require_camera, audio: exam.require_microphone,
        });
        setCameraStream(stream);
      } catch {
        if (exam.require_camera || exam.require_microphone) {
          toast.error('Camera/Microphone access is required for this exam');
          return;
        }
      }

      // Fetch questions
      const { data: qData } = await supabase
        .from('exam_questions')
        .select('id, question_text, question_type, options, marks, display_order')
        .eq('online_exam_id', exam.id)
        .order('display_order');

      if (!qData || qData.length === 0) {
        toast.error('No questions found');
        return;
      }

      // Create attempt
      const { data: attempt, error } = await supabase
        .from('exam_attempts')
        .insert({ online_exam_id: exam.id, student_id: studentId })
        .select()
        .single();

      if (error) { toast.error(error.message); return; }

      setActiveExam(exam);
      setQuestions(qData as Question[]);
      setAttemptId(attempt.id);
      setAnswers({});
      setCurrentQ(0);
      setTabSwitches(0);
      setTimeLeft(exam.duration_minutes * 60);

      // Fullscreen
      try { await document.documentElement.requestFullscreen(); } catch {}

      // Start timer
      timerRef.current = setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 1) { submitExam(true); return 0; }
          return prev - 1;
        });
      }, 1000);
    } catch (e) {
      toast.error('Failed to start exam');
    }
  };

  // Tab switch detection
  useEffect(() => {
    if (!activeExam) return;
    const handler = () => {
      if (document.hidden) {
        setTabSwitches(prev => {
          const next = prev + 1;
          toast.warning(`Tab switch detected! (${next})`, { duration: 3000 });
          // Update in DB
          if (attemptId) {
            supabase.from('exam_attempts').update({ tab_switch_count: next }).eq('id', attemptId);
          }
          return next;
        });
      }
    };
    document.addEventListener('visibilitychange', handler);
    return () => document.removeEventListener('visibilitychange', handler);
  }, [activeExam, attemptId]);

  // Attach camera to video element
  useEffect(() => {
    if (videoRef.current && cameraStream) {
      videoRef.current.srcObject = cameraStream;
    }
  }, [cameraStream, activeExam]);

  const selectAnswer = (questionId: string, answer: string) => {
    setAnswers(prev => ({ ...prev, [questionId]: answer }));
  };

  const submitExam = useCallback(async (auto = false) => {
    if (submitting) return;
    setSubmitting(true);
    if (timerRef.current) clearInterval(timerRef.current);

    try {
      // Fetch correct answers for scoring
      const { data: fullQ } = await supabase
        .from('exam_questions')
        .select('id, correct_answer, marks, question_type')
        .eq('online_exam_id', activeExam!.id);

      // Get negative marking setting
      const { data: examRow } = await supabase
        .from('online_exams')
        .select('negative_marks')
        .eq('id', activeExam!.id)
        .single();
      const negativeMarks = Number(examRow?.negative_marks) || 0;

      // Auto-score MCQ/true_false with negative marking
      let autoScore = 0;
      for (const q of (fullQ || [])) {
        const studentAns = answers[q.id];
        if ((q.question_type === 'mcq' || q.question_type === 'true_false') && studentAns) {
          if (studentAns === q.correct_answer) {
            autoScore += q.marks;
          } else if (negativeMarks > 0) {
            autoScore -= negativeMarks;
          }
        }
      }
      autoScore = Math.max(0, autoScore);

      const totalMarks = (fullQ || []).reduce((s, q) => s + q.marks, 0);

      await supabase.from('exam_attempts').update({
        answers, auto_score: autoScore, total_marks_obtained: autoScore,
        is_submitted: true, submitted_at: new Date().toISOString(),
        tab_switch_count: tabSwitches,
      }).eq('id', attemptId!);

      // Award XP
      if (studentId) {
        const xp = calcOnlineExamXP(autoScore, totalMarks);
        await awardXP(studentId, xp, 'online_exam_submit', { total_tests_taken_increment: 1 });
      }

      // Exit fullscreen
      try { if (document.fullscreenElement) await document.exitFullscreen(); } catch {}
      cleanupMedia();
      setActiveExam(null);
      toast.success(auto ? 'Time up! Exam auto-submitted' : 'Exam submitted successfully');
      fetchExams();
    } catch (e) {
      toast.error('Failed to submit');
    } finally {
      setSubmitting(false);
    }
  }, [answers, questions, activeExam, attemptId, tabSwitches, submitting]);

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`;
  };

  // Active exam mode - fullscreen UI
  if (activeExam && questions.length > 0) {
    const q = questions[currentQ];
    const totalMarks = questions.reduce((s, q) => s + q.marks, 0);
    const answered = Object.keys(answers).length;

    return (
      <div className="fixed inset-0 z-50 bg-background flex flex-col">
        {/* Top bar */}
        <div className="flex items-center justify-between px-4 py-2 border-b bg-card">
          <div className="flex items-center gap-4">
            <Badge variant={timeLeft < 60 ? 'destructive' : 'secondary'} className="text-lg px-3 py-1">
              <Clock className="h-4 w-4 mr-1" />{formatTime(timeLeft)}
            </Badge>
            <span className="text-sm text-muted-foreground">Q {currentQ + 1}/{questions.length}</span>
          </div>
          <div className="flex items-center gap-3">
            {tabSwitches > 0 && (
              <Badge variant="destructive"><AlertTriangle className="h-3 w-3 mr-1" />Tab switches: {tabSwitches}</Badge>
            )}
            {cameraStream && <Badge variant="outline"><Camera className="h-3 w-3 mr-1" />Camera On</Badge>}
            <Badge variant="outline"><Mic className="h-3 w-3 mr-1" />Mic On</Badge>
            <span className="text-sm">{answered}/{questions.length} answered</span>
          </div>
        </div>

        <div className="flex flex-1 overflow-hidden">
          {/* Question area */}
          <div className="flex-1 p-6 overflow-y-auto">
            <Card className="max-w-2xl mx-auto">
              <CardHeader>
                <div className="flex justify-between items-center">
                  <CardTitle className="text-lg">Question {currentQ + 1}</CardTitle>
                  <Badge variant="outline">{q.marks} mark{q.marks > 1 ? 's' : ''}</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <RichContent text={q.question_text} className="text-base leading-relaxed" />

                {q.question_type === 'short_answer' ? (
                  <textarea
                    className="w-full p-3 border rounded-md min-h-[120px] bg-background"
                    value={answers[q.id] || ''}
                    onChange={e => selectAnswer(q.id, e.target.value)}
                    placeholder="Type your answer..."
                  />
                ) : q.options ? (
                  <div className="space-y-2">
                    {q.options.map(opt => (
                      <button
                        key={opt.label}
                        onClick={() => selectAnswer(q.id, opt.label)}
                        className={`w-full text-left p-3 rounded-lg border transition-colors ${
                          answers[q.id] === opt.label
                            ? 'border-primary bg-primary/10 text-primary'
                            : 'border-border hover:border-primary/50'
                        }`}
                      >
                        <span className="font-medium mr-2">{opt.label}.</span><RichContent text={opt.text} className="inline" />
                      </button>
                    ))}
                  </div>
                ) : null}

                <div className="flex justify-between pt-4">
                  <Button variant="outline" onClick={() => setCurrentQ(Math.max(0, currentQ - 1))} disabled={currentQ === 0}>
                    <ChevronLeft className="h-4 w-4 mr-1" />Previous
                  </Button>
                  {currentQ < questions.length - 1 ? (
                    <Button onClick={() => setCurrentQ(currentQ + 1)}>
                      Next<ChevronRight className="h-4 w-4 ml-1" />
                    </Button>
                  ) : (
                    <Button onClick={() => submitExam(false)} disabled={submitting} variant="default">
                      {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <CheckCircle className="h-4 w-4 mr-1" />}
                      Submit Exam
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Question navigator */}
            <div className="max-w-2xl mx-auto mt-4 flex flex-wrap gap-2">
              {questions.map((q, i) => (
                <button
                  key={q.id}
                  onClick={() => setCurrentQ(i)}
                  className={`w-9 h-9 rounded-md text-sm font-medium border transition-colors ${
                    i === currentQ ? 'bg-primary text-primary-foreground' :
                    answers[q.id] ? 'bg-primary/20 border-primary' : 'bg-muted'
                  }`}
                >
                  {i + 1}
                </button>
              ))}
            </div>
          </div>

          {/* Camera preview */}
          {cameraStream && (
            <div className="w-48 p-2 border-l bg-card">
              <video ref={videoRef} autoPlay muted playsInline className="w-full rounded-lg" />
              <p className="text-xs text-center text-muted-foreground mt-1">Camera Preview</p>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Exam list view
  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Online Exams</h1>
          <p className="text-muted-foreground">View and take your online exams</p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12"><Loader2 className="h-8 w-8 animate-spin" /></div>
        ) : exams.length === 0 ? (
          <Card><CardContent className="py-12 text-center text-muted-foreground">No exams available right now.</CardContent></Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {exams.map(exam => (
              <Card key={exam.id}>
                <CardHeader>
                  <CardTitle className="text-lg">Exam - {exam.batch_name}</CardTitle>
                  <p className="text-sm text-muted-foreground">{exam.duration_minutes} minutes</p>
                </CardHeader>
                <CardContent className="space-y-3">
                  {exam.instructions && <p className="text-sm">{exam.instructions}</p>}
                  <div className="flex gap-2">
                    {exam.require_camera && <Badge variant="outline"><Camera className="h-3 w-3 mr-1" />Camera</Badge>}
                    {exam.require_microphone && <Badge variant="outline"><Mic className="h-3 w-3 mr-1" />Mic</Badge>}
                  </div>
                  {exam.attempted ? (
                    <div className="flex gap-2">
                      <Badge variant="secondary"><CheckCircle className="h-3 w-3 mr-1" />Completed</Badge>
                      {exam.results_released && (
                        <Button size="sm" onClick={() => navigate(`/student/online-exams/${exam.id}/results`)}>
                          View Results
                        </Button>
                      )}
                    </div>
                  ) : (
                    <Button onClick={() => startExam(exam)} className="w-full">
                      <Monitor className="h-4 w-4 mr-2" />Start Exam
                    </Button>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
