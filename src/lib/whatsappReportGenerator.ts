import { supabase } from "@/integrations/supabase/client";
import { format, subDays, startOfWeek, endOfWeek } from "date-fns";

export function applyTemplate(templateBody: string, variables: Record<string, string>): string {
  let result = templateBody;
  for (const [key, value] of Object.entries(variables)) {
    result = result.replace(new RegExp(`\\{\\{${key}\\}\\}`, 'g'), value || '');
  }
  return result;
}

export function buildWhatsAppLink(phone: string, message: string): string {
  const cleaned = phone.replace(/[^0-9]/g, '');
  const withCountry = cleaned.startsWith('91') ? cleaned : `91${cleaned}`;
  return `https://wa.me/${withCountry}?text=${encodeURIComponent(message)}`;
}

export async function getInstituteNameForTemplate(): Promise<string> {
  const { data } = await supabase.from('institute_settings').select('name').limit(1).single();
  return data?.name || 'Institute';
}

export async function generateAttendanceReport(studentId: string, dateRange?: { from: Date; to: Date }) {
  const from = dateRange?.from || subDays(new Date(), 30);
  const to = dateRange?.to || new Date();

  const { data: attendance } = await supabase
    .from('attendance')
    .select('date, status')
    .eq('student_id', studentId)
    .gte('date', format(from, 'yyyy-MM-dd'))
    .lte('date', format(to, 'yyyy-MM-dd'));

  const total = attendance?.length || 0;
  const present = attendance?.filter(a => a.status === 'present').length || 0;
  const absentDates = attendance?.filter(a => a.status === 'absent').map(a => a.date) || [];
  const percentage = total > 0 ? Math.round((present / total) * 100) : 0;

  return {
    attendance_percentage: `${percentage}`,
    absent_dates: absentDates.join(', '),
    total_classes: `${total}`,
    present_count: `${present}`,
  };
}

export async function generateFeeReminder(studentId: string) {
  const { data: installments } = await supabase
    .from('fee_installments')
    .select('amount, paid_amount, due_date, status')
    .eq('student_id', studentId)
    .in('status', ['pending', 'overdue', 'partial']);

  const totalDue = installments?.reduce((sum, i) => sum + (i.amount - (i.paid_amount || 0)), 0) || 0;
  const nextDue = installments?.sort((a, b) => a.due_date.localeCompare(b.due_date))[0];

  return {
    fee_due: `${totalDue}`,
    due_date: nextDue ? format(new Date(nextDue.due_date), 'dd MMM yyyy') : 'N/A',
    fee_status: totalDue > 0 ? `₹${totalDue} pending` : 'All paid',
    pending_installments: `${installments?.length || 0}`,
  };
}

export async function generateTestResultReport(studentId: string, testId?: string) {
  // Get the most recent submitted exam attempt (within last 7 days for relevance)
  const recentCutoff = format(subDays(new Date(), 7), 'yyyy-MM-dd');

  let query = supabase
    .from('exam_attempts')
    .select('auto_score, total_marks_obtained, online_exam_id, submitted_at, online_exams(batch_id, duration_minutes, exam_questions(marks))')
    .eq('student_id', studentId)
    .eq('is_submitted', true)
    .gte('submitted_at', recentCutoff)
    .order('submitted_at', { ascending: false })
    .limit(1);

  const { data: attempts } = await query;
  const attempt = attempts?.[0];

  if (!attempt) {
    return {
      last_test_score: 'N/A',
      total_marks: 'N/A',
      test_name: 'N/A',
      test_summary: 'No recent tests',
      has_recent_test: 'false',
    };
  }

  const totalMarks = (attempt as any).online_exams?.exam_questions?.reduce((s: number, q: any) => s + q.marks, 0) || 0;
  const testDate = attempt.submitted_at ? format(new Date(attempt.submitted_at), 'dd MMM yyyy') : '';

  return {
    last_test_score: `${attempt.total_marks_obtained || attempt.auto_score || 0}`,
    total_marks: `${totalMarks}`,
    test_name: 'Recent Test',
    test_summary: `${attempt.total_marks_obtained || 0}/${totalMarks}`,
    test_date: testDate,
    has_recent_test: 'true',
  };
}

