import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { CalendarCheck, FileText, TrendingUp, Clock } from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';

export default function ParentDashboard() {
  const { t, language } = useLanguage();
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [children, setChildren] = useState<any[]>([]);
  const [attendanceStats, setAttendanceStats] = useState({ present: 0, absent: 0, late: 0 });
  const [latestScores, setLatestScores] = useState<any[]>([]);
  const [pendingFees, setPendingFees] = useState(0);
  const [upcomingSchedule, setUpcomingSchedule] = useState<any[]>([]);

  useEffect(() => {
    if (!user) return;
    const fetch = async () => {
      const { data: kids } = await supabase.from('students').select('*').eq('parent_user_id', user.id);
      setChildren(kids || []);
      if (kids && kids.length > 0) {
        const studentIds = kids.map(k => k.id);
        const { data: att } = await supabase.from('attendance').select('status').in('student_id', studentIds);
        if (att && att.length > 0) {
          const present = att.filter(a => a.status === 'present').length;
          const absent = att.filter(a => a.status === 'absent').length;
          const late = att.filter(a => a.status === 'late').length;
          setAttendanceStats({ present, absent, late });
        }
        const { data: scores } = await supabase.from('test_scores').select('*, tests(name, total_marks)').in('student_id', studentIds).order('created_at', { ascending: false }).limit(5);
        setLatestScores(scores || []);
        const { data: inst } = await supabase.from('fee_installments').select('amount').in('student_id', studentIds).eq('status', 'pending');
        setPendingFees((inst || []).reduce((s: number, i: any) => s + Number(i.amount), 0));

        // Fetch upcoming timetable
        const { data: batchStudents } = await supabase.from('batch_students').select('batch_id').in('student_id', studentIds);
        const batchIds = [...new Set((batchStudents || []).map(b => b.batch_id))];
        if (batchIds.length > 0) {
          const today = new Date().getDay(); // 0=Sun, 1=Mon...
          const { data: slots } = await supabase.from('timetable_slots').select('*').in('batch_id', batchIds).eq('day_of_week', today).eq('is_active', true).order('start_time');
          setUpcomingSchedule(slots || []);
        }
      }
    };
    fetch();
  }, [user]);

  const total = attendanceStats.present + attendanceStats.absent + attendanceStats.late;
  const attendancePercent = total ? Math.round((attendanceStats.present / total) * 100) : 0;

  const pieData = [
    { name: t('attendance.present'), value: attendanceStats.present, color: 'hsl(var(--primary))' },
    { name: t('attendance.absent'), value: attendanceStats.absent, color: 'hsl(var(--destructive))' },
    { name: t('attendance.late'), value: attendanceStats.late, color: 'hsl(var(--muted-foreground))' },
  ].filter(d => d.value > 0);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <h1 className="text-2xl font-bold">{t('dashboard.welcome')}, {profile?.full_name || ''} 👋</h1>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{t('dashboard.attendanceSummary')}</CardTitle>
              <CalendarCheck className="h-5 w-5 text-primary" />
            </CardHeader>
            <CardContent><div className="text-3xl font-bold">{attendancePercent}%</div></CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{t('dashboard.latestScores')}</CardTitle>
              <FileText className="h-5 w-5 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{latestScores.length > 0 ? `${latestScores[0].marks_obtained}/${latestScores[0].tests?.total_marks}` : '-'}</div>
            </CardContent>
          </Card>
          <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => navigate('/parent/fees')}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{t('dashboard.feeStatus')}</CardTitle>
              <TrendingUp className="h-5 w-5 text-amber-600" />
            </CardHeader>
            <CardContent><div className="text-2xl font-bold">₹{pendingFees.toLocaleString()}</div><p className="text-xs text-muted-foreground">{t('dashboard.pending')}</p></CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Attendance Pie */}
          {pieData.length > 0 && (
            <Card>
              <CardHeader><CardTitle className="text-lg">{t('dashboard.attendanceSummary')}</CardTitle></CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={3}>
                      {pieData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
                <div className="flex justify-center gap-4 mt-2">
                  {pieData.map(d => (
                    <div key={d.name} className="flex items-center gap-1 text-xs">
                      <div className="h-2 w-2 rounded-full" style={{ backgroundColor: d.color }} />
                      {d.name}: {d.value}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Children */}
          <Card>
            <CardHeader><CardTitle className="text-lg">{t('dashboard.childPerformance')}</CardTitle></CardHeader>
            <CardContent>
              <div className="space-y-2">
                {children.length === 0 ? (
                  <p className="text-muted-foreground text-sm text-center py-4">{t('common.noData')}</p>
                ) : children.map(c => (
                  <div key={c.id} className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                    <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center text-sm font-bold text-primary">
                      {c.name?.charAt(0)?.toUpperCase()}
                    </div>
                    <div>
                      <p className="font-medium">{c.name}</p>
                      <p className="text-xs text-muted-foreground">{c.father_name ? `${t('students.fatherName')}: ${c.father_name}` : ''}</p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Latest scores list */}
              {latestScores.length > 0 && (
                <div className="mt-4 space-y-2">
                  <p className="text-sm font-medium">{t('dashboard.latestScores')}</p>
                  {latestScores.map(s => (
                    <div key={s.id} className="flex justify-between items-center text-sm p-2 rounded bg-muted/30">
                      <span>{s.tests?.name}</span>
                      <span className="font-medium">{s.marks_obtained}/{s.tests?.total_marks}</span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Upcoming Schedule */}
          <Card>
            <CardHeader><CardTitle className="text-lg flex items-center gap-2"><Clock className="h-5 w-5" />{language === 'hi' ? 'आज का शेड्यूल' : "Today's Schedule"}</CardTitle></CardHeader>
            <CardContent>
              {upcomingSchedule.length === 0 ? (
                <p className="text-muted-foreground text-sm text-center py-4">{language === 'hi' ? 'आज कोई कक्षा नहीं' : 'No classes today'}</p>
              ) : (
                <div className="space-y-2">
                  {upcomingSchedule.map(slot => (
                    <div key={slot.id} className="flex items-center justify-between p-2 rounded-lg bg-muted/50">
                      <div>
                        <p className="font-medium text-sm">{slot.subject}</p>
                        <p className="text-xs text-muted-foreground">{slot.start_time?.slice(0, 5)} - {slot.end_time?.slice(0, 5)}</p>
                      </div>
                      <Badge variant="outline">{slot.start_time?.slice(0, 5)}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
}
