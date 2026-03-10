import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Users, CalendarCheck, BookOpen, GraduationCap, ClipboardList, Plus, AlertTriangle, UserPlus, PhoneCall, RefreshCw, Copy, Check, ShieldCheck, IndianRupee, BarChart3 } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from 'recharts';
import { useToast } from '@/hooks/use-toast';
import { useQuery } from '@tanstack/react-query';

function generateCredentials(name: string, phone: string) {
  const cleanName = name.toLowerCase().trim().replace(/\s+/g, '.');
  const phoneSuffix = phone ? phone.slice(-4) : Math.floor(1000 + Math.random() * 9000).toString();
  return {
    studentEmail: `${cleanName}.${phoneSuffix}@pinnacle.student`,
    studentPassword: 'Student@123',
    parentEmail: `parent.${cleanName}.${phoneSuffix}@pinnacle.parent`,
    parentPassword: 'Parent@123',
  };
}

async function fetchAdminDashboardData() {
  const today = new Date().toISOString().split('T')[0];
  const sevenDaysAgo = new Date(Date.now() - 7 * 86400000).toISOString().split('T')[0];

  const [studentsRes, batchesRes, teachersRes, coursesRes, attendanceRes, recentRes, testsRes, leadsRes, pendingRes, paymentsRes, attendanceData, recentTests, unsyncedData] = await Promise.all([
    supabase.from('students').select('id', { count: 'exact', head: true }),
    supabase.from('batches').select('id', { count: 'exact', head: true }).eq('is_active', true),
    supabase.from('user_roles').select('id', { count: 'exact', head: true }).eq('role', 'teacher'),
    supabase.from('courses').select('id', { count: 'exact', head: true }),
    supabase.from('attendance').select('id', { count: 'exact', head: true }).eq('date', today),
    supabase.from('students').select('id, name, father_name, created_at').order('created_at', { ascending: false }).limit(5),
    supabase.from('tests').select('id, name, date, subject, batches(name)').gte('date', today).order('date', { ascending: true }).limit(5),
    supabase.from('leads').select('id', { count: 'exact', head: true }).in('stage', ['new_inquiry', 'contacted']),
    supabase.from('fee_installments').select('amount').eq('status', 'pending'),
    supabase.from('fee_payments').select('amount, payment_date').eq('payment_date', today),
    supabase.from('attendance').select('date, status').gte('date', sevenDaysAgo).lte('date', today),
    supabase.from('tests').select('id, name, subject, total_marks, batch_id, batches(name)').order('created_at', { ascending: false }).limit(6),
    supabase.from('students').select('id, name, phone, father_name, student_user_id, parent_user_id').or('student_user_id.is.null,parent_user_id.is.null'),
  ]);

  const pendingFees = (pendingRes.data || []).reduce((s: number, i: any) => s + Number(i.amount), 0);
  const todayCollection = (paymentsRes.data || []).reduce((s: number, p: any) => s + Number(p.amount), 0);

  // Attendance trend
  let attendanceTrend: any[] = [];
  if (attendanceData.data) {
    const byDate: Record<string, { present: number; absent: number; total: number }> = {};
    attendanceData.data.forEach((a: any) => {
      if (!byDate[a.date]) byDate[a.date] = { present: 0, absent: 0, total: 0 };
      byDate[a.date].total++;
      if (a.status === 'present' || a.status === 'late') byDate[a.date].present++;
      else byDate[a.date].absent++;
    });
    attendanceTrend = Object.entries(byDate).sort(([a], [b]) => a.localeCompare(b)).map(([date, d]) => ({
      date: new Date(date).toLocaleDateString('en', { month: 'short', day: 'numeric' }),
      percentage: d.total > 0 ? Math.round((d.present / d.total) * 100) : 0,
      present: d.present, absent: d.absent,
    }));
  }

  // Test performance
  let testPerformance: any[] = [];
  if (recentTests.data && recentTests.data.length > 0) {
    const testIds = recentTests.data.map((t: any) => t.id);
    const { data: scores } = await supabase.from('test_scores').select('test_id, marks_obtained').in('test_id', testIds);
    testPerformance = recentTests.data.map((t2: any) => {
      const testScores = (scores || []).filter((s: any) => s.test_id === t2.id);
      const avg = testScores.length > 0 ? Math.round(testScores.reduce((sum: number, s: any) => sum + (s.marks_obtained || 0), 0) / testScores.length) : 0;
      return { name: t2.name?.substring(0, 15), average: avg, total: t2.total_marks, batch: (t2.batches as any)?.name };
    });
  }

  return {
    stats: {
      students: studentsRes.count || 0,
      batches: batchesRes.count || 0,
      teachers: teachersRes.count || 0,
      courses: coursesRes.count || 0,
      todayAttendance: attendanceRes.count || 0,
      newLeads: leadsRes.count || 0,
      pendingFees,
      todayCollection,
    },
    recentStudents: recentRes.data || [],
    upcomingTests: testsRes.data || [],
    attendanceTrend,
    testPerformance,
    unsyncedStudents: unsyncedData.data || [],
  };
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-8 w-64" />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[...Array(8)].map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
      </div>
      <Skeleton className="h-20 rounded-xl" />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Skeleton className="h-72 rounded-xl" />
        <Skeleton className="h-72 rounded-xl" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Skeleton className="h-48 rounded-xl" />
        <Skeleton className="h-48 rounded-xl" />
      </div>
    </div>
  );
}

