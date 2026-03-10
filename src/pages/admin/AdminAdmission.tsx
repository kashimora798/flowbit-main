import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useLanguage } from '@/contexts/LanguageContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { ArrowLeft, ArrowRight, Check, Upload, User, BookOpen, IndianRupee, FileText, Copy } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { generateProRatedInstallments } from '@/lib/feeInstallmentUtils';

const STEPS = ['personal', 'academic', 'batch', 'fees', 'documents', 'confirm'];

export default function AdminAdmission() {
  const { leadId } = useParams();
  const navigate = useNavigate();
  const { t, language } = useLanguage();
  const { toast } = useToast();
  const [step, setStep] = useState(0);
  const [lead, setLead] = useState<any>(null);
  const [courses, setCourses] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [feeStructures, setFeeStructures] = useState<any[]>([]);
  const [feeComponents, setFeeComponents] = useState<any[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [credentialsDialog, setCredentialsDialog] = useState(false);
  const [lastCredentials, setLastCredentials] = useState<any>(null);
  const [copied, setCopied] = useState(false);
  const [form, setForm] = useState({
    name: '', father_name: '', mother_name: '', phone: '', whatsapp: '', email: '',
    address: '', date_of_birth: '', gender: '', aadhaar: '', blood_group: '',
    current_school: '', current_class: '', board: '', previous_percentage: '',
    target_exam: '', target_year: '', medium: 'hindi',
    course_id: '', batch_id: '', fee_structure_id: '',
    installments: 1, photo_url: '',
  });

  useEffect(() => {
    const fetchData = async () => {
      const [leadRes, coursesRes, batchesRes, feesRes] = await Promise.all([
        leadId ? supabase.from('leads').select('*').eq('id', leadId).single() : Promise.resolve({ data: null }),
        supabase.from('courses').select('id, name, code').eq('is_active', true),
        supabase.from('batches').select('id, name, course_id, fee_amount, end_date').eq('is_active', true),
        supabase.from('fee_structures').select('id, name, total_amount, course_id, batch_id, billing_type, monthly_amount, duration_months').eq('is_active', true),
      ]);
      setCourses(coursesRes.data || []);
      setBatches(batchesRes.data || []);
      setFeeStructures(feesRes.data || []);
      
      if (leadRes.data) {
        setLead(leadRes.data);
        setForm(f => ({
          ...f,
          name: leadRes.data.full_name || '',
          father_name: leadRes.data.father_name || '',
          mother_name: leadRes.data.mother_name || '',
          phone: leadRes.data.phone || '',
          whatsapp: leadRes.data.whatsapp || '',
          email: leadRes.data.email || '',
          current_school: leadRes.data.current_school || '',
          current_class: leadRes.data.current_class || '',
          board: leadRes.data.board || '',
          previous_percentage: leadRes.data.previous_percentage?.toString() || '',
          target_exam: leadRes.data.target_exam || '',
          target_year: leadRes.data.target_year || '',
        }));
      }
    };
    fetchData();
  }, [leadId]);

  useEffect(() => {
    if (form.fee_structure_id) {
      supabase.from('fee_components').select('*').eq('fee_structure_id', form.fee_structure_id).then(({ data }) => {
        setFeeComponents(data || []);
      });
    }
  }, [form.fee_structure_id]);

  const filteredBatches = form.course_id ? batches.filter(b => b.course_id === form.course_id) : batches;
  const filteredFees = feeStructures.filter(f => 
    (form.course_id && f.course_id === form.course_id) || 
    (form.batch_id && f.batch_id === form.batch_id) || 
    (!f.course_id && !f.batch_id)
  );
  const selectedFee = feeStructures.find(f => f.id === form.fee_structure_id);

  const generateRollNumber = () => {
    const year = new Date().getFullYear().toString().slice(-2);
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `${year}${rand}`;
  };

  const generateStudentCode = () => {
    const prefix = 'STU';
    const rand = Math.floor(10000 + Math.random() * 90000);
    return `${prefix}${rand}`;
  };

  const generateCredentials = (name: string, phone: string) => {
    const cleanName = name.toLowerCase().trim().replace(/\s+/g, '.');
    const phoneSuffix = phone ? phone.slice(-4) : Math.floor(1000 + Math.random() * 9000).toString();
    return {
      studentEmail: `${cleanName}.${phoneSuffix}@pinnacle.student`,
      studentPassword: 'Student@123',
      parentEmail: `parent.${cleanName}.${phoneSuffix}@pinnacle.parent`,
      parentPassword: 'Parent@123',
    };
  };

  const copyCredentials = () => {
    if (!lastCredentials) return;
    const text = `Student: ${form.name}\nStudent Email: ${lastCredentials.studentEmail}\nStudent Password: ${lastCredentials.studentPassword}\nParent Email: ${lastCredentials.parentEmail}\nParent Password: ${lastCredentials.parentPassword}`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      const rollNumber = generateRollNumber();
      const studentCode = generateStudentCode();
      const creds = generateCredentials(form.name, form.phone);

      // Create student auth account
      const studentRes = await supabase.functions.invoke('create-user', {
        body: { email: creds.studentEmail, password: creds.studentPassword, full_name: form.name, phone: form.phone, role: 'student' },
      });
      if (studentRes.data?.error) throw new Error(studentRes.data.error);
      const studentUserId = studentRes.data.user?.id;

      // Create parent auth account
      const parentName = form.father_name || `Parent of ${form.name}`;
      const parentRes = await supabase.functions.invoke('create-user', {
        body: { email: creds.parentEmail, password: creds.parentPassword, full_name: parentName, phone: form.phone, role: 'parent' },
      });
      if (parentRes.data?.error) throw new Error(parentRes.data.error);
      const parentUserId = parentRes.data.user?.id;

      // Create student record
      const { data: student, error: studentError } = await supabase.from('students').insert({
        name: form.name,
        father_name: form.father_name || null,
        mother_name: form.mother_name || null,
        phone: form.phone || null,
        whatsapp: form.whatsapp || null,
        email: creds.studentEmail,
        address: form.address || null,
        date_of_birth: form.date_of_birth || null,
        gender: form.gender || null,
        aadhaar: form.aadhaar || null,
        blood_group: form.blood_group || null,
        current_school: form.current_school || null,
        current_class: form.current_class || null,
        board: form.board || null,
        previous_percentage: form.previous_percentage ? Number(form.previous_percentage) : null,
        target_exam: form.target_exam || null,
        target_year: form.target_year || null,
        medium: form.medium || 'hindi',
        roll_number: rollNumber,
        student_code: studentCode,
        lead_id: leadId || null,
        photo_url: form.photo_url || null,
        student_user_id: studentUserId || null,
        parent_user_id: parentUserId || null,
      }).select().single();

      if (studentError) throw studentError;

      // Assign to batch
      if (form.batch_id && student) {
        await supabase.from('batch_students').insert({ student_id: student.id, batch_id: form.batch_id });
      }

      // Create fee installments (pro-rated from admission to batch end)
      if (form.fee_structure_id && selectedFee && student) {
        const selectedBatch = batches.find(b => b.id === form.batch_id);
        const installments = generateProRatedInstallments({
          studentId: student.id,
          feeStructureId: form.fee_structure_id,
          feeStructure: selectedFee,
          admissionDate: new Date(),
          batchEndDate: selectedBatch?.end_date ? new Date(selectedBatch.end_date) : null,
          yearlyInstallmentCount: form.installments,
        });
        if (installments.length > 0) {
          await supabase.from('fee_installments').insert(installments);
        }
      }

      // Save uploaded documents
      if (student) {
        const docTypes = ['Photo', 'Aadhaar Card', 'Previous Marksheet', 'Transfer Certificate'];
        const docInserts = docTypes
          .filter(doc => (form as any)[`doc_${doc}`])
          .map(doc => ({
            student_id: student.id,
            document_type: doc,
            file_url: (form as any)[`doc_${doc}`],
          }));
        if (docInserts.length > 0) {
          await supabase.from('student_documents').insert(docInserts);
        }
      }

      // Update lead stage
      if (leadId) {
        await supabase.from('leads').update({ stage: 'admission_done' }).eq('id', leadId);
      }

      // Show credentials dialog instead of navigating
      setLastCredentials(creds);
      setCredentialsDialog(true);
      toast({ title: t('common.success'), description: `${t('leads.admissionComplete')} — ${t('leads.rollNumber')}: ${rollNumber}` });
    } catch (err: any) {
      toast({ title: t('common.error'), description: err.message, variant: 'destructive' });
    } finally {
      setSubmitting(false);
    }
  };

  const stepIcons = [User, BookOpen, BookOpen, IndianRupee, FileText, Check];

  return (
    <DashboardLayout>
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}><ArrowLeft className="h-4 w-4" /></Button>
          <h1 className="text-2xl font-bold">{t('leads.admissionWizard')}</h1>
        </div>

        {/* Step indicator */}
        <div className="flex items-center gap-1">
          {STEPS.map((s, i) => {
            const Icon = stepIcons[i];
            return (
              <div key={s} className="flex items-center flex-1">
                <button
                  onClick={() => setStep(i)}
                  className={`flex items-center gap-1 px-3 py-2 rounded-md text-xs font-medium transition-colors w-full justify-center
                    ${i === step ? 'bg-primary text-primary-foreground' : i < step ? 'bg-primary/20 text-primary' : 'bg-muted text-muted-foreground'}`}
                >
                  <Icon className="h-3 w-3" />
                  <span className="hidden sm:inline">{t(`leads.step_${s}`)}</span>
                </button>
                {i < STEPS.length - 1 && <div className={`h-0.5 w-4 flex-shrink-0 ${i < step ? 'bg-primary' : 'bg-muted'}`} />}
              </div>
            );
          })}
        </div>

        <Card>
          <CardContent className="p-6">
            {/* Step 0: Personal Info */}
            {step === 0 && (
              <div className="space-y-4">
                <h2 className="text-lg font-semibold">{t('students.personalInfo')}</h2>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2"><Label>{t('students.studentName')} *</Label><Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></div>
                  <div className="space-y-2"><Label>{t('students.gender')}</Label>
                    <Select value={form.gender} onValueChange={v => setForm({ ...form, gender: v })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="male">{t('students.male')}</SelectItem>
                        <SelectItem value="female">{t('students.female')}</SelectItem>
                        <SelectItem value="other">{t('students.other')}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2"><Label>{t('students.fatherName')}</Label><Input value={form.father_name} onChange={e => setForm({ ...form, father_name: e.target.value })} /></div>
                  <div className="space-y-2"><Label>{t('students.motherName')}</Label><Input value={form.mother_name} onChange={e => setForm({ ...form, mother_name: e.target.value })} /></div>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-2"><Label>{t('common.phone')}</Label><Input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></div>
                  <div className="space-y-2"><Label>{t('students.whatsapp')}</Label><Input value={form.whatsapp} onChange={e => setForm({ ...form, whatsapp: e.target.value })} /></div>
                  <div className="space-y-2"><Label>{t('common.email')}</Label><Input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></div>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-2"><Label>{t('students.dateOfBirth')}</Label><Input type="date" value={form.date_of_birth} onChange={e => setForm({ ...form, date_of_birth: e.target.value })} /></div>
                  <div className="space-y-2"><Label>{t('students.aadhaar')}</Label><Input value={form.aadhaar} onChange={e => setForm({ ...form, aadhaar: e.target.value })} /></div>
                  <div className="space-y-2"><Label>{t('students.bloodGroup')}</Label>
                    <Select value={form.blood_group} onValueChange={v => setForm({ ...form, blood_group: v })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map(bg => <SelectItem key={bg} value={bg}>{bg}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-2"><Label>{t('students.address')}</Label><Textarea value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} rows={2} /></div>
              </div>
            )}

            {/* Step 1: Academic Info */}
            {step === 1 && (
              <div className="space-y-4">
                <h2 className="text-lg font-semibold">{t('students.academicInfo')}</h2>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2"><Label>{t('students.currentSchool')}</Label><Input value={form.current_school} onChange={e => setForm({ ...form, current_school: e.target.value })} /></div>
                  <div className="space-y-2"><Label>{t('students.currentClass')}</Label><Input value={form.current_class} onChange={e => setForm({ ...form, current_class: e.target.value })} /></div>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-2"><Label>{t('students.board')}</Label>
                    <Select value={form.board} onValueChange={v => setForm({ ...form, board: v })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="CBSE">CBSE</SelectItem>
                        <SelectItem value="UP Board">UP Board</SelectItem>
                        <SelectItem value="ICSE">ICSE</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2"><Label>{t('students.previousPercentage')}</Label><Input type="number" value={form.previous_percentage} onChange={e => setForm({ ...form, previous_percentage: e.target.value })} /></div>
                  <div className="space-y-2"><Label>{t('students.medium')}</Label>
                    <Select value={form.medium} onValueChange={v => setForm({ ...form, medium: v })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="hindi">Hindi</SelectItem>
                        <SelectItem value="english">English</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2"><Label>{t('students.targetExam')}</Label>
                    <Select value={form.target_exam} onValueChange={v => setForm({ ...form, target_exam: v })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="JEE">JEE</SelectItem><SelectItem value="NEET">NEET</SelectItem>
                        <SelectItem value="Board">Board</SelectItem><SelectItem value="Foundation">Foundation</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2"><Label>{t('students.targetYear')}</Label><Input value={form.target_year} onChange={e => setForm({ ...form, target_year: e.target.value })} placeholder="2026" /></div>
                </div>
              </div>
            )}

            {/* Step 2: Course & Batch Selection */}
            {step === 2 && (
              <div className="space-y-4">
                <h2 className="text-lg font-semibold">{t('leads.step_batch')}</h2>
                <div className="space-y-2"><Label>{t('students.course')}</Label>
                  <Select value={form.course_id} onValueChange={v => setForm({ ...form, course_id: v, batch_id: '' })}>
                    <SelectTrigger><SelectValue placeholder={t('common.select')} /></SelectTrigger>
                    <SelectContent>{courses.map(c => <SelectItem key={c.id} value={c.id}>{c.name} {c.code ? `(${c.code})` : ''}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-2"><Label>{t('students.batch')} *</Label>
                  <Select value={form.batch_id} onValueChange={v => setForm({ ...form, batch_id: v })}>
                    <SelectTrigger><SelectValue placeholder={t('common.select')} /></SelectTrigger>
                    <SelectContent>{filteredBatches.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </div>
            )}

            {/* Step 3: Fee Structure */}
            {step === 3 && (
            <div className="space-y-4">
                <h2 className="text-lg font-semibold">{t('fees.structure')}</h2>
                <div className="space-y-2"><Label>{t('fees.structure')}</Label>
                  <Select value={form.fee_structure_id} onValueChange={v => setForm({ ...form, fee_structure_id: v })}>
                    <SelectTrigger><SelectValue placeholder={t('common.select')} /></SelectTrigger>
                    <SelectContent>{filteredFees.map(f => {
                      const bt = (f as any).billing_type || 'yearly';
                      const label = bt === 'yearly' ? `₹${f.total_amount.toLocaleString()}` : `₹${((f as any).monthly_amount || 0).toLocaleString()}/mo`;
                      return <SelectItem key={f.id} value={f.id}>{f.name} — {label}</SelectItem>;
                    })}</SelectContent>
                  </Select>
                </div>
                {selectedFee && (() => {
                  const bt = (selectedFee as any).billing_type || 'yearly';
                  const isMonthly = bt === 'monthly' || bt === 'monthly_per_subject';
                  return (
                    <Card className="bg-muted/50">
                      <CardContent className="p-4 space-y-2">
                        <Badge className="mb-2">{bt === 'yearly' ? 'Yearly' : bt === 'monthly' ? 'Monthly' : 'Per Subject'}</Badge>
                        {isMonthly && (
                          <div className="flex justify-between text-sm">
                            <span>Monthly</span>
                            <span className="font-semibold">₹{((selectedFee as any).monthly_amount || 0).toLocaleString()}</span>
                          </div>
                        )}
                        {isMonthly && (
                          <div className="flex justify-between text-sm">
                            <span>Duration</span>
                            <span>{(selectedFee as any).duration_months || 12} months</span>
                          </div>
                        )}
                        <div className="flex justify-between items-center border-t pt-2">
                          <span className="font-medium">{t('common.total')}</span>
                          <span className="text-xl font-bold">₹{selectedFee.total_amount.toLocaleString()}</span>
                        </div>
                        {feeComponents.length > 0 && (
                          <div className="space-y-1 border-t pt-2">
                            {feeComponents.map(c => (
                              <div key={c.id} className="flex justify-between text-sm">
                                <span className="text-muted-foreground">{c.name}</span>
                                <span>₹{c.amount.toLocaleString()}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  );
                })()}
                {/* Installment selector only for yearly billing */}
                {selectedFee && ((selectedFee as any).billing_type || 'yearly') === 'yearly' && (
                  <>
                    <div className="space-y-2"><Label>{t('fees.installments')}</Label>
                      <Select value={form.installments.toString()} onValueChange={v => setForm({ ...form, installments: Number(v) })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {[1, 2, 3, 4, 6, 12].map(n => <SelectItem key={n} value={n.toString()}>{n} {n === 1 ? t('leads.fullPayment') : t('fees.installments')}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    {form.installments > 1 && (
                      <p className="text-sm text-muted-foreground">
                        ≈ ₹{Math.ceil(selectedFee.total_amount / form.installments).toLocaleString()} {t('leads.perInstallment')}
                      </p>
                    )}
                  </>
                )}
                {selectedFee && ((selectedFee as any).billing_type || 'yearly') !== 'yearly' && (
                  <p className="text-sm text-muted-foreground">
                    {(selectedFee as any).duration_months || 12} monthly installments of ₹{((selectedFee as any).monthly_amount || 0).toLocaleString()} will be auto-generated
                  </p>
                )}
              </div>
            )}

            {/* Step 4: Documents */}
            {step === 4 && (
              <div className="space-y-4">
                <h2 className="text-lg font-semibold">{t('leads.step_documents')}</h2>
                <p className="text-sm text-muted-foreground">{t('leads.documentsHint')}</p>
                <div className="grid grid-cols-2 gap-4">
                  {['Photo', 'Aadhaar Card', 'Previous Marksheet', 'Transfer Certificate'].map(doc => (
                    <Card key={doc} className="border-dashed">
                      <CardContent className="p-4 text-center space-y-2">
                        <input
                          type="file"
                          accept="image/*,.pdf"
                          className="hidden"
                          id={`doc-${doc}`}
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            const ext = file.name.split('.').pop();
                            const path = `admissions/${Date.now()}_${doc.replace(/\s+/g, '_')}.${ext}`;
                            const { error } = await supabase.storage.from('documents').upload(path, file);
                            if (error) {
                              toast({ title: t('common.error'), description: error.message, variant: 'destructive' });
                            } else {
                              const { data: urlData } = supabase.storage.from('documents').getPublicUrl(path);
                              // Store URL temporarily - will be saved as student_documents after admission
                              setForm(f => ({ ...f, [`doc_${doc}`]: urlData.publicUrl }));
                              toast({ title: t('common.success'), description: `${doc} uploaded` });
                            }
                          }}
                        />
                        <label htmlFor={`doc-${doc}`} className="cursor-pointer">
                          {(form as any)[`doc_${doc}`] ? (
                            <Check className="h-8 w-8 mx-auto text-primary" />
                          ) : (
                            <Upload className="h-8 w-8 mx-auto text-muted-foreground" />
                          )}
                          <p className="text-sm font-medium">{doc}</p>
                          <p className="text-xs text-muted-foreground">
                            {(form as any)[`doc_${doc}`] ? (language === 'hi' ? 'अपलोड हो गया' : 'Uploaded') : (language === 'hi' ? 'अपलोड करें' : 'Click to upload')}
                          </p>
                        </label>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            )}

            {/* Step 5: Confirmation */}
            {step === 5 && (
              <div className="space-y-4">
                <h2 className="text-lg font-semibold">{t('leads.step_confirm')}</h2>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div><span className="text-muted-foreground">{t('students.studentName')}:</span> <strong>{form.name}</strong></div>
                  <div><span className="text-muted-foreground">{t('students.fatherName')}:</span> <strong>{form.father_name || '-'}</strong></div>
                  <div><span className="text-muted-foreground">{t('common.phone')}:</span> <strong>{form.phone || '-'}</strong></div>
                  <div><span className="text-muted-foreground">{t('common.email')}:</span> <strong>{form.email || '-'}</strong></div>
                  <div><span className="text-muted-foreground">{t('students.board')}:</span> <strong>{form.board || '-'}</strong></div>
                  <div><span className="text-muted-foreground">{t('students.targetExam')}:</span> <strong>{form.target_exam || '-'}</strong></div>
                  <div><span className="text-muted-foreground">{t('students.batch')}:</span> <strong>{batches.find(b => b.id === form.batch_id)?.name || '-'}</strong></div>
                  <div><span className="text-muted-foreground">{t('fees.structure')}:</span> <strong>{selectedFee ? `${selectedFee.name} (₹${selectedFee.total_amount.toLocaleString()})` : '-'}</strong></div>
                  <div><span className="text-muted-foreground">{t('fees.installments')}:</span> <strong>{form.installments}</strong></div>
                </div>
                <div className="bg-primary/5 border border-primary/20 rounded-md p-4 text-sm">
                  <p className="font-medium text-primary">{t('leads.admissionNote')}</p>
                </div>
              </div>
            )}

            {/* Navigation buttons */}
            <div className="flex justify-between mt-6 pt-4 border-t">
              <Button variant="outline" onClick={() => setStep(Math.max(0, step - 1))} disabled={step === 0}>
                <ArrowLeft className="h-4 w-4 mr-1" />{t('common.back')}
              </Button>
              {step < STEPS.length - 1 ? (
                <Button onClick={() => setStep(step + 1)}>
                  {t('leads.next')} <ArrowRight className="h-4 w-4 ml-1" />
                </Button>
              ) : (
                <Button onClick={handleSubmit} disabled={submitting || !form.name}>
                  <Check className="h-4 w-4 mr-1" />{t('leads.confirmAdmission')}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Credentials Dialog */}
        <Dialog open={credentialsDialog} onOpenChange={(open) => {
          setCredentialsDialog(open);
          if (!open) navigate('/admin/students');
        }}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>{t('credentials.title')}</DialogTitle>
            </DialogHeader>
            {lastCredentials && (
              <div className="space-y-4">
                <p className="text-sm font-medium">{form.name}</p>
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
      </div>
    </DashboardLayout>
  );
}
