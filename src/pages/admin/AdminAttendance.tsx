import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { WhatsAppBulkSender, WhatsAppRecipient } from '@/components/WhatsAppBulkSender';

export default function AdminAttendance() {
  const { t, language } = useLanguage();
  const { toast } = useToast();
  const { user } = useAuth();
  const [batches, setBatches] = useState<any[]>([]);
  const [selectedBatch, setSelectedBatch] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [students, setStudents] = useState<any[]>([]);
  const [attendance, setAttendance] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [whatsappOpen, setWhatsappOpen] = useState(false);
  const [whatsappRecipients, setWhatsappRecipients] = useState<WhatsAppRecipient[]>([]);
  // Analytics state
  const [analyticsBatch, setAnalyticsBatch] = useState('');
  const [trendData, setTrendData] = useState<any[]>([]);
  const [batchSummary, setBatchSummary] = useState<any[]>([]);

  useEffect(() => {
    supabase.from('batches').select('id, name').eq('is_active', true).then(({ data }) => setBatches(data || []));
  }, []);

  useEffect(() => {
    if (!selectedBatch) return;
    const fetch = async () => {
      const { data: bs } = await supabase.from('batch_students').select('student_id, students(id, name)').eq('batch_id', selectedBatch);
      setStudents(bs?.map(b => b.students).filter(Boolean) || []);
      const { data: att } = await supabase.from('attendance').select('student_id, status').eq('batch_id', selectedBatch).eq('date', date);
      const map: Record<string, string> = {};
      att?.forEach(a => { map[a.student_id] = a.status; });
      setAttendance(map);
    };
    fetch();
  }, [selectedBatch, date]);

  // Fetch analytics
  useEffect(() => {
    const fetchAnalytics = async () => {
      // Batch-wise summary for all batches
      const summaries: any[] = [];
      for (const batch of batches) {
        const { data: att } = await supabase.from('attendance').select('status').eq('batch_id', batch.id);
        if (att && att.length > 0) {
          const present = att.filter(a => a.status === 'present').length;
          summaries.push({ name: batch.name, total: att.length, present, percent: Math.round((present / att.length) * 100) });
        }
      }
      setBatchSummary(summaries);
    };
    if (batches.length > 0) fetchAnalytics();
  }, [batches]);

  useEffect(() => {
    if (!analyticsBatch) return;
    const fetchTrend = async () => {
      const days: any[] = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date(); d.setDate(d.getDate() - i);
        const dateStr = d.toISOString().split('T')[0];
        const { data } = await supabase.from('attendance').select('status').eq('batch_id', analyticsBatch).eq('date', dateStr);
        const present = data?.filter(a => a.status === 'present').length || 0;
        const total = data?.length || 0;
        days.push({ date: dateStr.slice(5), present, total, percent: total ? Math.round((present / total) * 100) : 0 });
      }
      setTrendData(days);
    };
    fetchTrend();
  }, [analyticsBatch]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const records = students.map(s => ({
        student_id: s.id, batch_id: selectedBatch, date,
        status: attendance[s.id] || 'present', marked_by: user?.id,
      }));
      const { error } = await supabase.from('attendance').upsert(records, { onConflict: 'student_id,batch_id,date' });
      if (error) throw error;
      toast({ title: t('attendance.submitted') });

      // Build WhatsApp notifications for absent students
      const absentStudents = students.filter((s: any) => attendance[s.id] === 'absent');
      if (absentStudents.length > 0) {
        const absentIds = absentStudents.map((s: any) => s.id);
        const [{ data: studentData }, { data: instData }] = await Promise.all([
          supabase.from('students').select('id, name, phone, whatsapp, father_name').in('id', absentIds),
          supabase.from('institute_settings').select('name').limit(1).maybeSingle(),
        ]);

        const batchName = batches.find((b: any) => b.id === selectedBatch)?.name || '';
        const instituteName = instData?.name || '';

        let template = `Dear {{father_name}}, your ward *{{student_name}}* was marked *absent* on {{date}} in batch {{batch_name}}.\n\nPlease ensure regular attendance. - {{institute_name}}`;
        try {
          const { data: tpl } = await supabase
            .from('whatsapp_templates')
            .select('body')
            .eq('category', 'attendance')
            .eq('is_active', true)
            .limit(1)
            .maybeSingle();
          if (tpl?.body) template = tpl.body;
        } catch {}

        const recipients: WhatsAppRecipient[] = (studentData || []).map(s => ({
          studentName: s.name,
          phone: s.whatsapp || s.phone || '',
          message: template
            .replace(/\{\{student_name\}\}/g, s.name)
            .replace(/\{\{father_name\}\}/g, s.father_name || 'Parent')
            .replace(/\{\{date\}\}/g, date)
            .replace(/\{\{batch_name\}\}/g, batchName)
            .replace(/\{\{institute_name\}\}/g, instituteName),
          studentId: s.id,
        }));

        setWhatsappRecipients(recipients);
        setWhatsappOpen(true);
      }
    } catch (err: any) {
      toast({ title: t('common.error'), description: err.message, variant: 'destructive' });
    } finally { setSaving(false); }
  };

  const toggleStatus = (studentId: string) => {
    setAttendance(prev => {
      const current = prev[studentId] || 'present';
      const next = current === 'present' ? 'absent' : current === 'absent' ? 'late' : 'present';
      return { ...prev, [studentId]: next };
    });
  };

  const statusColor = (s: string) => s === 'present' ? 'default' : s === 'absent' ? 'destructive' : 'secondary';

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">{t('attendance.title')}</h1>

        <Tabs defaultValue="mark">
          <TabsList>
            <TabsTrigger value="mark">{t('attendance.markAttendance')}</TabsTrigger>
            <TabsTrigger value="analytics">{t('dashboard.attendanceSummary')}</TabsTrigger>
          </TabsList>

          <TabsContent value="mark" className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-4">
              <Select value={selectedBatch} onValueChange={setSelectedBatch}>
                <SelectTrigger className="w-full sm:w-64"><SelectValue placeholder={t('attendance.selectBatch')} /></SelectTrigger>
                <SelectContent>{batches.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}</SelectContent>
              </Select>
              <Input type="date" value={date} onChange={e => setDate(e.target.value)} className="w-full sm:w-48" />
            </div>
            {selectedBatch && students.length > 0 && (
              <>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => {
                    const allPresent: Record<string, string> = {};
                    students.forEach((s: any) => { allPresent[s.id] = 'present'; });
                    setAttendance(allPresent);
                  }}>
                    {language === 'hi' ? 'सभी उपस्थित' : 'Mark All Present'}
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => {
                    const allAbsent: Record<string, string> = {};
                    students.forEach((s: any) => { allAbsent[s.id] = 'absent'; });
                    setAttendance(allAbsent);
                  }}>
                    {language === 'hi' ? 'सभी अनुपस्थित' : 'Mark All Absent'}
                  </Button>
                </div>
                <Card>
                  <CardContent className="p-0 overflow-x-auto">
                    <Table>
                      <TableHeader><TableRow>
                        <TableHead>{t('students.studentName')}</TableHead>
                        <TableHead className="text-center">{t('common.status')}</TableHead>
                      </TableRow></TableHeader>
                      <TableBody>
                        {students.map((s: any) => (
                          <TableRow key={s.id}>
                            <TableCell className="font-medium">{s.name}</TableCell>
                            <TableCell className="text-center">
                              <Button variant="ghost" onClick={() => toggleStatus(s.id)}>
                                <Badge variant={statusColor(attendance[s.id] || 'present')}>
                                  {t(`attendance.${attendance[s.id] || 'present'}`)}
                                </Badge>
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
                <Button onClick={handleSave} disabled={saving} className="w-full sm:w-auto">
                  {saving ? t('common.loading') : t('common.submit')}
                </Button>
              </>
            )}
          </TabsContent>

          <TabsContent value="analytics" className="space-y-4">
            {/* Batch-wise summary */}
            {batchSummary.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {batchSummary.map(b => (
                  <Card key={b.name}>
                    <CardContent className="p-4">
                      <p className="font-semibold">{b.name}</p>
                      <p className="text-3xl font-bold text-primary">{b.percent}%</p>
                      <p className="text-xs text-muted-foreground">{b.present} / {b.total} {t('attendance.present').toLowerCase()}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}

            {/* Trend chart */}
            <Card>
              <CardHeader>
                <div className="flex items-center gap-4">
                  <CardTitle className="text-lg">{t('dashboard.attendanceTrend')}</CardTitle>
                  <Select value={analyticsBatch} onValueChange={setAnalyticsBatch}>
                    <SelectTrigger className="w-48"><SelectValue placeholder={t('attendance.selectBatch')} /></SelectTrigger>
                    <SelectContent>{batches.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </CardHeader>
              <CardContent>
                {trendData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={250}>
                    <LineChart data={trendData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="date" />
                      <YAxis domain={[0, 100]} />
                      <Tooltip />
                      <Line type="monotone" dataKey="percent" stroke="hsl(var(--primary))" strokeWidth={2} name={t('attendance.percentage')} />
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-center text-muted-foreground py-8">{analyticsBatch ? t('common.noData') : t('attendance.selectBatch')}</p>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
      <WhatsAppBulkSender
        open={whatsappOpen}
        onOpenChange={setWhatsappOpen}
        recipients={whatsappRecipients}
        title="Notify Absent Students via WhatsApp"
        batchId={selectedBatch}
        reportType="attendance"
      />
    </DashboardLayout>
  );
}
