import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { format, subDays, startOfWeek, endOfWeek } from "https://esm.sh/date-fns@3";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function applyTemplate(body: string, vars: Record<string, string>): string {
  let result = body;
  for (const [key, val] of Object.entries(vars)) {
    result = result.replace(new RegExp(`\\{\\{${key}\\}\\}`, 'g'), val || '');
  }
  return result;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, serviceKey);

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) throw new Error('No authorization header');

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authErr } = await supabase.auth.getUser(token);
    if (authErr || !user) throw new Error('Unauthorized');

    const { type, batch_id, student_ids, template_id } = await req.json();

    // Get template
    let templateBody = '';
    if (template_id) {
      const { data: tpl } = await supabase.from('whatsapp_templates').select('body, category').eq('id', template_id).single();
      if (tpl) templateBody = tpl.body;
    }
    if (!templateBody) throw new Error('Template not found');

    // Get institute name
    const { data: inst } = await supabase.from('institute_settings').select('name').limit(1).single();
    const instituteName = inst?.name || 'Institute';

    // Get students
    let studentList: any[] = [];
    if (batch_id) {
      const { data } = await supabase.from('batch_students')
        .select('student_id, students(id, name, father_name, phone, whatsapp, roll_number)')
        .eq('batch_id', batch_id);
      studentList = data || [];
    } else if (student_ids?.length) {
      const { data } = await supabase.from('students')
        .select('id, name, father_name, phone, whatsapp, roll_number')
        .in('id', student_ids);
      studentList = (data || []).map(s => ({ student_id: s.id, students: s }));
    }

    const { data: batch } = batch_id
      ? await supabase.from('batches').select('name').eq('id', batch_id).single()
      : { data: null };

    // Pre-fetch filtering sets
    const studentIds = studentList.map((bs: any) => bs.student_id);
    const todayDate = format(new Date(), 'yyyy-MM-dd');

    let absentStudentIds: Set<string> | null = null;
    let studentsWithDues: Set<string> | null = null;
    let studentsWithRecentTests: Set<string> | null = null;

    if (type === 'attendance' || type === 'daily_report') {
      if (batch_id) {
        const { data: absentRecords } = await supabase.from('attendance')
          .select('student_id').eq('batch_id', batch_id).eq('date', todayDate).eq('status', 'absent');
        absentStudentIds = new Set((absentRecords || []).map((a: any) => a.student_id));
      }
    }

    if (type === 'fee_reminder' && studentIds.length > 0) {
      const { data: pendingInstallments } = await supabase.from('fee_installments')
        .select('student_id, amount, paid_amount').in('student_id', studentIds)
        .in('status', ['pending', 'overdue', 'partial']);
      const dueByStudent = new Map<string, number>();
      for (const inst of pendingInstallments || []) {
        const due = (inst as any).amount - ((inst as any).paid_amount || 0);
        dueByStudent.set((inst as any).student_id, (dueByStudent.get((inst as any).student_id) || 0) + due);
      }
      studentsWithDues = new Set([...dueByStudent.entries()].filter(([, due]) => due > 0).map(([id]) => id));
    }

    if (type === 'test_result' && studentIds.length > 0) {
      const recentCutoff = format(subDays(new Date(), 7), 'yyyy-MM-dd');
      const { data: recentAttempts } = await supabase.from('exam_attempts')
        .select('student_id').in('student_id', studentIds).eq('is_submitted', true)
        .gte('submitted_at', recentCutoff);
      studentsWithRecentTests = new Set((recentAttempts || []).map((a: any) => a.student_id));
    }

    const messages = [];

    for (const bs of studentList) {
      const s = bs.students;
      if (!s) continue;
      const phone = s.whatsapp || s.phone || '';
      if (!phone) continue;

      // Apply filters
      if (absentStudentIds && !absentStudentIds.has(bs.student_id)) continue;
      if (studentsWithDues && !studentsWithDues.has(bs.student_id)) continue;
      if (studentsWithRecentTests && !studentsWithRecentTests.has(bs.student_id)) continue;

      const vars: Record<string, string> = {
        student_name: s.name || '',
        father_name: s.father_name || '',
        roll_number: s.roll_number || '',
        batch_name: batch?.name || '',
        institute_name: instituteName,
        date: format(new Date(), 'dd MMM yyyy'),
      };

      // Fetch type-specific data
      if (type === 'fee_reminder') {
        const { data: installments } = await supabase.from('fee_installments')
          .select('amount, paid_amount, due_date')
          .eq('student_id', bs.student_id)
          .in('status', ['pending', 'overdue', 'partial']);
        const totalDue = installments?.reduce((sum: number, i: any) => sum + (i.amount - (i.paid_amount || 0)), 0) || 0;
        const next = installments?.sort((a: any, b: any) => a.due_date.localeCompare(b.due_date))[0];
        vars.fee_due = `${totalDue}`;
        vars.due_date = next ? format(new Date(next.due_date), 'dd MMM yyyy') : 'N/A';
        vars.fee_status = totalDue > 0 ? `₹${totalDue} pending` : 'All paid';
      }

      if (type === 'attendance') {
        const from30 = format(subDays(new Date(), 30), 'yyyy-MM-dd');
        const { data: att } = await supabase.from('attendance')
          .select('status').eq('student_id', bs.student_id)
          .gte('date', from30).lte('date', todayDate);
        const total = att?.length || 0;
        const present = att?.filter((a: any) => a.status === 'present').length || 0;
        vars.attendance_percentage = total > 0 ? `${Math.round((present / total) * 100)}` : '0';
      }

      if (type === 'test_result') {
        const recentCutoff = format(subDays(new Date(), 7), 'yyyy-MM-dd');
        const { data: attempts } = await supabase.from('exam_attempts')
          .select('auto_score, total_marks_obtained, submitted_at, online_exams(exam_questions(marks))')
          .eq('student_id', bs.student_id).eq('is_submitted', true)
          .gte('submitted_at', recentCutoff)
          .order('submitted_at', { ascending: false }).limit(1);
        const attempt = attempts?.[0];
        if (attempt) {
          const totalMarks = (attempt as any).online_exams?.exam_questions?.reduce((s: number, q: any) => s + q.marks, 0) || 0;
          vars.last_test_score = `${attempt.total_marks_obtained || attempt.auto_score || 0}`;
          vars.total_marks = `${totalMarks}`;
          vars.test_summary = `${attempt.total_marks_obtained || 0}/${totalMarks}`;
          vars.test_date = attempt.submitted_at ? format(new Date(attempt.submitted_at), 'dd MMM yyyy') : '';
        }
      }

      if (type === 'weekly_report') {
        const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 });
        const weekEnd = endOfWeek(new Date(), { weekStartsOn: 1 });
        const weekStartStr = format(weekStart, 'yyyy-MM-dd');
        const weekEndStr = format(weekEnd, 'yyyy-MM-dd');

        // Attendance for the week
        const { data: att } = await supabase.from('attendance')
          .select('status').eq('student_id', bs.student_id)
          .gte('date', weekStartStr).lte('date', weekEndStr);
        const total = att?.length || 0;
        const present = att?.filter((a: any) => a.status === 'present').length || 0;
        vars.attendance_percentage = total > 0 ? `${Math.round((present / total) * 100)}` : '0';
        vars.total_classes = `${total}`;
        vars.present_count = `${present}`;

        // All tests this week
        const { data: weekAttempts } = await supabase.from('exam_attempts')
          .select('auto_score, total_marks_obtained, submitted_at, online_exams(exam_questions(marks))')
          .eq('student_id', bs.student_id).eq('is_submitted', true)
          .gte('submitted_at', weekStartStr).lte('submitted_at', weekEndStr)
          .order('submitted_at', { ascending: true });

        if (weekAttempts && weekAttempts.length > 0) {
          vars.weekly_test_count = `${weekAttempts.length}`;
          const summaries = weekAttempts.map((att: any, idx: number) => {
            const totalMarks = att.online_exams?.exam_questions?.reduce((s: number, q: any) => s + q.marks, 0) || 0;
            const scored = att.total_marks_obtained || att.auto_score || 0;
            const date = att.submitted_at ? format(new Date(att.submitted_at), 'dd MMM') : '';
            return `Test ${idx + 1} (${date}): ${scored}/${totalMarks}`;
          });
          vars.test_summary = summaries.join(' | ');
          vars.weekly_test_summary = summaries.join(' | ');
        } else {
          vars.weekly_test_count = '0';
          vars.test_summary = 'No tests this week';
          vars.weekly_test_summary = 'No tests this week';
        }

        // Fee status
        const { data: installments } = await supabase.from('fee_installments')
          .select('amount, paid_amount').eq('student_id', bs.student_id)
          .in('status', ['pending', 'overdue', 'partial']);
        const totalDue = installments?.reduce((sum: number, i: any) => sum + (i.amount - (i.paid_amount || 0)), 0) || 0;
        vars.fee_status = totalDue > 0 ? `₹${totalDue} pending` : 'All paid';
        vars.fee_due = `${totalDue}`;
      }

      const messageBody = applyTemplate(templateBody, vars);

      // Log to whatsapp_log
      await supabase.from('whatsapp_log').insert({
        template_id: template_id,
        student_id: bs.student_id,
        recipient_phone: phone,
        recipient_name: s.name,
        message_body: messageBody,
        category: type,
        status: 'pending',
        sent_by: user.id,
        batch_id: batch_id || null,
      });

      messages.push({
        studentId: bs.student_id,
        studentName: s.name,
        phone,
        messageBody,
      });
    }

    return new Response(JSON.stringify({ success: true, count: messages.length, messages }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error: any) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