export default function AdminDashboard() {
  const { t, language } = useLanguage();
  const { profile } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [syncing, setSyncing] = useState(false);
  const [syncResults, setSyncResults] = useState<any[]>([]);
  const [showSyncResults, setShowSyncResults] = useState(false);
  const [copied, setCopied] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: fetchAdminDashboardData,
    staleTime: 3 * 60 * 1000,
  });

  const handleSyncAccounts = async () => {
    const unsyncedStudents = data?.unsyncedStudents || [];
    if (unsyncedStudents.length === 0) return;
    setSyncing(true);
    const results: any[] = [];
    try {
      for (const student of unsyncedStudents) {
        const creds = generateCredentials(student.name, student.phone || '');
        const updates: any = {};
        let studentCreated = false;
        let parentCreated = false;

        if (!student.student_user_id) {
          const { data: sRes, error: sErr } = await supabase.functions.invoke('create-user', {
            body: { email: creds.studentEmail, password: creds.studentPassword, full_name: student.name, role: 'student' },
          });
          if (!sErr && sRes?.user) { updates.student_user_id = sRes.user.id; studentCreated = true; }
        }

        if (!student.parent_user_id) {
          const parentName = student.father_name ? `${student.father_name} (Parent)` : `Parent of ${student.name}`;
          const { data: pRes, error: pErr } = await supabase.functions.invoke('create-user', {
            body: { email: creds.parentEmail, password: creds.parentPassword, full_name: parentName, role: 'parent' },
          });
          if (!pErr && pRes?.user) { updates.parent_user_id = pRes.user.id; parentCreated = true; }
        }

        if (Object.keys(updates).length > 0) {
          await supabase.from('students').update(updates).eq('id', student.id);
        }

        results.push({
          name: student.name,
          studentEmail: studentCreated ? creds.studentEmail : null,
          parentEmail: parentCreated ? creds.parentEmail : null,
          studentPassword: studentCreated ? creds.studentPassword : null,
          parentPassword: parentCreated ? creds.parentPassword : null,
        });
      }
      setSyncResults(results);
      setShowSyncResults(true);
      toast({ title: t('credentials.autoGenerated'), description: `${results.length} students synced` });
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    } finally {
      setSyncing(false);
    }
  };

  const copyAllSyncResults = () => {
    const text = syncResults.map(r => {
      let lines = `Student: ${r.name}\n`;
      if (r.studentEmail) lines += `  Student Login: ${r.studentEmail} / ${r.studentPassword}\n`;
      if (r.parentEmail) lines += `  Parent Login: ${r.parentEmail} / ${r.parentPassword}\n`;
      return lines;
    }).join('\n');
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (isLoading || !data) {
    return <DashboardLayout><DashboardSkeleton /></DashboardLayout>;
  }

  const { stats, recentStudents, upcomingTests, attendanceTrend, testPerformance, unsyncedStudents } = data;

  const statCards = [
    { title: t('dashboard.totalStudents'), value: stats.students, icon: Users, color: 'text-blue-600 bg-blue-100', link: '/admin/students' },
    { title: t('dashboard.activeBatches'), value: stats.batches, icon: BookOpen, color: 'text-green-600 bg-green-100', link: '/admin/batches' },
    { title: t('dashboard.activeTeachers'), value: stats.teachers, icon: GraduationCap, color: 'text-purple-600 bg-purple-100', link: '/admin/teachers' },
    { title: t('dashboard.totalCourses'), value: stats.courses, icon: ClipboardList, color: 'text-orange-600 bg-orange-100', link: '/admin/courses' },
    { title: t('dashboard.totalAttendanceToday'), value: stats.todayAttendance, icon: CalendarCheck, color: 'text-teal-600 bg-teal-100', link: '/admin/attendance' },
    { title: t('dashboard.newInquiries'), value: stats.newLeads, icon: PhoneCall, color: 'text-pink-600 bg-pink-100', link: '/admin/leads' },
    { title: language === 'hi' ? 'बकाया फीस' : 'Pending Fees', value: `₹${stats.pendingFees.toLocaleString()}`, icon: IndianRupee, color: 'text-amber-600 bg-amber-100', link: '/finance/reports' },
    { title: language === 'hi' ? 'आज का संग्रह' : "Today's Collection", value: `₹${stats.todayCollection.toLocaleString()}`, icon: IndianRupee, color: 'text-emerald-600 bg-emerald-100', link: '/finance/collect' },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">{t('dashboard.welcome')}, {profile?.full_name || ''} 👋</h1>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-4 gap-4">
          {statCards.map((card) => (
            <Card key={card.title} className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => navigate(card.link)}>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-xs font-medium text-muted-foreground">{card.title}</CardTitle>
                <div className={`h-8 w-8 rounded-lg flex items-center justify-center ${card.color}`}>
                  <card.icon className="h-4 w-4" />
                </div>
              </CardHeader>
              <CardContent><div className="text-2xl font-bold">{card.value}</div></CardContent>
            </Card>
          ))}
        </div>

        {/* Quick Actions */}
        <Card>
          <CardHeader><CardTitle className="text-lg">{t('dashboard.quickActions')}</CardTitle></CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-3">
              <Button onClick={() => navigate('/admin/students')} variant="outline"><Plus className="h-4 w-4 mr-1" />{t('students.addStudent')}</Button>
              <Button onClick={() => navigate('/admin/batches')} variant="outline"><Plus className="h-4 w-4 mr-1" />{t('batches.addBatch')}</Button>
              <Button onClick={() => navigate('/admin/teachers')} variant="outline"><Plus className="h-4 w-4 mr-1" />{t('teachers.addTeacher')}</Button>
              <Button onClick={() => navigate('/admin/leads')} variant="outline"><UserPlus className="h-4 w-4 mr-1" />{t('leads.addLead')}</Button>
              <Button onClick={() => navigate('/admin/attendance')} variant="outline"><CalendarCheck className="h-4 w-4 mr-1" />{t('attendance.markAttendance')}</Button>
              <Button onClick={() => navigate('/finance')} variant="outline"><IndianRupee className="h-4 w-4 mr-1" />{language === 'hi' ? 'फाइनेंस' : 'Finance'}</Button>
              <Button onClick={() => navigate('/finance/structures')} variant="outline"><ClipboardList className="h-4 w-4 mr-1" />{language === 'hi' ? 'शुल्क संरचना' : 'Fee Structures'}</Button>
              <Button onClick={() => navigate('/finance/collect')} variant="outline"><IndianRupee className="h-4 w-4 mr-1" />{language === 'hi' ? 'शुल्क संग्रह' : 'Collect Fees'}</Button>
              <Button onClick={() => navigate('/finance/reports')} variant="outline"><BarChart3 className="h-4 w-4 mr-1" />{language === 'hi' ? 'रिपोर्ट' : 'Fee Reports'}</Button>
            </div>
          </CardContent>
        </Card>

        {/* Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader><CardTitle className="text-lg">{t('dashboard.attendanceTrend')}</CardTitle></CardHeader>
            <CardContent>
              {attendanceTrend.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">{t('common.noData')}</p>
              ) : (
                <ResponsiveContainer width="100%" height={250}>
                  <LineChart data={attendanceTrend}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" fontSize={12} />
                    <YAxis domain={[0, 100]} fontSize={12} />
                    <Tooltip />
                    <Line type="monotone" dataKey="percentage" stroke="hsl(var(--primary))" strokeWidth={2} name="%" />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-lg">{t('dashboard.testPerformance')}</CardTitle></CardHeader>
            <CardContent>
              {testPerformance.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">{t('common.noData')}</p>
              ) : (
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={testPerformance}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" fontSize={11} />
                    <YAxis fontSize={12} />
                    <Tooltip />
                    <Bar dataKey="average" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} name={t('tests.batchAverage')} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader><CardTitle className="text-lg">{t('dashboard.recentStudents')}</CardTitle></CardHeader>
            <CardContent>
              {recentStudents.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t('common.noData')}</p>
              ) : (
                <div className="space-y-3">
                  {recentStudents.map((s: any) => (
                    <div key={s.id} className="flex items-center justify-between py-2 border-b last:border-0">
                      <div>
                        <p className="font-medium text-sm">{s.name}</p>
                        <p className="text-xs text-muted-foreground">{s.father_name || ''}</p>
                      </div>
                      <p className="text-xs text-muted-foreground">{new Date(s.created_at).toLocaleDateString()}</p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-lg">{t('dashboard.upcomingTests')}</CardTitle></CardHeader>
            <CardContent>
              {upcomingTests.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t('common.noData')}</p>
              ) : (
                <div className="space-y-3">
                  {upcomingTests.map((test: any) => (
                    <div key={test.id} className="flex items-center justify-between py-2 border-b last:border-0">
                      <div>
                        <p className="font-medium text-sm">{test.name}</p>
                        <p className="text-xs text-muted-foreground">{test.subject} • {(test as any).batches?.name}</p>
                      </div>
                      <p className="text-xs text-muted-foreground">{test.date}</p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Sync Accounts Card */}
        {unsyncedStudents.length > 0 && (
          <Card className="border-orange-200 bg-orange-50 dark:bg-orange-950/20 dark:border-orange-800">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-orange-600" />
                {t('credentials.syncAccounts')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground mb-3">
                {unsyncedStudents.length} {t('credentials.unsyncedDescription')}
              </p>
              <div className="flex flex-wrap gap-2 mb-4">
                {unsyncedStudents.slice(0, 8).map((s: any) => (
                  <Badge key={s.id} variant="outline">{s.name}</Badge>
                ))}
                {unsyncedStudents.length > 8 && <Badge variant="secondary">+{unsyncedStudents.length - 8} more</Badge>}
              </div>
              <Button onClick={handleSyncAccounts} disabled={syncing}>
                <RefreshCw className={`h-4 w-4 mr-1 ${syncing ? 'animate-spin' : ''}`} />
                {syncing ? t('common.processing') : t('credentials.syncAll')}
              </Button>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Sync Results Dialog */}
      <Dialog open={showSyncResults} onOpenChange={setShowSyncResults}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-green-600" />
              {t('credentials.autoGenerated')}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            {syncResults.map((r, i) => (
              <div key={i} className="border rounded-lg p-3 text-sm space-y-1">
                <p className="font-medium">{r.name}</p>
                {r.studentEmail && <p className="text-muted-foreground">🎓 {r.studentEmail} / {r.studentPassword}</p>}
                {r.parentEmail && <p className="text-muted-foreground">👨‍👩‍👧 {r.parentEmail} / {r.parentPassword}</p>}
              </div>
            ))}
          </div>
          <Button onClick={copyAllSyncResults} variant="outline" className="w-full">
            {copied ? <Check className="h-4 w-4 mr-1" /> : <Copy className="h-4 w-4 mr-1" />}
            {copied ? t('common.copied') : t('credentials.copyAll')}
          </Button>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}