export async function generateWeeklySummary(studentId: string) {
  const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 });
  const weekEnd = endOfWeek(new Date(), { weekStartsOn: 1 });

  const attendanceVars = await generateAttendanceReport(studentId, { from: weekStart, to: weekEnd });
  const feeVars = await generateFeeReminder(studentId);

  // Get ALL tests taken this week (not just the latest one)
  const weekStartStr = format(weekStart, 'yyyy-MM-dd');
  const weekEndStr = format(weekEnd, 'yyyy-MM-dd');

  const { data: weekAttempts } = await supabase
    .from('exam_attempts')
    .select('auto_score, total_marks_obtained, submitted_at, online_exams(exam_questions(marks))')
    .eq('student_id', studentId)
    .eq('is_submitted', true)
    .gte('submitted_at', weekStartStr)
    .lte('submitted_at', weekEndStr)
    .order('submitted_at', { ascending: true });

  let weeklyTestSummary = 'No tests this week';
  let weeklyTestCount = '0';

  if (weekAttempts && weekAttempts.length > 0) {
    weeklyTestCount = `${weekAttempts.length}`;
    const summaries = weekAttempts.map((att, idx) => {
      const totalMarks = (att as any).online_exams?.exam_questions?.reduce((s: number, q: any) => s + q.marks, 0) || 0;
      const scored = att.total_marks_obtained || att.auto_score || 0;
      const date = att.submitted_at ? format(new Date(att.submitted_at), 'dd MMM') : '';
      return `Test ${idx + 1} (${date}): ${scored}/${totalMarks}`;
    });
    weeklyTestSummary = summaries.join(' | ');
  }

  return {
    ...attendanceVars,
    ...feeVars,
    weekly_test_summary: weeklyTestSummary,
    weekly_test_count: weeklyTestCount,
    test_summary: weeklyTestSummary,
  };
}

export async function generateDailyReport(batchId: string) {
  const today = format(new Date(), 'yyyy-MM-dd');

  const { data: batchStudents } = await supabase
    .from('batch_students')
    .select('student_id, students(id, name, father_name, phone, whatsapp)')
    .eq('batch_id', batchId);

  const { data: attendance } = await supabase
    .from('attendance')
    .select('student_id, status')
    .eq('batch_id', batchId)
    .eq('date', today);

  const attendanceMap = new Map(attendance?.map(a => [a.student_id, a.status]) || []);

  return (batchStudents || []).map((bs: any) => ({
    studentId: bs.student_id,
    studentName: bs.students?.name || '',
    fatherName: bs.students?.father_name || '',
    phone: bs.students?.whatsapp || bs.students?.phone || '',
    status: attendanceMap.get(bs.student_id) || 'not_marked',
    date: today,
  }));
}

export async function getStudentVariables(studentId: string, batchId?: string) {
  const { data: student } = await supabase
    .from('students')
    .select('name, father_name, mother_name, phone, whatsapp, roll_number, email')
    .eq('id', studentId)
    .single();

  let batchName = '';
  if (batchId) {
    const { data: batch } = await supabase.from('batches').select('name').eq('id', batchId).single();
    batchName = batch?.name || '';
  }

  const instituteName = await getInstituteNameForTemplate();

  return {
    student_name: student?.name || '',
    father_name: student?.father_name || '',
    mother_name: student?.mother_name || '',
    roll_number: student?.roll_number || '',
    batch_name: batchName,
    institute_name: instituteName,
    date: format(new Date(), 'dd MMM yyyy'),
    phone: student?.whatsapp || student?.phone || '',
  };
}

