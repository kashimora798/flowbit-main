import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useLanguage } from '@/contexts/LanguageContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { Plus, Search, Pencil, Trash2, Eye, Upload, Copy, Check, IndianRupee, Camera } from 'lucide-react';
import { generateProRatedInstallments } from '@/lib/feeInstallmentUtils';
import { autoAssignFeesToStudent, reassignFeesOnTransfer } from '@/lib/autoAssignFees';

interface Student {
  id: string;
  name: string;
  father_name: string | null;
  mother_name: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  date_of_birth: string | null;
  parent_user_id: string | null;
  student_user_id: string | null;
  is_active: boolean | null;
  created_at: string;
}

interface BatchStudent {
  batch_id: string;
  batches: { name: string; id: string } | null;
}

interface Credentials {
  studentEmail: string;
  studentPassword: string;
  parentEmail: string;
  parentPassword: string;
  studentName: string;
}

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

export default function AdminStudents() {
  const { t, language } = useLanguage();
  const [statusFilter, setStatusFilter] = useState('all');
  const { toast } = useToast();
  const [students, setStudents] = useState<Student[]>([]);
  const [search, setSearch] = useState('');
  const [batchFilter, setBatchFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [bulkDialogOpen, setBulkDialogOpen] = useState(false);
  const [detailStudent, setDetailStudent] = useState<Student | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [form, setForm] = useState({ name: '', father_name: '', mother_name: '', phone: '', email: '', address: '', date_of_birth: '', batch_id: '', fee_structure_id: '', installments: 1, photo_url: '' });
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [batches, setBatches] = useState<{ id: string; name: string; course_id: string | null; end_date: string | null }[]>([]);
  const [feeStructures, setFeeStructures] = useState<any[]>([]);
  const [studentBatches, setStudentBatches] = useState<BatchStudent[]>([]);
  const [studentAttendance, setStudentAttendance] = useState<any[]>([]);
  const [studentScores, setStudentScores] = useState<any[]>([]);
  const [studentFees, setStudentFees] = useState<{ installments: any[]; payments: any[] }>({ installments: [], payments: [] });
  const [bulkText, setBulkText] = useState('');
  const [bulkBatchId, setBulkBatchId] = useState('');
  const [bulkCreating, setBulkCreating] = useState(false);
  const [creating, setCreating] = useState(false);
  const [credentialsDialog, setCredentialsDialog] = useState(false);
  const [lastCredentials, setLastCredentials] = useState<Credentials | null>(null);
  const [copied, setCopied] = useState(false);
  // Assign fees dialog for existing students
  const [assignFeesOpen, setAssignFeesOpen] = useState(false);
  const [assignFeeStructureId, setAssignFeeStructureId] = useState('');
  const [assignInstallments, setAssignInstallments] = useState(1);
  const [assigningFees, setAssigningFees] = useState(false);

  const fetchBatches = async () => {
    const { data } = await supabase.from('batches').select('id, name, course_id, end_date').eq('is_active', true);
    setBatches(data || []);
  };

  const fetchFeeStructures = async () => {
    const { data } = await supabase.from('fee_structures').select('id, name, total_amount, course_id, batch_id, billing_type, monthly_amount, duration_months').eq('is_active', true);
    setFeeStructures(data || []);
  };

  const fetchStudents = async () => {
    setLoading(true);
    let query = supabase.from('students').select('*').is('deleted_at', null).order('created_at', { ascending: false });
    if (search) query = query.ilike('name', `%${search}%`);
    
    if (batchFilter !== 'all') {
      const { data: batchStudentIds } = await supabase.from('batch_students').select('student_id').eq('batch_id', batchFilter);
      const ids = batchStudentIds?.map(bs => bs.student_id) || [];
      if (ids.length > 0) {
        query = query.in('id', ids);
      } else {
        setStudents([]);
        setLoading(false);
        return;
      }
    }
    
    if (statusFilter === 'active') query = query.eq('is_active', true);
    else if (statusFilter === 'inactive') query = query.eq('is_active', false);

    const { data } = await query;
    setStudents(data || []);
    setLoading(false);
  };

  useEffect(() => { fetchBatches(); fetchFeeStructures(); }, []);
  useEffect(() => { fetchStudents(); }, [search, batchFilter, statusFilter]);

  // Filter fee structures based on selected batch
  const selectedBatch = batches.find(b => b.id === form.batch_id);
  const filteredFees = feeStructures.filter(f =>
    (selectedBatch?.course_id && f.course_id === selectedBatch.course_id) ||
    (form.batch_id && f.batch_id === form.batch_id) ||
    (!f.course_id && !f.batch_id)
  );
  const selectedFee = feeStructures.find(f => f.id === form.fee_structure_id);

  // Auto-assign fee structure when batch changes
  useEffect(() => {
    if (!form.batch_id) return;
    // Find fee structure directly linked to this batch first, then by course
    const batchFee = feeStructures.find(f => f.batch_id === form.batch_id);
    if (batchFee) {
      setForm(f => ({ ...f, fee_structure_id: batchFee.id }));
      return;
    }
    const batch = batches.find(b => b.id === form.batch_id);
    if (batch?.course_id) {
      const courseFee = feeStructures.find(f => f.course_id === batch.course_id && !f.batch_id);
      if (courseFee) {
        setForm(f => ({ ...f, fee_structure_id: courseFee.id }));
      }
    }
  }, [form.batch_id, feeStructures, batches]);

  const fetchStudentDetails = async (student: Student) => {
    setDetailStudent(student);
    setDetailOpen(true);
    const [batchesRes, attendanceRes, scoresRes, installRes, payRes] = await Promise.all([
      supabase.from('batch_students').select('batch_id, batches(name, id)').eq('student_id', student.id),
      supabase.from('attendance').select('date, status, batches(name)').eq('student_id', student.id).order('date', { ascending: false }).limit(20),
      supabase.from('test_scores').select('marks_obtained, remarks, tests(name, total_marks, subject, date)').eq('student_id', student.id).order('created_at', { ascending: false }).limit(20),
      supabase.from('fee_installments').select('*').eq('student_id', student.id).order('due_date'),
      supabase.from('fee_payments').select('*').eq('student_id', student.id).order('payment_date', { ascending: false }),
    ]);
    setStudentBatches(batchesRes.data as any || []);
    setStudentAttendance(attendanceRes.data || []);
    setStudentScores(scoresRes.data || []);
    setStudentFees({ installments: installRes.data || [], payments: payRes.data || [] });
  };

  const createFeeInstallments = async (studentId: string, feeStructureId: string, batchId: string, yearlyInstallmentCount: number) => {
    const fee = feeStructures.find(f => f.id === feeStructureId);
    const batch = batches.find(b => b.id === batchId);
    if (!fee) return;

    const installments = generateProRatedInstallments({
      studentId,
      feeStructureId,
      feeStructure: fee,
      admissionDate: new Date(),
      batchEndDate: batch?.end_date ? new Date(batch.end_date) : null,
      yearlyInstallmentCount,
    });

    if (installments.length > 0) {
      await supabase.from('fee_installments').insert(installments);
    }
  };

  const handleSave = async () => {
    if (!form.name) {
      toast({ title: t('common.error'), description: 'Name is required', variant: 'destructive' });
      return;
    }

    if (editingStudent) {
      try {
        const payload: any = {
          name: form.name,
          father_name: form.father_name || null,
          mother_name: form.mother_name || null,
          phone: form.phone || null,
          email: form.email || null,
          address: form.address || null,
          date_of_birth: form.date_of_birth || null,
        };
        const { error } = await supabase.from('students').update(payload).eq('id', editingStudent.id);
        if (error) throw error;
        if (form.batch_id) {
          const { data: existing } = await supabase.from('batch_students').select('id, batch_id').eq('student_id', editingStudent.id);
          const currentBatchId = existing?.[0]?.batch_id;
          const isNewBatch = !existing || existing.length === 0 || currentBatchId !== form.batch_id;
          
          if (isNewBatch) {
            // Remove from old batch if transferring
            if (currentBatchId) {
              await supabase.from('batch_students').delete().eq('student_id', editingStudent.id).eq('batch_id', currentBatchId);
            }
            await supabase.from('batch_students').insert({ student_id: editingStudent.id, batch_id: form.batch_id });
            // Reassign fees for new batch (removes unpaid, creates new)
            const result = await reassignFeesOnTransfer(editingStudent.id, form.batch_id);
            if (result.assigned) {
              toast({ title: t('common.success'), description: `Fee "${result.feeStructureName}" auto-assigned for new batch` });
            }
          }
        }
        toast({ title: t('common.success') });
        setDialogOpen(false);
        setEditingStudent(null);
        resetForm();
        fetchStudents();
      } catch (err: any) {
        toast({ title: t('common.error'), description: err.message, variant: 'destructive' });
      }
      return;
    }

    // Create mode
    setCreating(true);
    try {
      const creds = generateCredentials(form.name, form.phone);

      const studentRes = await supabase.functions.invoke('create-user', {
        body: { email: creds.studentEmail, password: creds.studentPassword, full_name: form.name, phone: form.phone, role: 'student' },
      });
      if (studentRes.error) throw new Error(studentRes.error.message);
      if (studentRes.data?.error) throw new Error(studentRes.data.error);
      const studentUserId = studentRes.data.user?.id;

      const parentName = form.father_name || `Parent of ${form.name}`;
      const parentRes = await supabase.functions.invoke('create-user', {
        body: { email: creds.parentEmail, password: creds.parentPassword, full_name: parentName, phone: form.phone, role: 'parent' },
      });
      if (parentRes.error) throw new Error(parentRes.error.message);
      if (parentRes.data?.error) throw new Error(parentRes.data.error);
      const parentUserId = parentRes.data.user?.id;

      // Upload photo if provided
      let photoUrl: string | null = null;
      if (photoFile) {
        const fileExt = photoFile.name.split('.').pop();
        const filePath = `${Date.now()}_${form.name.replace(/\s+/g, '_')}.${fileExt}`;
        const { error: uploadErr } = await supabase.storage.from('student-photos').upload(filePath, photoFile);
        if (!uploadErr) {
          const { data: urlData } = supabase.storage.from('student-photos').getPublicUrl(filePath);
          photoUrl = urlData.publicUrl;
        }
      }

      const { data: newStudent, error } = await supabase.from('students').insert({
        name: form.name,
        father_name: form.father_name || null,
        mother_name: form.mother_name || null,
        phone: form.phone || null,
        email: creds.studentEmail,
        address: form.address || null,
        date_of_birth: form.date_of_birth || null,
        student_user_id: studentUserId || null,
        parent_user_id: parentUserId || null,
        admission_date: new Date().toISOString().split('T')[0],
        photo_url: photoUrl,
      }).select().single();
      if (error) throw error;

      // Assign to batch
      if (form.batch_id && newStudent) {
        await supabase.from('batch_students').insert({ student_id: newStudent.id, batch_id: form.batch_id });
      }

      // Create fee installments (pro-rated)
      if (form.fee_structure_id && newStudent && form.batch_id) {
        await createFeeInstallments(newStudent.id, form.fee_structure_id, form.batch_id, form.installments);
      }

      setLastCredentials({ ...creds, studentName: form.name });
      setCredentialsDialog(true);
      setDialogOpen(false);
      resetForm();
      fetchStudents();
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
      const results: Credentials[] = [];
      const errors: string[] = [];

      for (const line of lines) {
        const parts = line.split(',').map(s => s.trim());
        const name = parts[0];
        const fatherName = parts[1] || null;
        const phone = parts[2] || '';
        if (!name) continue;

        try {
          const creds = generateCredentials(name, phone);

          const sRes = await supabase.functions.invoke('create-user', {
            body: { email: creds.studentEmail, password: creds.studentPassword, full_name: name, phone, role: 'student' },
          });
          if (sRes.data?.error) throw new Error(sRes.data.error);
          const studentUserId = sRes.data.user?.id;

          const pRes = await supabase.functions.invoke('create-user', {
            body: { email: creds.parentEmail, password: creds.parentPassword, full_name: fatherName || `Parent of ${name}`, phone, role: 'parent' },
          });
          if (pRes.data?.error) throw new Error(pRes.data.error);
          const parentUserId = pRes.data.user?.id;

          const { data: newStudent, error } = await supabase.from('students').insert({
            name, father_name: fatherName, phone: phone || null,
            email: creds.studentEmail,
            student_user_id: studentUserId || null,
            parent_user_id: parentUserId || null,
            admission_date: new Date().toISOString().split('T')[0],
          }).select().single();
          if (error) throw error;

          if (bulkBatchId && newStudent) {
            await supabase.from('batch_students').insert({ student_id: newStudent.id, batch_id: bulkBatchId });
            // Auto-assign fee structure
            await autoAssignFeesToStudent(newStudent.id, bulkBatchId);
          }
          results.push({ ...creds, studentName: name });
        } catch (e: any) {
          errors.push(`${name}: ${e.message}`);
        }
      }

      toast({
        title: t('common.success'),
        description: `${results.length} ${t('bulk.studentsCreated')}${errors.length > 0 ? `, ${errors.length} ${t('bulk.failed')}` : ''}`,
      });
      setBulkDialogOpen(false);
      setBulkText('');
      setBulkBatchId('');
      fetchStudents();
    } catch (err: any) {
      toast({ title: t('common.error'), description: err.message, variant: 'destructive' });
    } finally {
      setBulkCreating(false);
    }
  };

  const handleAssignFees = async () => {
    if (!detailStudent || !assignFeeStructureId) return;
    setAssigningFees(true);
    try {
      // Get the student's batch
      const { data: batchData } = await supabase.from('batch_students').select('batch_id').eq('student_id', detailStudent.id).limit(1);
      const batchId = batchData?.[0]?.batch_id;
      if (!batchId) throw new Error('Student is not assigned to any batch');

      await createFeeInstallments(detailStudent.id, assignFeeStructureId, batchId, assignInstallments);
      toast({ title: t('common.success'), description: language === 'hi' ? 'शुल्क संरचना असाइन की गई' : 'Fee structure assigned successfully' });
      setAssignFeesOpen(false);
      setAssignFeeStructureId('');
      setAssignInstallments(1);
      // Refresh detail view
      fetchStudentDetails(detailStudent);
    } catch (err: any) {
      toast({ title: t('common.error'), description: err.message, variant: 'destructive' });
    } finally {
      setAssigningFees(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm(t('common.confirmDelete'))) return;
    const { error } = await supabase.from('students').update({ deleted_at: new Date().toISOString() }).eq('id', id);
    if (error) toast({ title: t('common.error'), description: error.message, variant: 'destructive' });
    else fetchStudents();
  };

  const resetForm = () => { setForm({ name: '', father_name: '', mother_name: '', phone: '', email: '', address: '', date_of_birth: '', batch_id: '', fee_structure_id: '', installments: 1, photo_url: '' }); setPhotoFile(null); setPhotoPreview(null); };

  const openEdit = (student: Student) => {
    setEditingStudent(student);
    setForm({
      name: student.name,
      father_name: student.father_name || '',
      mother_name: student.mother_name || '',
      phone: student.phone || '',
      email: student.email || '',
      address: student.address || '',
      date_of_birth: student.date_of_birth || '',
      batch_id: '',
      fee_structure_id: '',
      installments: 1,
      photo_url: (student as any).photo_url || '',
    });
    supabase.from('batch_students').select('batch_id').eq('student_id', student.id).limit(1).then(({ data }) => {
      if (data && data.length > 0) setForm(f => ({ ...f, batch_id: data[0].batch_id }));
    });
    setDialogOpen(true);
  };

  const openAdd = () => {
    setEditingStudent(null);
    resetForm();
    setDialogOpen(true);
  };

  const copyCredentials = () => {
    if (!lastCredentials) return;
    const text = `Student: ${lastCredentials.studentName}\nStudent Email: ${lastCredentials.studentEmail}\nStudent Password: ${lastCredentials.studentPassword}\nParent Email: ${lastCredentials.parentEmail}\nParent Password: ${lastCredentials.parentPassword}`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Fee structures filtered for assign fees dialog (based on student's batch)
  const getAssignFilteredFees = () => {
    if (!detailStudent) return feeStructures;
    const studentBatchIds = studentBatches.map(sb => sb.batch_id);
    const studentBatchObjs = batches.filter(b => studentBatchIds.includes(b.id));
    const courseIds = studentBatchObjs.map(b => b.course_id).filter(Boolean);
    return feeStructures.filter(f =>
      studentBatchIds.includes(f.batch_id) ||
      courseIds.includes(f.course_id) ||
      (!f.course_id && !f.batch_id)
    );
  };

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <h1 className="text-2xl font-bold">{t('students.title')}</h1>
          <div className="flex gap-2 w-full sm:w-auto flex-wrap">
            <div className="relative flex-1 sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder={t('common.search')} value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
            </div>
            <Select value={batchFilter} onValueChange={setBatchFilter}>
              <SelectTrigger className="w-[180px]"><SelectValue placeholder={t('students.filterByBatch')} /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('students.allBatches')}</SelectItem>
                {batches.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{language === 'hi' ? 'सभी स्थिति' : 'All Status'}</SelectItem>
                <SelectItem value="active">{language === 'hi' ? 'सक्रिय' : 'Active'}</SelectItem>
                <SelectItem value="inactive">{language === 'hi' ? 'निष्क्रिय' : 'Inactive'}</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" onClick={() => setBulkDialogOpen(true)}>
              <Upload className="h-4 w-4 mr-1" />{t('bulk.bulkAdd')}
            </Button>
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button onClick={openAdd}><Plus className="h-4 w-4 mr-1" />{t('students.addStudent')}</Button>
              </DialogTrigger>
              <DialogContent className="max-w-lg">
                <DialogHeader>
                  <DialogTitle>{editingStudent ? t('students.editStudent') : t('students.addStudent')}</DialogTitle>
                </DialogHeader>
                <div className="space-y-4 max-h-[60vh] overflow-y-auto">
                  {/* Photo Upload */}
                  <div className="flex items-center gap-4">
                    <div className="relative h-16 w-16 rounded-full bg-muted flex items-center justify-center overflow-hidden border-2 border-dashed border-muted-foreground/30">
                      {photoPreview || form.photo_url ? (
                        <img src={photoPreview || form.photo_url} alt="Photo" className="h-full w-full object-cover" />
                      ) : (
                        <Camera className="h-6 w-6 text-muted-foreground" />
                      )}
                    </div>
                    <div className="space-y-1">
                      <Label className="text-sm">{language === 'hi' ? 'फोटो अपलोड करें' : 'Upload Photo'}</Label>
                      <Input type="file" accept="image/*" className="text-xs w-48" onChange={e => {
                        const file = e.target.files?.[0];
                        if (file) {
                          setPhotoFile(file);
                          setPhotoPreview(URL.createObjectURL(file));
                        }
                      }} />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>{t('students.studentName')} *</Label>
                    <Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>{t('students.fatherName')}</Label>
                      <Input value={form.father_name} onChange={e => setForm({ ...form, father_name: e.target.value })} />
                    </div>
                    <div className="space-y-2">
                      <Label>{t('students.motherName')}</Label>
                      <Input value={form.mother_name} onChange={e => setForm({ ...form, mother_name: e.target.value })} />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>{t('common.phone')}</Label>
                      <Input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} />
                    </div>
                    <div className="space-y-2">
                      <Label>{t('students.dateOfBirth')}</Label>
                      <Input type="date" value={form.date_of_birth} onChange={e => setForm({ ...form, date_of_birth: e.target.value })} />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>{t('students.address')}</Label>
                    <Input value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} />
                  </div>
                  {/* Batch assignment */}
                  <div className="space-y-2">
                    <Label>{t('bulk.assignBatch')}</Label>
                    <Select value={form.batch_id} onValueChange={v => setForm({ ...form, batch_id: v === 'none' ? '' : v, fee_structure_id: '' })}>
                      <SelectTrigger><SelectValue placeholder={t('bulk.selectBatch')} /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">— {t('common.noData')} —</SelectItem>
                        {batches.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  {/* Fee structure selector (only in create mode when batch is selected) */}
                  {!editingStudent && form.batch_id && (
                    <>
                      <div className="space-y-2">
                        <Label><IndianRupee className="h-3.5 w-3.5 inline mr-1" />{language === 'hi' ? 'शुल्क संरचना' : 'Fee Structure'}</Label>
                        <Select value={form.fee_structure_id} onValueChange={v => setForm({ ...form, fee_structure_id: v })}>
                          <SelectTrigger><SelectValue placeholder={language === 'hi' ? 'शुल्क चुनें' : 'Select fee structure'} /></SelectTrigger>
                          <SelectContent>
                            {filteredFees.length === 0 ? (
                              <SelectItem value="none" disabled>{language === 'hi' ? 'कोई शुल्क संरचना नहीं' : 'No fee structures available'}</SelectItem>
                            ) : filteredFees.map(f => {
                              const bt = f.billing_type || 'yearly';
                              const label = bt === 'yearly' ? `₹${f.total_amount?.toLocaleString()}` : `₹${(f.monthly_amount || 0).toLocaleString()}/mo`;
                              return <SelectItem key={f.id} value={f.id}>{f.name} — {label}</SelectItem>;
                            })}
                          </SelectContent>
                        </Select>
                      </div>
                      {selectedFee && (
                        <div className="bg-muted/50 rounded-lg p-3 space-y-1 text-sm">
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">{language === 'hi' ? 'प्रकार' : 'Type'}</span>
                            <Badge variant="secondary">{selectedFee.billing_type === 'yearly' ? 'Yearly' : selectedFee.billing_type === 'monthly' ? 'Monthly' : 'Per Subject'}</Badge>
                          </div>
                          <div className="flex justify-between font-medium">
                            <span>{language === 'hi' ? 'कुल' : 'Total'}</span>
                            <span>₹{selectedFee.total_amount?.toLocaleString()}</span>
                          </div>
                          {selectedBatch?.end_date && (
                            <p className="text-xs text-muted-foreground">
                              {language === 'hi' ? 'बैच समाप्ति तक प्रो-रेटेड' : 'Pro-rated until batch end'}: {selectedBatch.end_date}
                            </p>
                          )}
                        </div>
                      )}
                      {/* Installment count for yearly */}
                      {selectedFee && (selectedFee.billing_type || 'yearly') === 'yearly' && (
                        <div className="space-y-2">
                          <Label>{language === 'hi' ? 'किस्तें' : 'Installments'}</Label>
                          <Select value={form.installments.toString()} onValueChange={v => setForm({ ...form, installments: Number(v) })}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                              {[1, 2, 3, 4, 6, 12].map(n => <SelectItem key={n} value={n.toString()}>{n} {n === 1 ? (language === 'hi' ? 'पूर्ण भुगतान' : 'Full Payment') : (language === 'hi' ? 'किस्तें' : 'Installments')}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        </div>
                      )}
                    </>
                  )}
                  {!editingStudent && (
                    <div className="bg-primary/5 border border-primary/20 rounded-md p-3 text-sm text-primary">
                      {t('credentials.autoGenerated')}
                    </div>
                  )}
                  <Button onClick={handleSave} className="w-full" disabled={creating}>
                    {creating ? t('credentials.creatingAccounts') : t('common.save')}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {/* Student Table */}
        <Card>
          <CardContent className="p-0 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('students.studentName')}</TableHead>
                  <TableHead>{t('students.fatherName')}</TableHead>
                  <TableHead>{t('common.phone')}</TableHead>
                  <TableHead>{language === 'hi' ? 'स्थिति' : 'Status'}</TableHead>
                  <TableHead className="text-right">{t('common.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {students.length === 0 ? (
                  <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">{t('students.noStudents')}</TableCell></TableRow>
                ) : students.map(student => (
                  <TableRow key={student.id} className={student.is_active === false ? 'opacity-50' : ''}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        {(student as any).photo_url ? (
                          <img src={(student as any).photo_url} alt={student.name} className="h-8 w-8 rounded-full object-cover border border-border" />
                        ) : (
                          <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary">
                            {student.name?.charAt(0)?.toUpperCase() || '?'}
                          </div>
                        )}
                        {student.name}
                      </div>
                    </TableCell>
                    <TableCell>{student.father_name || '-'}</TableCell>
                    <TableCell>{student.phone || '-'}</TableCell>
                    <TableCell>
                      <Badge variant={student.is_active !== false ? 'default' : 'secondary'} className="cursor-pointer" onClick={async () => {
                        const newStatus = student.is_active === false ? true : false;
                        await supabase.from('students').update({ is_active: newStatus }).eq('id', student.id);
                        fetchStudents();
                        toast({ title: newStatus ? (language === 'hi' ? 'सक्रिय किया' : 'Activated') : (language === 'hi' ? 'निष्क्रिय किया' : 'Deactivated') });
                      }}>
                        {student.is_active !== false ? (language === 'hi' ? 'सक्रिय' : 'Active') : (language === 'hi' ? 'निष्क्रिय' : 'Inactive')}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right space-x-1">
                      <Button variant="ghost" size="icon" onClick={() => fetchStudentDetails(student)}><Eye className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" onClick={() => openEdit(student)}><Pencil className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" onClick={() => handleDelete(student.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Bulk Create Dialog */}
        <Dialog open={bulkDialogOpen} onOpenChange={setBulkDialogOpen}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>{t('bulk.bulkAddStudents')}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">{t('bulk.studentCsvHint')}</p>
              <Textarea
                rows={8}
                placeholder={`Rahul Kumar, Ram Kumar, 9876543210\nSita Devi, Shyam Lal, 9876543211`}
                value={bulkText}
                onChange={e => setBulkText(e.target.value)}
              />
              <div className="space-y-2">
                <Label>{t('bulk.assignBatch')}</Label>
                <Select value={bulkBatchId} onValueChange={setBulkBatchId}>
                  <SelectTrigger><SelectValue placeholder={t('bulk.selectBatch')} /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">— {t('common.noData')} —</SelectItem>
                    {batches.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="bg-primary/5 border border-primary/20 rounded-md p-3 text-sm text-primary">
                {t('credentials.autoGenerated')}
              </div>
              <Button onClick={handleBulkCreate} className="w-full" disabled={bulkCreating}>
                {bulkCreating ? t('credentials.creatingAccounts') : t('bulk.createAll')}
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Credentials Result Dialog */}
        <Dialog open={credentialsDialog} onOpenChange={setCredentialsDialog}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>{t('credentials.title')}</DialogTitle>
            </DialogHeader>
            {lastCredentials && (
              <div className="space-y-4">
                <p className="text-sm font-medium">{lastCredentials.studentName}</p>
                <div className="space-y-3 bg-muted rounded-lg p-4">
                  <div>
                    <p className="text-xs text-muted-foreground">{t('credentials.studentEmail')}</p>
                    <p className="font-mono text-sm">{lastCredentials.studentEmail}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">{t('credentials.studentPassword')}</p>
                    <p className="font-mono text-sm">{lastCredentials.studentPassword}</p>
                  </div>
                  <div className="border-t pt-3">
                    <p className="text-xs text-muted-foreground">{t('credentials.parentEmail')}</p>
                    <p className="font-mono text-sm">{lastCredentials.parentEmail}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">{t('credentials.parentPassword')}</p>
                    <p className="font-mono text-sm">{lastCredentials.parentPassword}</p>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">{t('credentials.defaultNote')}</p>
                <Button onClick={copyCredentials} variant="outline" className="w-full">
                  {copied ? <><Check className="h-4 w-4 mr-1" />{t('credentials.copied')}</> : <><Copy className="h-4 w-4 mr-1" />{t('credentials.copyAll')}</>}
                </Button>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Student Detail Dialog */}
        <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
          <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{detailStudent?.name} — {t('students.viewDetails')}</DialogTitle>
            </DialogHeader>
            {detailStudent && (
              <Tabs defaultValue="info">
                <TabsList className="w-full flex-wrap">
                  <TabsTrigger value="info" className="flex-1">{t('students.personalInfo')}</TabsTrigger>
                  <TabsTrigger value="credentials" className="flex-1">{t('credentials.title')}</TabsTrigger>
                  <TabsTrigger value="batches" className="flex-1">{t('students.enrolledBatches')}</TabsTrigger>
                  <TabsTrigger value="fees" className="flex-1">{language === 'hi' ? 'फीस' : 'Fees'}</TabsTrigger>
                  <TabsTrigger value="attendance" className="flex-1">{t('students.attendanceHistory')}</TabsTrigger>
                  <TabsTrigger value="scores" className="flex-1">{t('students.testScores')}</TabsTrigger>
                </TabsList>
                <TabsContent value="info" className="space-y-3 mt-4">
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div><span className="text-muted-foreground">{t('students.studentName')}:</span> <strong>{detailStudent.name}</strong></div>
                    <div><span className="text-muted-foreground">{t('students.fatherName')}:</span> <strong>{detailStudent.father_name || '-'}</strong></div>
                    <div><span className="text-muted-foreground">{t('students.motherName')}:</span> <strong>{detailStudent.mother_name || '-'}</strong></div>
                    <div><span className="text-muted-foreground">{t('common.phone')}:</span> <strong>{detailStudent.phone || '-'}</strong></div>
                    <div><span className="text-muted-foreground">{t('students.dateOfBirth')}:</span> <strong>{detailStudent.date_of_birth || '-'}</strong></div>
                    <div className="col-span-2"><span className="text-muted-foreground">{t('students.address')}:</span> <strong>{detailStudent.address || '-'}</strong></div>
                  </div>
                </TabsContent>
                <TabsContent value="credentials" className="mt-4">
                  <div className="space-y-3 bg-muted rounded-lg p-4 text-sm">
                    <div>
                      <p className="text-xs text-muted-foreground">{t('credentials.studentEmail')}</p>
                      <p className="font-mono">{detailStudent.email || '-'}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">{t('credentials.studentPassword')}</p>
                      <p className="font-mono">Student@123</p>
                    </div>
                    <div className="border-t pt-3">
                      <p className="text-xs text-muted-foreground">{t('credentials.parentEmail')}</p>
                      <p className="font-mono">{detailStudent.email ? detailStudent.email.replace('@pinnacle.student', '').replace(/^/, 'parent.') + '@pinnacle.parent' : '-'}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">{t('credentials.parentPassword')}</p>
                      <p className="font-mono">Parent@123</p>
                    </div>
                    <p className="text-xs text-muted-foreground mt-2">{t('credentials.defaultNote')}</p>
                  </div>
                </TabsContent>
                <TabsContent value="batches" className="mt-4 space-y-4">
                  {studentBatches.length === 0 ? (
                    <p className="text-sm text-muted-foreground">{t('students.noBatches')}</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {studentBatches.map((bs, i) => (
                        <Badge key={i} variant="secondary">{(bs.batches as any)?.name}</Badge>
                      ))}
                    </div>
                  )}
                  {/* Batch Transfer */}
                  <div className="border rounded-lg p-3 space-y-2">
                    <p className="text-sm font-medium">{language === 'hi' ? 'बैच बदलें' : 'Transfer to Batch'}</p>
                    <div className="flex gap-2">
                      <Select onValueChange={async (newBatchId) => {
                        if (!detailStudent) return;
                        await supabase.from('batch_students').delete().eq('student_id', detailStudent.id);
                        await supabase.from('batch_students').insert({ student_id: detailStudent.id, batch_id: newBatchId });
                        toast({ title: language === 'hi' ? 'बैच बदल दिया गया' : 'Batch transferred' });
                        fetchStudentDetails(detailStudent);
                      }}>
                        <SelectTrigger className="w-full"><SelectValue placeholder={language === 'hi' ? 'नया बैच चुनें' : 'Select new batch'} /></SelectTrigger>
                        <SelectContent>
                          {batches.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </TabsContent>
                <TabsContent value="fees" className="mt-4">
                  {(() => {
                    const totalDue = studentFees.installments.reduce((s: number, i: any) => s + Number(i.amount), 0);
                    const totalPaid = studentFees.payments.reduce((s: number, p: any) => s + Number(p.amount), 0);
                    const pending = studentFees.installments.filter((i: any) => i.status !== 'paid').length;
                    return (
                      <div className="space-y-3">
                        <div className="grid grid-cols-3 gap-3">
                          <div className="p-3 rounded-lg bg-muted/50 text-center">
                            <p className="text-xs text-muted-foreground">{language === 'hi' ? 'कुल शुल्क' : 'Total Fee'}</p>
                            <p className="text-lg font-bold">₹{totalDue.toLocaleString()}</p>
                          </div>
                          <div className="p-3 rounded-lg bg-muted/50 text-center">
                            <p className="text-xs text-muted-foreground">{language === 'hi' ? 'भुगतान' : 'Paid'}</p>
                            <p className="text-lg font-bold text-green-600">₹{totalPaid.toLocaleString()}</p>
                          </div>
                          <div className="p-3 rounded-lg bg-muted/50 text-center">
                            <p className="text-xs text-muted-foreground">{language === 'hi' ? 'बकाया' : 'Pending'}</p>
                            <p className="text-lg font-bold text-destructive">₹{(totalDue - totalPaid).toLocaleString()}</p>
                          </div>
                        </div>
                        {studentFees.installments.length > 0 && (
                          <Table>
                            <TableHeader><TableRow>
                              <TableHead>#</TableHead>
                              <TableHead>{language === 'hi' ? 'राशि' : 'Amount'}</TableHead>
                              <TableHead>{language === 'hi' ? 'देय तिथि' : 'Due Date'}</TableHead>
                              <TableHead>{t('common.status')}</TableHead>
                            </TableRow></TableHeader>
                            <TableBody>
                              {studentFees.installments.map((inst: any) => (
                                <TableRow key={inst.id}>
                                  <TableCell>{inst.installment_number}</TableCell>
                                  <TableCell>₹{inst.amount}</TableCell>
                                  <TableCell>{inst.due_date}</TableCell>
                                  <TableCell><Badge variant={inst.status === 'paid' ? 'default' : inst.status === 'partial' ? 'secondary' : 'destructive'}>{inst.status === 'paid' ? (language === 'hi' ? 'भुगतान' : 'Paid') : inst.status === 'partial' ? (language === 'hi' ? 'आंशिक' : 'Partial') : (language === 'hi' ? 'बकाया' : 'Pending')}</Badge></TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        )}
                        {studentFees.installments.length === 0 && (
                          <div className="text-center space-y-3 py-4">
                            <p className="text-sm text-muted-foreground">{language === 'hi' ? 'कोई शुल्क असाइन नहीं' : 'No fees assigned'}</p>
                            <Button variant="outline" size="sm" onClick={() => setAssignFeesOpen(true)}>
                              <IndianRupee className="h-4 w-4 mr-1" />
                              {language === 'hi' ? 'शुल्क असाइन करें' : 'Assign Fee Structure'}
                            </Button>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </TabsContent>
                <TabsContent value="attendance" className="mt-4">
                  {studentAttendance.length === 0 ? (
                    <p className="text-sm text-muted-foreground">{t('common.noData')}</p>
                  ) : (
                    <Table>
                      <TableHeader><TableRow>
                        <TableHead>{t('common.date')}</TableHead>
                        <TableHead>{t('students.batch')}</TableHead>
                        <TableHead>{t('common.status')}</TableHead>
                      </TableRow></TableHeader>
                      <TableBody>
                        {studentAttendance.map((a, i) => (
                          <TableRow key={i}>
                            <TableCell>{a.date}</TableCell>
                            <TableCell>{(a.batches as any)?.name || '-'}</TableCell>
                            <TableCell>
                              <Badge variant={a.status === 'present' ? 'default' : a.status === 'late' ? 'secondary' : 'destructive'}>
                                {t(`attendance.${a.status}`)}
                              </Badge>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </TabsContent>
                <TabsContent value="scores" className="mt-4">
                  {studentScores.length === 0 ? (
                    <p className="text-sm text-muted-foreground">{t('common.noData')}</p>
                  ) : (
                    <Table>
                      <TableHeader><TableRow>
                        <TableHead>{language === 'hi' ? 'परीक्षा' : 'Test'}</TableHead>
                        <TableHead>{language === 'hi' ? 'विषय' : 'Subject'}</TableHead>
                        <TableHead>{language === 'hi' ? 'अंक' : 'Score'}</TableHead>
                        <TableHead>{t('common.date')}</TableHead>
                      </TableRow></TableHeader>
                      <TableBody>
                        {studentScores.map((s, i) => (
                          <TableRow key={i}>
                            <TableCell>{(s.tests as any)?.name || '-'}</TableCell>
                            <TableCell>{(s.tests as any)?.subject || '-'}</TableCell>
                            <TableCell>{s.marks_obtained}/{(s.tests as any)?.total_marks}</TableCell>
                            <TableCell>{(s.tests as any)?.date || '-'}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </TabsContent>
              </Tabs>
            )}
          </DialogContent>
        </Dialog>

        {/* Assign Fee Structure Dialog */}
        <Dialog open={assignFeesOpen} onOpenChange={setAssignFeesOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>{language === 'hi' ? 'शुल्क संरचना असाइन करें' : 'Assign Fee Structure'}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                {language === 'hi' ? `${detailStudent?.name} के लिए शुल्क संरचना चुनें` : `Select a fee structure for ${detailStudent?.name}`}
              </p>
              <div className="space-y-2">
                <Label>{language === 'hi' ? 'शुल्क संरचना' : 'Fee Structure'}</Label>
                <Select value={assignFeeStructureId} onValueChange={setAssignFeeStructureId}>
                  <SelectTrigger><SelectValue placeholder={language === 'hi' ? 'चुनें' : 'Select'} /></SelectTrigger>
                  <SelectContent>
                    {getAssignFilteredFees().map(f => {
                      const bt = f.billing_type || 'yearly';
                      const label = bt === 'yearly' ? `₹${f.total_amount?.toLocaleString()}` : `₹${(f.monthly_amount || 0).toLocaleString()}/mo`;
                      return <SelectItem key={f.id} value={f.id}>{f.name} — {label}</SelectItem>;
                    })}
                  </SelectContent>
                </Select>
              </div>
              {assignFeeStructureId && (() => {
                const fee = feeStructures.find(f => f.id === assignFeeStructureId);
                if (!fee) return null;
                const isYearly = (fee.billing_type || 'yearly') === 'yearly';
                return (
                  <>
                    <div className="bg-muted/50 rounded-lg p-3 text-sm">
                      <div className="flex justify-between">
                        <span>{language === 'hi' ? 'कुल' : 'Total'}</span>
                        <span className="font-bold">₹{fee.total_amount?.toLocaleString()}</span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        {language === 'hi' ? 'प्रवेश तिथि से बैच समाप्ति तक प्रो-रेटेड' : 'Will be pro-rated from today to batch end date'}
                      </p>
                    </div>
                    {isYearly && (
                      <div className="space-y-2">
                        <Label>{language === 'hi' ? 'किस्तें' : 'Installments'}</Label>
                        <Select value={assignInstallments.toString()} onValueChange={v => setAssignInstallments(Number(v))}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {[1, 2, 3, 4, 6, 12].map(n => <SelectItem key={n} value={n.toString()}>{n}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                    )}
                  </>
                );
              })()}
              <Button onClick={handleAssignFees} className="w-full" disabled={assigningFees || !assignFeeStructureId}>
                {assigningFees ? (language === 'hi' ? 'असाइन हो रहा है...' : 'Assigning...') : (language === 'hi' ? 'शुल्क असाइन करें' : 'Assign Fees')}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
