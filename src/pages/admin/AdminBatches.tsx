import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useLanguage } from '@/contexts/LanguageContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SubjectSelect } from '@/components/SubjectSelect';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { Plus, Pencil, Trash2, Users, GraduationCap, UserPlus, UserMinus } from 'lucide-react';
import MultiBatchCreator from '@/components/admin/MultiBatchCreator';
import { autoAssignFeesToStudent } from '@/lib/autoAssignFees';

interface Batch {
  id: string; name: string; course_id: string | null; schedule: string | null;
  capacity: number | null; is_active: boolean | null; start_date: string | null; end_date: string | null;
  room_id: string | null; default_start_time: string | null; default_end_time: string | null;
  courses?: { name: string } | null;
}

export default function AdminBatches() {
  const { t } = useLanguage();
  const { toast } = useToast();
  const [batches, setBatches] = useState<Batch[]>([]);
  const [courses, setCourses] = useState<{ id: string; name: string }[]>([]);
  const [rooms, setRooms] = useState<{ id: string; name: string }[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Batch | null>(null);
  const [form, setForm] = useState({ name: '', course_id: '', schedule: '', capacity: '30', start_date: '', end_date: '', room_id: '', default_start_time: '', default_end_time: '' });

  // Manage students/teachers dialog
  const [manageBatch, setManageBatch] = useState<Batch | null>(null);
  const [manageOpen, setManageOpen] = useState(false);
  const [enrolledStudents, setEnrolledStudents] = useState<any[]>([]);
  const [assignedTeachers, setAssignedTeachers] = useState<any[]>([]);
  const [allStudents, setAllStudents] = useState<any[]>([]);
  const [allTeachers, setAllTeachers] = useState<any[]>([]);
  const [selectedStudent, setSelectedStudent] = useState('');
  const [selectedTeacher, setSelectedTeacher] = useState('');
  const [teacherSubject, setTeacherSubject] = useState('');

  const fetchData = async () => {
    const [b, c, r] = await Promise.all([
      supabase.from('batches').select('*, courses(name)').is('deleted_at', null).order('created_at', { ascending: false }),
      supabase.from('courses').select('id, name'),
      supabase.from('rooms').select('id, name').eq('is_active', true),
    ]);
    setBatches(b.data || []);
    setCourses(c.data || []);
    setRooms(r.data || []);
  };

  useEffect(() => { fetchData(); }, []);

  const handleSave = async () => {
    try {
      const payload: any = {
        name: form.name,
        course_id: form.course_id || null,
        schedule: form.schedule || null,
        capacity: parseInt(form.capacity) || 30,
        start_date: form.start_date || null,
        end_date: form.end_date || null,
        room_id: form.room_id || null,
        default_start_time: form.default_start_time || null,
        default_end_time: form.default_end_time || null,
      };
      if (editing) {
        const { error } = await supabase.from('batches').update(payload).eq('id', editing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('batches').insert(payload);
        if (error) throw error;
      }
      toast({ title: t('common.success') });
      setDialogOpen(false);
      setEditing(null);
      fetchData();
    } catch (err: any) {
      toast({ title: t('common.error'), description: err.message, variant: 'destructive' });
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm(t('common.confirmDelete'))) return;
    await supabase.from('batches').update({ deleted_at: new Date().toISOString() }).eq('id', id);
    fetchData();
  };

  const openManage = async (batch: Batch) => {
    setManageBatch(batch);
    setManageOpen(true);
    const [enrolled, teachers, students, teacherRoles] = await Promise.all([
      supabase.from('batch_students').select('id, student_id, students(name)').eq('batch_id', batch.id),
      supabase.from('batch_teachers').select('id, teacher_id, subject, profiles:teacher_id(full_name)').eq('batch_id', batch.id),
      supabase.from('students').select('id, name'),
      supabase.from('user_roles').select('user_id').eq('role', 'teacher'),
    ]);
    setEnrolledStudents(enrolled.data || []);
    setAssignedTeachers(teachers.data || []);
    setAllStudents(students.data || []);

    if (teacherRoles.data && teacherRoles.data.length > 0) {
      const ids = teacherRoles.data.map(r => r.user_id);
      const { data: profiles } = await supabase.from('profiles').select('id, full_name').in('id', ids);
      setAllTeachers(profiles || []);
    } else {
      setAllTeachers([]);
    }
  };

  const addStudentToBatch = async () => {
    if (!selectedStudent || !manageBatch) return;
    const { error } = await supabase.from('batch_students').insert({ batch_id: manageBatch.id, student_id: selectedStudent });
    if (error) { toast({ title: t('common.error'), description: error.message, variant: 'destructive' }); return; }
    
    // Auto-assign fee structure
    const result = await autoAssignFeesToStudent(selectedStudent, manageBatch.id);
    if (result.assigned) {
      toast({ title: t('common.success'), description: `Fee "${result.feeStructureName}" auto-assigned (${result.installmentCount} installments)` });
    }
    
    setSelectedStudent('');
    openManage(manageBatch);
  };

  const removeStudentFromBatch = async (enrollmentId: string) => {
    if (!manageBatch) return;
    await supabase.from('batch_students').delete().eq('id', enrollmentId);
    openManage(manageBatch);
  };

  const addTeacherToBatch = async () => {
    if (!selectedTeacher || !manageBatch) return;
    const { error } = await supabase.from('batch_teachers').insert({ batch_id: manageBatch.id, teacher_id: selectedTeacher, subject: teacherSubject || null });
    if (error) { toast({ title: t('common.error'), description: error.message, variant: 'destructive' }); return; }
    setSelectedTeacher('');
    setTeacherSubject('');
    openManage(manageBatch);
  };

  const removeTeacherFromBatch = async (assignmentId: string) => {
    if (!manageBatch) return;
    await supabase.from('batch_teachers').delete().eq('id', assignmentId);
    openManage(manageBatch);
  };

  const enrolledIds = enrolledStudents.map(e => e.student_id);
  const assignedIds = assignedTeachers.map(a => a.teacher_id);
  const availableStudents = allStudents.filter(s => !enrolledIds.includes(s.id));
  const availableTeachers = allTeachers.filter(t => !assignedIds.includes(t.id));

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">{t('batches.title')}</h1>
          <div className="flex gap-2">
            <MultiBatchCreator courses={courses} onCreated={fetchData} />
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button onClick={() => { setEditing(null); setForm({ name: '', course_id: '', schedule: '', capacity: '30', start_date: '', end_date: '', room_id: '', default_start_time: '', default_end_time: '' }); }}>
                  <Plus className="h-4 w-4 mr-1" />{t('batches.addBatch')}
                </Button>
              </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>{editing ? t('batches.editBatch') : t('batches.addBatch')}</DialogTitle></DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2"><Label>{t('batches.batchName')} *</Label><Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></div>
                <div className="space-y-2">
                  <Label>{t('students.course')}</Label>
                  <Select value={form.course_id} onValueChange={v => setForm({ ...form, course_id: v })}>
                    <SelectTrigger><SelectValue placeholder={t('students.course')} /></SelectTrigger>
                    <SelectContent>{courses.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-2"><Label>{t('batches.schedule')}</Label><Input value={form.schedule} onChange={e => setForm({ ...form, schedule: e.target.value })} placeholder="Mon-Fri 9AM-12PM" /></div>
                <div className="space-y-2"><Label>{t('batches.capacity')}</Label><Input type="number" value={form.capacity} onChange={e => setForm({ ...form, capacity: e.target.value })} /></div>
                <div className="space-y-2">
                  <Label>{t('batches.room')}</Label>
                  <Select value={form.room_id} onValueChange={v => setForm({ ...form, room_id: v })}>
                    <SelectTrigger><SelectValue placeholder="Select room" /></SelectTrigger>
                    <SelectContent>{rooms.map(r => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2"><Label>Default Start Time</Label><Input type="time" value={form.default_start_time} onChange={e => setForm({ ...form, default_start_time: e.target.value })} /></div>
                  <div className="space-y-2"><Label>Default End Time</Label><Input type="time" value={form.default_end_time} onChange={e => setForm({ ...form, default_end_time: e.target.value })} /></div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2"><Label>{t('batches.startDate')}</Label><Input type="date" value={form.start_date} onChange={e => setForm({ ...form, start_date: e.target.value })} /></div>
                  <div className="space-y-2"><Label>{t('batches.endDate')}</Label><Input type="date" value={form.end_date} onChange={e => setForm({ ...form, end_date: e.target.value })} /></div>
                </div>
                <Button onClick={handleSave} className="w-full">{t('common.save')}</Button>
              </div>
            </DialogContent>
            </Dialog>
          </div>
        </div>

        <Card>
          <CardContent className="p-0 overflow-x-auto">
            <Table>
              <TableHeader><TableRow>
                <TableHead>{t('batches.batchName')}</TableHead>
                <TableHead>{t('students.course')}</TableHead>
                <TableHead>{t('batches.schedule')}</TableHead>
                <TableHead>{t('batches.capacity')}</TableHead>
                <TableHead>{t('common.status')}</TableHead>
                <TableHead className="text-right">{t('common.actions')}</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {batches.length === 0 ? (
                  <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">{t('common.noData')}</TableCell></TableRow>
                ) : batches.map(b => (
                  <TableRow key={b.id}>
                    <TableCell className="font-medium">{b.name}</TableCell>
                    <TableCell>{b.courses?.name || '-'}</TableCell>
                    <TableCell>{b.schedule || '-'}</TableCell>
                    <TableCell>{b.capacity}</TableCell>
                    <TableCell><Badge variant={b.is_active ? 'default' : 'secondary'}>{b.is_active ? t('batches.active') : t('batches.inactive')}</Badge></TableCell>
                    <TableCell className="text-right space-x-1">
                      <Button variant="ghost" size="icon" onClick={() => openManage(b)} title={t('batches.manageStudents')}><Users className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" onClick={() => { setEditing(b); setForm({ name: b.name, course_id: b.course_id || '', schedule: b.schedule || '', capacity: String(b.capacity || 30), start_date: b.start_date || '', end_date: b.end_date || '', room_id: (b as any).room_id || '', default_start_time: (b as any).default_start_time || '', default_end_time: (b as any).default_end_time || '' }); setDialogOpen(true); }}><Pencil className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" onClick={() => handleDelete(b.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Manage Students & Teachers Dialog */}
        <Dialog open={manageOpen} onOpenChange={setManageOpen}>
          <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
            <DialogHeader><DialogTitle>{manageBatch?.name} — {t('batches.manageStudents')}</DialogTitle></DialogHeader>
            <Tabs defaultValue="students">
              <TabsList className="w-full">
                <TabsTrigger value="students" className="flex-1"><Users className="h-4 w-4 mr-1" />{t('batches.enrolledStudents')}</TabsTrigger>
                <TabsTrigger value="teachers" className="flex-1"><GraduationCap className="h-4 w-4 mr-1" />{t('batches.assignedTeachers')}</TabsTrigger>
              </TabsList>
              <TabsContent value="students" className="space-y-4 mt-4">
                <div className="flex gap-2">
                  <Select value={selectedStudent} onValueChange={setSelectedStudent}>
                    <SelectTrigger className="flex-1"><SelectValue placeholder={t('batches.selectStudent')} /></SelectTrigger>
                    <SelectContent>{availableStudents.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
                  </Select>
                  <Button onClick={addStudentToBatch} disabled={!selectedStudent}><UserPlus className="h-4 w-4 mr-1" />{t('common.add')}</Button>
                </div>
                <div className="space-y-2">
                  {enrolledStudents.length === 0 ? (
                    <p className="text-sm text-muted-foreground py-4 text-center">{t('common.noData')}</p>
                  ) : enrolledStudents.map(e => (
                    <div key={e.id} className="flex items-center justify-between py-2 px-3 border rounded-md">
                      <span className="text-sm font-medium">{(e.students as any)?.name}</span>
                      <Button variant="ghost" size="icon" onClick={() => removeStudentFromBatch(e.id)}><UserMinus className="h-4 w-4 text-destructive" /></Button>
                    </div>
                  ))}
                </div>
              </TabsContent>
              <TabsContent value="teachers" className="space-y-4 mt-4">
                <div className="flex gap-2">
                  <Select value={selectedTeacher} onValueChange={setSelectedTeacher}>
                    <SelectTrigger className="flex-1"><SelectValue placeholder={t('batches.selectTeacher')} /></SelectTrigger>
                    <SelectContent>{availableTeachers.map(t => <SelectItem key={t.id} value={t.id}>{t.full_name}</SelectItem>)}</SelectContent>
                  </Select>
                  <SubjectSelect value={teacherSubject} onValueChange={setTeacherSubject} className="w-40" />
                  <Button onClick={addTeacherToBatch} disabled={!selectedTeacher}><UserPlus className="h-4 w-4 mr-1" />{t('common.add')}</Button>
                </div>
                <div className="space-y-2">
                  {assignedTeachers.length === 0 ? (
                    <p className="text-sm text-muted-foreground py-4 text-center">{t('common.noData')}</p>
                  ) : assignedTeachers.map(a => (
                    <div key={a.id} className="flex items-center justify-between py-2 px-3 border rounded-md">
                      <div>
                        <span className="text-sm font-medium">{(a.profiles as any)?.full_name}</span>
                        {a.subject && <Badge variant="secondary" className="ml-2">{a.subject}</Badge>}
                      </div>
                      <Button variant="ghost" size="icon" onClick={() => removeTeacherFromBatch(a.id)}><UserMinus className="h-4 w-4 text-destructive" /></Button>
                    </div>
                  ))}
                </div>
              </TabsContent>
            </Tabs>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