export async function generateMessagesForBatch(
  batchId: string,
  templateBody: string,
  reportType: string
) {
  const { data: batchStudents } = await supabase
    .from('batch_students')
    .select('student_id, students(id, name, father_name, mother_name, phone, whatsapp, roll_number)')
    .eq('batch_id', batchId);

  const { data: batch } = await supabase.from('batches').select('name').eq('id', batchId).single();
  const instituteName = await getInstituteNameForTemplate();
  const todayFormatted = format(new Date(), 'dd MMM yyyy');
  const todayDate = format(new Date(), 'yyyy-MM-dd');

  // Pre-fetch filtering data for attendance and fee_reminder to avoid sending to everyone
  let absentStudentIds: Set<string> | null = null;
  let studentsWithDues: Set<string> | null = null;

  if (reportType === 'attendance' || reportType === 'daily_report') {
    // Only send to students marked absent today
    const { data: absentRecords } = await supabase
      .from('attendance')
      .select('student_id')
      .eq('batch_id', batchId)
      .eq('date', todayDate)
      .eq('status', 'absent');
    absentStudentIds = new Set((absentRecords || []).map(a => a.student_id));
  }

  if (reportType === 'fee_reminder') {
    // Only send to students who have pending/overdue/partial fees
    const studentIds = (batchStudents || []).map(bs => bs.student_id);
    if (studentIds.length > 0) {
      const { data: pendingInstallments } = await supabase
        .from('fee_installments')
        .select('student_id, amount, paid_amount')
        .in('student_id', studentIds)
        .in('status', ['pending', 'overdue', 'partial']);
      
      // Only include students where total due > 0
      const dueByStudent = new Map<string, number>();
      for (const inst of pendingInstallments || []) {
        const due = inst.amount - (inst.paid_amount || 0);
        dueByStudent.set(inst.student_id, (dueByStudent.get(inst.student_id) || 0) + due);
      }
      studentsWithDues = new Set(
        [...dueByStudent.entries()].filter(([, due]) => due > 0).map(([id]) => id)
      );
    } else {
      studentsWithDues = new Set();
    }
  }

  // Pre-fetch: test_result → only students who have a recent test (last 7 days)
  let studentsWithRecentTests: Set<string> | null = null;
  if (reportType === 'test_result') {
    const recentCutoff = format(subDays(new Date(), 7), 'yyyy-MM-dd');
    const studentIds = (batchStudents || []).map(bs => bs.student_id);
    if (studentIds.length > 0) {
      const { data: recentAttempts } = await supabase
        .from('exam_attempts')
        .select('student_id')
        .in('student_id', studentIds)
        .eq('is_submitted', true)
        .gte('submitted_at', recentCutoff);
      studentsWithRecentTests = new Set((recentAttempts || []).map(a => a.student_id));
    } else {
      studentsWithRecentTests = new Set();
    }
  }

  const messages = [];

  for (const bs of batchStudents || []) {
    const s = bs.students as any;
    if (!s) continue;

    const phone = s.whatsapp || s.phone || '';
    if (!phone) continue;

    // Filter: attendance → only absent students
    if (absentStudentIds && !absentStudentIds.has(bs.student_id)) continue;
    // Filter: fee_reminder → only students with pending dues
    if (studentsWithDues && !studentsWithDues.has(bs.student_id)) continue;
    // Filter: test_result → only students with recent test attempts
    if (studentsWithRecentTests && !studentsWithRecentTests.has(bs.student_id)) continue;

    let extraVars: Record<string, string> = {};

    if (reportType === 'attendance' || reportType === 'daily_report') {
      extraVars = await generateAttendanceReport(bs.student_id);
    } else if (reportType === 'fee_reminder') {
      extraVars = await generateFeeReminder(bs.student_id);
    } else if (reportType === 'test_result') {
      extraVars = await generateTestResultReport(bs.student_id);
    } else if (reportType === 'weekly_report') {
      extraVars = await generateWeeklySummary(bs.student_id);
    }

    const variables: Record<string, string> = {
      student_name: s.name || '',
      father_name: s.father_name || '',
      mother_name: s.mother_name || '',
      roll_number: s.roll_number || '',
      batch_name: batch?.name || '',
      institute_name: instituteName,
      date: todayFormatted,
      ...extraVars,
    };

    const messageBody = applyTemplate(templateBody, variables);

    messages.push({
      studentId: bs.student_id,
      studentName: s.name,
      fatherName: s.father_name || '',
      phone,
      messageBody,
      whatsappLink: buildWhatsAppLink(phone, messageBody),
    });
  }

  return messages;
}

export async function logWhatsAppMessage(params: {
  templateId?: string;
  studentId?: string;
  recipientPhone: string;
  recipientName: string;
  messageBody: string;
  category: string;
  status: string;
  sentBy?: string;
  batchId?: string;
  campaignId?: string;
  metadata?: Record<string, any>;
}) {
  const { error } = await supabase.from('whatsapp_log').insert({
    template_id: params.templateId || null,
    student_id: params.studentId || null,
    recipient_phone: params.recipientPhone,
    recipient_name: params.recipientName,
    message_body: params.messageBody,
    category: params.category,
    status: params.status,
    sent_at: params.status === 'clicked' ? new Date().toISOString() : null,
    sent_by: params.sentBy || null,
    batch_id: params.batchId || null,
    campaign_id: params.campaignId || null,
    metadata: params.metadata || {},
  });

  return { error };
}

export async function createWhatsAppCampaign(
  name: string,
  totalMessages: number,
  userId?: string
) {
  const { data, error } = await supabase.from('whatsapp_campaigns').insert({
    name,
    status: 'pending_approval',
    total_messages: totalMessages,
    created_by: userId || null,
  }).select('id').single();

  return { campaignId: data?.id, error };
}
