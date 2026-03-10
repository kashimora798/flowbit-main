import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { WhatsAppBulkSender, WhatsAppRecipient } from '@/components/WhatsAppBulkSender';

export default function TeacherAttendance() {
  const { t } = useLanguage();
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

  useEffect(() => {
    if (!user) return;
    supabase.from('batch_teachers').select('batch_id, batches(id, name)').eq('teacher_id', user.id)
      .then(({ data }) => setBatches(data?.map(d => d.batches).filter(Boolean) || []));
  }, [user]);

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

  const handleSave = async () => {
    setSaving(true);
    try {
      const records = students.map(s => ({
        student_id: s.id, batch_id: selectedBatch, date, status: attendance[s.id] || 'present', marked_by: user?.id,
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

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">{t('attendance.markAttendance')}</h1>
        <div className="flex flex-col sm:flex-row gap-4">
          <Select value={selectedBatch} onValueChange={setSelectedBatch}>
            <SelectTrigger className="w-full sm:w-64"><SelectValue placeholder={t('attendance.selectBatch')} /></SelectTrigger>
            <SelectContent>{batches.map((b: any) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}</SelectContent>
          </Select>
          <Input type="date" value={date} onChange={e => setDate(e.target.value)} className="w-full sm:w-48" />
        </div>
        {selectedBatch && students.length > 0 && (
          <>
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
                            <Badge variant={attendance[s.id] === 'absent' ? 'destructive' : attendance[s.id] === 'late' ? 'secondary' : 'default'}>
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
            <Button onClick={handleSave} disabled={saving}>{saving ? t('common.loading') : t('common.submit')}</Button>
          </>
        )}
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
