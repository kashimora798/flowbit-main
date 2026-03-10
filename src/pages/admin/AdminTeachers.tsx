import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { Plus, Upload, Eye } from 'lucide-react';

export default function AdminTeachers() {
  const { t, language } = useLanguage();
  const { toast } = useToast();
  const { session } = useAuth();
  const [teachers, setTeachers] = useState<any[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [bulkDialogOpen, setBulkDialogOpen] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailTeacher, setDetailTeacher] = useState<any>(null);
  const [detailData, setDetailData] = useState<any>(null);
  const [form, setForm] = useState({
    full_name: '', email: '', password: '', phone: '',
    qualification: '', experience_years: '', employee_id: '', subject_expertise: '',
  });
  const [creating, setCreating] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [bulkCreating, setBulkCreating] = useState(false);

  const fetchTeachers = async () => {
    const { data: roles } = await supabase.from('user_roles').select('user_id').eq('role', 'teacher');
    if (roles && roles.length > 0) {
      const ids = roles.map(r => r.user_id);
      const { data: profiles } = await supabase.from('profiles').select('*').in('id', ids);
      const { data: batchTeachers } = await supabase.from('batch_teachers').select('teacher_id, subject, batches(name)').in('teacher_id', ids);
      const { data: teacherDetails } = await supabase.from('teacher_details').select('*').in('user_id', ids);
      const teachersWithBatches = (profiles || []).map(p => ({
        ...p,
        assignedBatches: (batchTeachers || []).filter(bt => bt.teacher_id === p.id),
        details: (teacherDetails || []).find(td => td.user_id === p.id),
      }));
      setTeachers(teachersWithBatches);
    } else {
      setTeachers([]);
    }
  };

  useEffect(() => { fetchTeachers(); }, []);

  const handleCreateTeacher = async () => {
    if (!form.full_name.trim()) {
      toast({ title: t('common.error'), description: 'Name is required', variant: 'destructive' }); return;
    }
    if (!form.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      toast({ title: t('common.error'), description: 'Valid email is required', variant: 'destructive' }); return;
    }
    if (!form.password || form.password.length < 6) {
      toast({ title: t('common.error'), description: 'Password must be at least 6 characters', variant: 'destructive' }); return;
    }
    if (form.phone && !/^\d{10,15}$/.test(form.phone.replace(/[\s-]/g, ''))) {
      toast({ title: t('common.error'), description: 'Invalid phone number', variant: 'destructive' }); return;
    }
    setCreating(true);
    try {
      const response = await supabase.functions.invoke('create-user', {
        body: { email: form.email, password: form.password, full_name: form.full_name, phone: form.phone, role: 'teacher' },
      });
      if (response.error) throw new Error(response.error.message);
      if (response.data?.error) throw new Error(response.data.error);
      const userId = response.data.user?.id;

      // Save teacher details
      if (userId) {
        const empId = form.employee_id || `EMP-${String(Date.now()).slice(-6)}`;
        await supabase.from('teacher_details').insert({
          user_id: userId,
          qualification: form.qualification || null,
          experience_years: form.experience_years ? parseInt(form.experience_years) : null,
          employee_id: empId,
          subject_expertise: form.subject_expertise ? form.subject_expertise.split(',').map(s => s.trim()) : null,
        });
      }

      toast({ title: t('teachers.accountCreated') });
      setDialogOpen(false);
      setForm({ full_name: '', email: '', password: '', phone: '', qualification: '', experience_years: '', employee_id: '', subject_expertise: '' });
      fetchTeachers();
    } catch (err: any) {
      toast({ title: t('common.error'), description: err.message, variant: 'destructive' });
    } finally {
      setCreating(false);
    }
  };

  const handleBulkCreate = async () => {
    if (!bulkText.trim()) return;
    setBulkCreating(true);
    try {
      const lines = bulkText.trim().split('\n').filter(l => l.trim());
      const users = lines.map(line => {
        const parts = line.split(',').map(s => s.trim());
        return { full_name: parts[0], email: parts[1], password: parts[2] || 'Teacher@123', phone: parts[3] || '', role: 'teacher' as const };
      }).filter(u => u.full_name && u.email);

      if (users.length === 0) {
        toast({ title: t('common.error'), description: 'No valid entries', variant: 'destructive' });
        return;
      }

      const response = await supabase.functions.invoke('create-user', { body: { users } });
      if (response.error) throw new Error(response.error.message);

      const { results = [], errors = [] } = response.data || {};
      toast({
        title: t('common.success'),
        description: `${results.length} ${t('bulk.accountsCreated')}${errors.length > 0 ? `, ${errors.length} ${t('bulk.failed')}` : ''}`,
      });
      if (errors.length > 0) console.warn('Bulk creation errors:', errors);
      setBulkDialogOpen(false);
      setBulkText('');
      fetchTeachers();
    } catch (err: any) {
      toast({ title: t('common.error'), description: err.message, variant: 'destructive' });
    } finally {
      setBulkCreating(false);
    }
  };

  const viewTeacher = async (teacher: any) => {
    setDetailTeacher(teacher);
    // Fetch assigned batches with student counts
    const { data: bt } = await supabase.from('batch_teachers').select('batch_id, subject, batches(name, id)').eq('teacher_id', teacher.id);
    const batchIds = bt?.map(b => b.batch_id) || [];
    let studentCounts: Record<string, number> = {};
    if (batchIds.length > 0) {
      const { data: bs } = await supabase.from('batch_students').select('batch_id').in('batch_id', batchIds);
      (bs || []).forEach(b => { studentCounts[b.batch_id] = (studentCounts[b.batch_id] || 0) + 1; });
    }
    setDetailData({ batches: bt || [], studentCounts });
    setDetailOpen(true);
  };

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">{t('teachers.title')}</h1>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setBulkDialogOpen(true)}>
              <Upload className="h-4 w-4 mr-1" />{t('bulk.bulkAdd')}
            </Button>
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button onClick={() => setForm({ full_name: '', email: '', password: '', phone: '', qualification: '', experience_years: '', employee_id: '', subject_expertise: '' })}>
                  <Plus className="h-4 w-4 mr-1" />{t('teachers.addTeacher')}
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-lg">
                <DialogHeader><DialogTitle>{t('teachers.createAccount')}</DialogTitle></DialogHeader>
                <div className="space-y-4 max-h-[60vh] overflow-y-auto">
                  <div className="space-y-2"><Label>{t('auth.fullName')} *</Label><Input value={form.full_name} onChange={e => setForm({ ...form, full_name: e.target.value })} /></div>
                  <div className="space-y-2"><Label>{t('common.email')} *</Label><Input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></div>
                  <div className="space-y-2"><Label>{t('auth.password')} *</Label><Input type="password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} minLength={6} /></div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2"><Label>{t('common.phone')}</Label><Input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></div>
                    <div className="space-y-2"><Label>{language === 'hi' ? 'कर्मचारी ID' : 'Employee ID'}</Label><Input placeholder="Auto-generated" value={form.employee_id} onChange={e => setForm({ ...form, employee_id: e.target.value })} /></div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2"><Label>{language === 'hi' ? 'योग्यता' : 'Qualification'}</Label><Input placeholder="M.Sc, B.Ed" value={form.qualification} onChange={e => setForm({ ...form, qualification: e.target.value })} /></div>
                    <div className="space-y-2"><Label>{language === 'hi' ? 'अनुभव (वर्ष)' : 'Experience (Years)'}</Label><Input type="number" value={form.experience_years} onChange={e => setForm({ ...form, experience_years: e.target.value })} /></div>
                  </div>
                  <div className="space-y-2"><Label>{language === 'hi' ? 'विषय विशेषज्ञता' : 'Subject Expertise'}</Label><Input placeholder="Physics, Mathematics" value={form.subject_expertise} onChange={e => setForm({ ...form, subject_expertise: e.target.value })} /></div>
                  <Button onClick={handleCreateTeacher} className="w-full" disabled={creating}>
                    {creating ? t('common.loading') : t('teachers.createAccount')}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {/* Bulk Create Dialog */}
        <Dialog open={bulkDialogOpen} onOpenChange={setBulkDialogOpen}>
          <DialogContent className="max-w-lg">
            <DialogHeader><DialogTitle>{t('bulk.bulkAddTeachers')}</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">{t('bulk.teacherCsvHint')}</p>
              <Textarea rows={8} placeholder={`Rajesh Sharma, rajesh@email.com, Pass@123, 9876543210\nAnita Verma, anita@email.com, Pass@123`} value={bulkText} onChange={e => setBulkText(e.target.value)} />
              <Button onClick={handleBulkCreate} className="w-full" disabled={bulkCreating}>
                {bulkCreating ? t('common.loading') : t('bulk.createAll')}
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        <Card>
          <CardContent className="p-0 overflow-x-auto">
            <Table>
              <TableHeader><TableRow>
                <TableHead>{language === 'hi' ? 'कर्मचारी ID' : 'Emp ID'}</TableHead>
                <TableHead>{t('common.name')}</TableHead>
                <TableHead>{t('common.email')}</TableHead>
                <TableHead>{t('common.phone')}</TableHead>
                <TableHead>{language === 'hi' ? 'योग्यता' : 'Qualification'}</TableHead>
                <TableHead>{t('teachers.assignedBatches')}</TableHead>
                <TableHead>{t('common.actions')}</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {teachers.length === 0 ? (
                  <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">{t('common.noData')}</TableCell></TableRow>
                ) : teachers.map(teacher => (
                  <TableRow key={teacher.id}>
                    <TableCell className="font-mono text-xs">{teacher.details?.employee_id || '-'}</TableCell>
                    <TableCell className="font-medium">{teacher.full_name}</TableCell>
                    <TableCell>{teacher.email || '-'}</TableCell>
                    <TableCell>{teacher.phone || '-'}</TableCell>
                    <TableCell>{teacher.details?.qualification || '-'}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {teacher.assignedBatches?.length > 0
                          ? teacher.assignedBatches.map((ab: any, i: number) => (
                              <Badge key={i} variant="secondary">{(ab.batches as any)?.name}{ab.subject ? ` (${ab.subject})` : ''}</Badge>
                            ))
                          : <span className="text-muted-foreground text-sm">-</span>
                        }
                      </div>
                    </TableCell>
                    <TableCell>
                      <Button variant="ghost" size="icon" onClick={() => viewTeacher(teacher)}><Eye className="h-4 w-4" /></Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Teacher Detail Dialog */}
        <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
          <DialogContent className="max-w-lg">
            <DialogHeader><DialogTitle>{detailTeacher?.full_name}</DialogTitle></DialogHeader>
            {detailTeacher && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div><span className="text-muted-foreground">{t('common.email')}:</span> <strong>{detailTeacher.email}</strong></div>
                  <div><span className="text-muted-foreground">{t('common.phone')}:</span> <strong>{detailTeacher.phone || '-'}</strong></div>
                  <div><span className="text-muted-foreground">{language === 'hi' ? 'कर्मचारी ID' : 'Employee ID'}:</span> <strong>{detailTeacher.details?.employee_id || '-'}</strong></div>
                  <div><span className="text-muted-foreground">{language === 'hi' ? 'योग्यता' : 'Qualification'}:</span> <strong>{detailTeacher.details?.qualification || '-'}</strong></div>
                  <div><span className="text-muted-foreground">{language === 'hi' ? 'अनुभव' : 'Experience'}:</span> <strong>{detailTeacher.details?.experience_years ? `${detailTeacher.details.experience_years} yrs` : '-'}</strong></div>
                  <div><span className="text-muted-foreground">{language === 'hi' ? 'विषय' : 'Expertise'}:</span> <strong>{detailTeacher.details?.subject_expertise?.join(', ') || '-'}</strong></div>
                </div>
                {detailData?.batches?.length > 0 && (
                  <div>
                    <p className="text-sm font-medium mb-2">{t('teachers.assignedBatches')}</p>
                    <div className="space-y-1">
                      {detailData.batches.map((b: any, i: number) => (
                        <div key={i} className="flex justify-between items-center p-2 rounded bg-muted/50 text-sm">
                          <span>{(b.batches as any)?.name}{b.subject ? ` — ${b.subject}` : ''}</span>
                          <Badge variant="outline">{detailData.studentCounts[b.batch_id] || 0} {language === 'hi' ? 'छात्र' : 'students'}</Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}