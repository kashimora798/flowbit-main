import { useState, useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useLanguage } from '@/contexts/LanguageContext';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/hooks/use-toast';
import { Search, IndianRupee, Receipt, Printer, AlertTriangle, CheckCircle, Download, Users, Filter, X } from 'lucide-react';
import { openReceiptWindow, type ReceiptData } from '@/lib/receiptGenerator';
import { useInstituteSettings } from '@/hooks/useInstituteSettings';
import { exportToCSV } from '@/lib/exportUtils';

export default function AdminFeeCollection() {
  const { t, language } = useLanguage();
  const { toast } = useToast();
  const { user } = useAuth();
  const { settings } = useInstituteSettings();
  const queryClient = useQueryClient();

  // Filters
  const [batches, setBatches] = useState<any[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'paid' | 'pending' | 'partial' | 'overdue'>('all');

  // Batch students list
  const [batchStudents, setBatchStudents] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);

  // Selected student
  const [selectedStudent, setSelectedStudent] = useState<any>(null);
  const [installments, setInstallments] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);

  // Payment form — multi-select installments
  const [selectedInstallmentIds, setSelectedInstallmentIds] = useState<string[]>([]);
  const [paymentForm, setPaymentForm] = useState({ amount: '', payment_mode: 'cash', notes: '', fee_installment_id: '' });
  const [collecting, setCollecting] = useState(false);
  const [receiptDialog, setReceiptDialog] = useState<{ open: boolean; data: ReceiptData | null }>({ open: false, data: null });

  // Discount
  const [discountPresets, setDiscountPresets] = useState<any[]>([]);
  const [discountAmount, setDiscountAmount] = useState('');
  const [discountReason, setDiscountReason] = useState('');
  const [applyingDiscount, setApplyingDiscount] = useState(false);

  const today = new Date().toISOString().split('T')[0];

  useEffect(() => {
    fetchBatches();
  }, []);

  useEffect(() => {
    if (selectedBatchId) fetchBatchStudents();
    else setBatchStudents([]);
  }, [selectedBatchId]);

  // Sync paymentForm.fee_installment_id and amount with multi-select
  useEffect(() => {
    if (selectedInstallmentIds.length === 0) {
      setPaymentForm(f => ({ ...f, fee_installment_id: '', amount: '' }));
    } else if (selectedInstallmentIds.length === 1) {
      const inst = installments.find(i => i.id === selectedInstallmentIds[0]);
      const remaining = inst ? Number(inst.amount) - Number(inst.paid_amount || 0) : 0;
      setPaymentForm(f => ({ ...f, fee_installment_id: selectedInstallmentIds[0], amount: String(Math.max(0, remaining)) }));
    } else {
      // Multi-select: sum remaining of all selected
      const totalRemaining = selectedInstallmentIds.reduce((sum, id) => {
        const inst = installments.find(i => i.id === id);
        return sum + (inst ? Math.max(0, Number(inst.amount) - Number(inst.paid_amount || 0)) : 0);
      }, 0);
      setPaymentForm(f => ({ ...f, fee_installment_id: selectedInstallmentIds[0], amount: String(totalRemaining) }));
    }
  }, [selectedInstallmentIds, installments]);

  const fetchBatches = async () => {
    const { data } = await supabase.from('batches').select('id, name, batch_code, course_id, courses(name)').eq('is_active', true).order('name');
    setBatches(data || []);
  };

  const fetchBatchStudents = async () => {
    const { data } = await supabase
      .from('batch_students')
      .select('student_id, students(id, name, roll_number, phone, student_code)')
      .eq('batch_id', selectedBatchId);
    
    if (!data) { setBatchStudents([]); return; }
    
    const studentIds = data.map(d => d.student_id);
    if (studentIds.length === 0) { setBatchStudents([]); return; }

    const [instRes, payRes] = await Promise.all([
      supabase.from('fee_installments').select('student_id, amount, paid_amount, status, due_date').in('student_id', studentIds),
      supabase.from('fee_payments').select('student_id, amount').in('student_id', studentIds),
    ]);

    const instByStudent: Record<string, any[]> = {};
    (instRes.data || []).forEach(i => { (instByStudent[i.student_id] ||= []).push(i); });
    const payByStudent: Record<string, number> = {};
    (payRes.data || []).forEach(p => { payByStudent[p.student_id] = (payByStudent[p.student_id] || 0) + Number(p.amount); });

    const enriched = data.map(d => {
      const s = d.students as any;
      const insts = instByStudent[d.student_id] || [];
      const totalFee = insts.reduce((sum: number, i: any) => sum + Number(i.amount), 0);
      const totalPaid = payByStudent[d.student_id] || 0;
      const overdue = insts.filter((i: any) => i.status !== 'paid' && i.due_date < today).length;
      const hasPending = insts.some((i: any) => i.status === 'pending');
      const hasPartial = insts.some((i: any) => i.status === 'partial');
      const allPaid = insts.length > 0 && insts.every((i: any) => i.status === 'paid');
      return { ...s, totalFee, totalPaid, balance: totalFee - totalPaid, overdue, hasPending, hasPartial, allPaid };
    });

    setBatchStudents(enriched);
  };

  const filteredStudents = batchStudents.filter(s => {
    if (statusFilter === 'paid' && !s.allPaid) return false;
    if (statusFilter === 'pending' && !s.hasPending) return false;
    if (statusFilter === 'partial' && !s.hasPartial) return false;
    if (statusFilter === 'overdue' && s.overdue === 0) return false;
    return true;
  });

  const searchStudents = async () => {
    if (!searchQuery.trim()) return;
    const { data } = await supabase.from('students').select('*').or(`name.ilike.%${searchQuery}%,roll_number.ilike.%${searchQuery}%,student_code.ilike.%${searchQuery}%,phone.ilike.%${searchQuery}%`).limit(20);
    setSearchResults(data || []);
  };

  const selectStudent = async (student: any) => {
    setSelectedStudent(student);
    setSearchResults([]);
    const [instRes, payRes] = await Promise.all([
      supabase.from('fee_installments').select('*, fee_structures(name, id)').eq('student_id', student.id).order('due_date'),
      supabase.from('fee_payments').select('*').eq('student_id', student.id).order('payment_date', { ascending: false }),
    ]);
    setInstallments(instRes.data || []);
    setPayments(payRes.data || []);
    // Don't reset selectedInstallmentIds here — caller will handle if needed
    setPaymentForm({ amount: '', payment_mode: 'cash', notes: '', fee_installment_id: '' });
    setDiscountAmount(''); setDiscountReason('');
    const fsIds = [...new Set((instRes.data || []).map((i: any) => i.fee_structure_id))];
    if (fsIds.length > 0) {
      const { data: presets } = await supabase.from('fee_discounts' as any).select('*').in('fee_structure_id', fsIds);
      setDiscountPresets((presets as any[]) || []);
    } else {
      setDiscountPresets([]);
    }
  };

  const clearStudent = () => {
    setSelectedStudent(null);
    setInstallments([]);
    setPayments([]);
    setSelectedInstallmentIds([]);
    setPaymentForm({ amount: '', payment_mode: 'cash', notes: '', fee_installment_id: '' });
  };

  const getMonthFromDueDate = (dueDate: string): string => {
    if (!dueDate) return '';
    const d = new Date(dueDate);
    return d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  };

  // Sequential validation: check if earlier installments in the same fee_structure are unpaid
  const canSelectInstallment = (inst: any): { allowed: boolean; message?: string } => {
    if (inst.status === 'paid') return { allowed: false };
    const sameStructure = installments.filter(i => i.fee_structure_id === inst.fee_structure_id);
    const unpaidBefore = sameStructure.some(
      i => i.installment_number < inst.installment_number && i.status !== 'paid' && !selectedInstallmentIds.includes(i.id)
    );
    if (unpaidBefore) {
      return { allowed: false, message: language === 'hi' ? 'पिछले माह का शुल्क भुगतान नहीं हुआ है' : 'Previous month fee is not paid. Pay in order.' };
    }
    return { allowed: true };
  };

  const toggleInstallmentSelection = (inst: any) => {
    if (inst.status === 'paid') return;
    
    // If already selected, deselect
    if (selectedInstallmentIds.includes(inst.id)) {
      // Also deselect any later ones that depend on this
      const sameStructure = installments.filter(i => i.fee_structure_id === inst.fee_structure_id);
      const laterSelected = selectedInstallmentIds.filter(id => {
        const later = sameStructure.find(i => i.id === id);
        return later && later.installment_number > inst.installment_number;
      });
      setSelectedInstallmentIds(prev => prev.filter(id => id !== inst.id && !laterSelected.includes(id)));
      return;
    }

    // Check sequential order
    const check = canSelectInstallment(inst);
    if (!check.allowed) {
      if (check.message) toast({ title: check.message, variant: 'destructive' });
      return;
    }
    setSelectedInstallmentIds(prev => [...prev, inst.id]);
  };

  const buildReceiptData = (payment: any, student: any, installment?: any): ReceiptData => {
    const paidAmount = Number(payment.amount);
    const instTotal = installment ? Number(installment.amount) : 0;
    // Use post-payment paid_amount for accurate display
    const currentPaid = installment ? Number(installment.paid_amount || 0) : 0;
    const isPartial = installment && (currentPaid < instTotal);
    return {
      receiptNumber: payment.receipt_number || '',
      studentName: student?.name || '',
      rollNumber: student?.roll_number || undefined,
      feeStructureName: installment?.fee_structures?.name || undefined,
      installmentNumber: installment?.installment_number || undefined,
      amount: paidAmount,
      paymentMode: payment.payment_mode || 'cash',
      paymentDate: payment.payment_date,
      notes: payment.notes || undefined,
      isPartialPayment: isPartial,
      installmentTotal: instTotal || undefined,
      totalPaidSoFar: currentPaid || undefined,
      remainingBalance: isPartial ? instTotal - currentPaid : undefined,
      feeMonth: installment?.due_date ? getMonthFromDueDate(installment.due_date) : undefined,
      // Pass discount info from installment
      discountAmount: installment?.discount_amount && Number(installment.discount_amount) > 0 ? Number(installment.discount_amount) : undefined,
      discountReason: installment?.discount_reason || undefined,
      institute: {
        name: settings?.name || 'Institute',
        logoUrl: settings?.logo_url, address: settings?.address, city: settings?.city,
        state: settings?.state, pincode: settings?.pincode, phone: settings?.phone,
        email: settings?.email, gstNumber: settings?.gst_number,
        gstPercentage: settings?.gst_percentage ? Number(settings.gst_percentage) : null,
        panNumber: settings?.pan_number, website: settings?.website,
      },
    };
  };

  const collectPayment = async () => {
    if (!selectedStudent || !paymentForm.amount) return;
    
    // Enforce installment selection
    if (selectedInstallmentIds.length === 0) {
      toast({ title: language === 'hi' ? 'पहले किस्त चुनें' : 'Select an installment first', variant: 'destructive' });
      return;
    }

    setCollecting(true);
    const { data: settingsData } = await supabase.from('institute_settings').select('receipt_prefix').limit(1).maybeSingle();
    const prefix = settingsData?.receipt_prefix || 'RCP';

    // Process each selected installment
    let lastReceiptData: ReceiptData | null = null;

    for (const instId of selectedInstallmentIds) {
      const inst = installments.find(i => i.id === instId);
      if (!inst) continue;
      const remaining = Math.max(0, Number(inst.amount) - Number(inst.paid_amount || 0));
      if (remaining <= 0) continue;

      const { count } = await supabase.from('fee_payments').select('*', { count: 'exact', head: true });
      const receiptNumber = `${prefix}-${String((count || 0) + 1).padStart(6, '0')}`;

      const { data: paymentData, error } = await supabase.from('fee_payments').insert({
        student_id: selectedStudent.id, amount: remaining,
        payment_mode: paymentForm.payment_mode, notes: paymentForm.notes || null,
        fee_installment_id: instId,
        receipt_number: receiptNumber, collected_by: user?.id,
      }).select().single();

      if (error) {
        toast({ title: t('common.error'), description: error.message, variant: 'destructive' });
        break;
      }

      // Update installment
      const newPaid = Number(inst.paid_amount || 0) + remaining;
      const totalAmount = Number(inst.amount);
      await supabase.from('fee_installments').update({
        paid_amount: Math.min(newPaid, totalAmount),
        status: newPaid >= totalAmount ? 'paid' : 'partial',
      }).eq('id', instId);

      // Re-fetch the fresh installment for receipt
      const { data: freshInst } = await supabase.from('fee_installments').select('*, fee_structures(name, id)').eq('id', instId).single();
      lastReceiptData = buildReceiptData({ ...paymentData, receipt_number: receiptNumber }, selectedStudent, freshInst);
    }

    if (lastReceiptData) {
      setReceiptDialog({ open: true, data: lastReceiptData });
    }
    
    setSelectedInstallmentIds([]);
    setPaymentForm({ amount: '', payment_mode: 'cash', notes: '', fee_installment_id: '' });
    await selectStudent(selectedStudent);
    if (selectedBatchId) fetchBatchStudents();
    queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
    setCollecting(false);
  };

  const handlePrintReceipt = (payment: any) => {
    const linkedInstallment = installments.find(i => i.id === payment.fee_installment_id);
    openReceiptWindow(buildReceiptData(payment, selectedStudent, linkedInstallment));
  };

  const exportBatchFees = () => {
    if (filteredStudents.length === 0) return;
    const rows = filteredStudents.map(s => ({
      Name: s.name, 'Roll No': s.roll_number || '', Phone: s.phone || '',
      'Total Fee': s.totalFee, 'Total Paid': s.totalPaid, Balance: s.balance,
      'Overdue Count': s.overdue, Status: s.allPaid ? 'Paid' : s.overdue > 0 ? 'Overdue' : 'Pending',
    }));
    const batchName = batches.find(b => b.id === selectedBatchId)?.name || 'batch';
    exportToCSV(rows, `fees-${batchName}-${today}`);
  };

  const exportPaymentHistory = () => {
    if (payments.length === 0) return;
    const rows = payments.map(p => ({
      Receipt: p.receipt_number, Date: p.payment_date,
      Amount: Number(p.amount), Mode: p.payment_mode, Notes: p.notes || '',
    }));
    exportToCSV(rows, `payments-${selectedStudent?.name || 'student'}-${today}`);
  };

  const totalPaid = payments.reduce((s, p) => s + Number(p.amount), 0);
  const totalDue = installments.reduce((s, i) => s + Number(i.amount), 0);
  const overdueCount = installments.filter(i => i.status !== 'paid' && i.due_date < today).length;

  // Batch-level stats
  const batchTotalFee = filteredStudents.reduce((s, st) => s + st.totalFee, 0);
  const batchTotalPaid = filteredStudents.reduce((s, st) => s + st.totalPaid, 0);
  const batchTotalOverdue = filteredStudents.reduce((s, st) => s + st.overdue, 0);

  // Selected installments summary text
  const selectedInstSummary = selectedInstallmentIds.map(id => {
    const inst = installments.find(i => i.id === id);
    return inst ? `#${inst.installment_number} (${getMonthFromDueDate(inst.due_date)})` : '';
  }).filter(Boolean).join(', ');

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <IndianRupee className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold">{t('fees.collection')}</h1>
          </div>
        </div>

        {/* Student selected - show detail view */}
        {selectedStudent ? (
          <>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={clearStudent}>
                <X className="h-4 w-4 mr-1" />{language === 'hi' ? 'वापस' : 'Back'}
              </Button>
              <h2 className="text-lg font-semibold">{selectedStudent.name} {selectedStudent.roll_number ? `(${selectedStudent.roll_number})` : ''}</h2>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <Card><CardContent className="pt-4 text-center">
                <p className="text-xs text-muted-foreground">{language === 'hi' ? 'कुल शुल्क' : 'Total Fee'}</p>
                <p className="text-lg font-bold">₹{totalDue.toLocaleString()}</p>
              </CardContent></Card>
              <Card><CardContent className="pt-4 text-center">
                <p className="text-xs text-muted-foreground">{t('dashboard.paid')}</p>
                <p className="text-lg font-bold text-green-600">₹{totalPaid.toLocaleString()}</p>
              </CardContent></Card>
              <Card><CardContent className="pt-4 text-center">
                <p className="text-xs text-muted-foreground">{language === 'hi' ? 'शेष' : 'Balance'}</p>
                <p className={`text-lg font-bold ${totalDue - totalPaid > 0 ? 'text-destructive' : 'text-green-600'}`}>₹{(totalDue - totalPaid).toLocaleString()}</p>
              </CardContent></Card>
              <Card><CardContent className="pt-4 text-center">
                <p className="text-xs text-muted-foreground">{language === 'hi' ? 'अतिदेय' : 'Overdue'}</p>
                <p className="text-lg font-bold text-destructive">{overdueCount}</p>
              </CardContent></Card>
            </div>

            {overdueCount > 0 && (
              <div className="flex items-center gap-2 p-3 rounded-md bg-destructive/10 border border-destructive/20">
                <AlertTriangle className="h-4 w-4 text-destructive" />
                <span className="text-sm text-destructive font-medium">
                  {overdueCount} {language === 'hi' ? 'किस्त(ें) अतिदेय' : 'installment(s) overdue'}
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <Card>
                <CardHeader><CardTitle>{t('fees.installments')}</CardTitle></CardHeader>
                <CardContent className="p-0 overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-10"></TableHead>
                        <TableHead>#</TableHead>
                        <TableHead>{language === 'hi' ? 'माह' : 'Month'}</TableHead>
                        <TableHead>{t('fees.amount')}</TableHead>
                        <TableHead>{language === 'hi' ? 'भुगतान' : 'Paid'}</TableHead>
                        <TableHead>{t('fees.dueDate')}</TableHead>
                        <TableHead>{t('common.status')}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {installments.map(i => {
                        const paidAmt = Number(i.paid_amount || 0);
                        const remaining = Number(i.amount) - paidAmt;
                        const isOverdue = i.status !== 'paid' && i.due_date < today;
                        const isSelected = selectedInstallmentIds.includes(i.id);
                        const check = canSelectInstallment(i);
                        const isDisabled = i.status === 'paid' || !check.allowed;
                        return (
                          <TableRow
                            key={i.id}
                            className={`${isSelected ? 'bg-primary/10' : i.status !== 'paid' && check.allowed ? 'cursor-pointer hover:bg-muted' : ''}`}
                            onClick={() => toggleInstallmentSelection(i)}
                          >
                            <TableCell>
                              {i.status !== 'paid' && (
                                <Checkbox
                                  checked={isSelected}
                                  disabled={isDisabled && !isSelected}
                                  onCheckedChange={() => toggleInstallmentSelection(i)}
                                  onClick={e => e.stopPropagation()}
                                />
                              )}
                            </TableCell>
                            <TableCell>{i.installment_number}</TableCell>
                            <TableCell className="text-xs">{getMonthFromDueDate(i.due_date)}</TableCell>
                            <TableCell>₹{Number(i.amount).toLocaleString()}</TableCell>
                            <TableCell>₹{paidAmt.toLocaleString()}</TableCell>
                            <TableCell className={isOverdue ? 'text-destructive font-medium' : ''}>{i.due_date}</TableCell>
                            <TableCell>
                              <div className="flex items-center gap-1">
                                {i.status === 'paid' ? (
                                  <Badge variant="default"><CheckCircle className="h-3 w-3 mr-1" />{t('dashboard.paid')}</Badge>
                                ) : i.status === 'partial' ? (
                                  <Badge variant="secondary">{language === 'hi' ? 'आंशिक' : 'Partial'}</Badge>
                                ) : (
                                  <Badge variant="destructive">{t('dashboard.pending')}</Badge>
                                )}
                                {isOverdue && <Badge variant="outline" className="text-destructive border-destructive text-xs">{language === 'hi' ? 'अतिदेय' : 'Overdue'}</Badge>}
                                {i.discount_amount && Number(i.discount_amount) > 0 && (
                                  <Badge variant="outline" className="text-green-600 border-green-600 text-xs">
                                    {language === 'hi' ? 'छूट' : 'Disc'}: ₹{Number(i.discount_amount).toLocaleString()}
                                  </Badge>
                                )}
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                      {installments.length === 0 && <TableRow><TableCell colSpan={7} className="text-center py-4 text-muted-foreground">{t('fees.noInstallments')}</TableCell></TableRow>}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>

              <Card>
                <CardHeader><CardTitle>{t('fees.collectPayment')}</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  {selectedInstallmentIds.length > 0 ? (
                    <div className="text-sm p-2 rounded bg-muted flex justify-between items-center">
                      <span>{language === 'hi' ? 'चयनित' : 'Selected'}: {selectedInstSummary}</span>
                      <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setSelectedInstallmentIds([])}><X className="h-3 w-3" /></Button>
                    </div>
                  ) : (
                    <div className="text-sm p-2 rounded bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-400">
                      {language === 'hi' ? '⬅️ बाईं ओर से किस्त चुनें' : '⬅️ Select installment(s) from the table'}
                    </div>
                  )}

                  {/* Discount Section — only for single installment */}
                  {selectedInstallmentIds.length === 1 && (
                    <div className="border rounded-md p-3 space-y-2 bg-green-50/50 dark:bg-green-950/10">
                      <Label className="text-sm font-medium">{language === 'hi' ? 'छूट लागू करें' : 'Apply Discount'}</Label>
                      {discountPresets.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {discountPresets.map((p: any) => {
                            const inst = installments.find(i => i.id === selectedInstallmentIds[0]);
                            const instAmt = inst ? Number(inst.amount) : 0;
                            const calcAmt = (p as any).discount_type === 'percentage' ? Math.round(instAmt * Number((p as any).value) / 100) : Number((p as any).value);
                            return (
                              <Button key={p.id} variant="outline" size="sm" className="text-xs" onClick={() => { setDiscountAmount(String(calcAmt)); setDiscountReason((p as any).name); }}>
                                {(p as any).name} ({(p as any).discount_type === 'percentage' ? `${(p as any).value}%` : `₹${(p as any).value}`})
                              </Button>
                            );
                          })}
                        </div>
                      )}
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <Input type="number" placeholder={language === 'hi' ? 'छूट राशि' : 'Discount ₹'} value={discountAmount} onChange={e => setDiscountAmount(e.target.value)} />
                        </div>
                        <div>
                          <Input placeholder={language === 'hi' ? 'कारण' : 'Reason'} value={discountReason} onChange={e => setDiscountReason(e.target.value)} />
                        </div>
                      </div>
                      {discountAmount && (
                        <Button size="sm" variant="secondary" disabled={applyingDiscount} onClick={async () => {
                          const instId = selectedInstallmentIds[0];
                          if (!instId || !discountAmount) return;
                          setApplyingDiscount(true);
                          const inst = installments.find(i => i.id === instId);
                          const newAmount = Math.max(0, Number(inst.amount) - Number(discountAmount));
                          await supabase.from('fee_installments').update({
                            discount_amount: Number(discountAmount),
                            discount_reason: discountReason || null,
                            amount: newAmount,
                          } as any).eq('id', instId);
                          toast({ title: language === 'hi' ? 'छूट लागू' : 'Discount Applied' });
                          // Preserve selection after refresh
                          const savedIds = [...selectedInstallmentIds];
                          await selectStudent(selectedStudent);
                          setSelectedInstallmentIds(savedIds);
                          setApplyingDiscount(false);
                        }}>
                          {language === 'hi' ? 'छूट लागू करें' : 'Apply Discount'}
                        </Button>
                      )}
                    </div>
                  )}

                  <div><Label>{t('fees.amount')}</Label><Input type="number" value={paymentForm.amount} onChange={e => setPaymentForm({ ...paymentForm, amount: e.target.value })} /></div>
                  <div>
                    <Label>{t('fees.paymentMode')}</Label>
                    <Select value={paymentForm.payment_mode} onValueChange={v => setPaymentForm({ ...paymentForm, payment_mode: v })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="cash">{t('fees.cash')}</SelectItem>
                        <SelectItem value="cheque">{language === 'hi' ? 'चेक' : 'Cheque'}</SelectItem>
                        <SelectItem value="bank_transfer">{language === 'hi' ? 'बैंक ट्रांसफर' : 'Bank Transfer'}</SelectItem>
                        <SelectItem value="upi">UPI</SelectItem>
                        <SelectItem value="online">{language === 'hi' ? 'ऑनलाइन' : 'Online'}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div><Label>{t('common.notes')}</Label><Input value={paymentForm.notes} onChange={e => setPaymentForm({ ...paymentForm, notes: e.target.value })} /></div>
                  <Button onClick={collectPayment} disabled={!paymentForm.amount || collecting || selectedInstallmentIds.length === 0} className="w-full">
                    <Receipt className="h-4 w-4 mr-1" />{t('fees.collectAndGenerateReceipt')}
                    {selectedInstallmentIds.length > 1 && ` (${selectedInstallmentIds.length})`}
                  </Button>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>{t('fees.paymentHistory')}</CardTitle>
                {payments.length > 0 && (
                  <Button variant="outline" size="sm" onClick={exportPaymentHistory}>
                    <Download className="h-4 w-4 mr-1" />{language === 'hi' ? 'निर्यात' : 'Export'}
                  </Button>
                )}
              </CardHeader>
              <CardContent className="p-0 overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('fees.receiptNo')}</TableHead>
                      <TableHead>{language === 'hi' ? 'माह' : 'Month'}</TableHead>
                      <TableHead>{t('common.date')}</TableHead>
                      <TableHead>{t('fees.amount')}</TableHead>
                      <TableHead>{t('fees.paymentMode')}</TableHead>
                      <TableHead>{t('common.notes')}</TableHead>
                      <TableHead>{language === 'hi' ? 'रसीद' : 'Receipt'}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {payments.map(p => {
                      const linkedInst = installments.find(i => i.id === p.fee_installment_id);
                      return (
                        <TableRow key={p.id}>
                          <TableCell className="font-mono text-xs">{p.receipt_number}</TableCell>
                          <TableCell className="text-xs">{linkedInst ? getMonthFromDueDate(linkedInst.due_date) : '-'}</TableCell>
                          <TableCell>{p.payment_date}</TableCell>
                          <TableCell>₹{Number(p.amount).toLocaleString()}</TableCell>
                          <TableCell><Badge variant="outline">{p.payment_mode}</Badge></TableCell>
                          <TableCell className="text-xs">{p.notes || '-'}</TableCell>
                          <TableCell>
                            <Button variant="ghost" size="icon" onClick={() => handlePrintReceipt(p)}>
                              <Printer className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                    {payments.length === 0 && <TableRow><TableCell colSpan={7} className="text-center py-4 text-muted-foreground">{t('common.noData')}</TableCell></TableRow>}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </>
        ) : (
          /* No student selected - show batch browse + search */
          <>
            <Tabs defaultValue="batch">
              <TabsList>
                <TabsTrigger value="batch"><Users className="h-4 w-4 mr-1" />{language === 'hi' ? 'बैच से चुनें' : 'Browse by Batch'}</TabsTrigger>
                <TabsTrigger value="search"><Search className="h-4 w-4 mr-1" />{language === 'hi' ? 'खोजें' : 'Search Student'}</TabsTrigger>
              </TabsList>

              <TabsContent value="batch" className="space-y-4">
                <div className="flex flex-wrap gap-3 items-end">
                  <div className="w-64">
                    <Label>{language === 'hi' ? 'बैच चुनें' : 'Select Batch'}</Label>
                    <Select value={selectedBatchId} onValueChange={setSelectedBatchId}>
                      <SelectTrigger><SelectValue placeholder={language === 'hi' ? 'बैच चुनें...' : 'Choose batch...'} /></SelectTrigger>
                      <SelectContent>
                        {batches.map(b => (
                          <SelectItem key={b.id} value={b.id}>{b.name} {b.batch_code ? `(${b.batch_code})` : ''}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  {selectedBatchId && (
                    <>
                      <div>
                        <Label><Filter className="h-3 w-3 inline mr-1" />{language === 'hi' ? 'स्थिति' : 'Status'}</Label>
                        <Select value={statusFilter} onValueChange={(v: any) => setStatusFilter(v)}>
                          <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="all">{language === 'hi' ? 'सभी' : 'All'}</SelectItem>
                            <SelectItem value="paid">{language === 'hi' ? 'भुगतान' : 'Paid'}</SelectItem>
                            <SelectItem value="pending">{language === 'hi' ? 'बकाया' : 'Pending'}</SelectItem>
                            <SelectItem value="partial">{language === 'hi' ? 'आंशिक' : 'Partial'}</SelectItem>
                            <SelectItem value="overdue">{language === 'hi' ? 'अतिदेय' : 'Overdue'}</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <Button variant="outline" size="sm" onClick={exportBatchFees}>
                        <Download className="h-4 w-4 mr-1" />{language === 'hi' ? 'निर्यात' : 'Export'}
                      </Button>
                    </>
                  )}
                </div>

                {selectedBatchId && (
                  <>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                      <Card><CardContent className="pt-4 text-center">
                        <p className="text-xs text-muted-foreground">{language === 'hi' ? 'छात्र' : 'Students'}</p>
                        <p className="text-lg font-bold">{filteredStudents.length}</p>
                      </CardContent></Card>
                      <Card><CardContent className="pt-4 text-center">
                        <p className="text-xs text-muted-foreground">{language === 'hi' ? 'कुल शुल्क' : 'Total Fee'}</p>
                        <p className="text-lg font-bold">₹{batchTotalFee.toLocaleString()}</p>
                      </CardContent></Card>
                      <Card><CardContent className="pt-4 text-center">
                        <p className="text-xs text-muted-foreground">{language === 'hi' ? 'संग्रहित' : 'Collected'}</p>
                        <p className="text-lg font-bold text-green-600">₹{batchTotalPaid.toLocaleString()}</p>
                      </CardContent></Card>
                      <Card><CardContent className="pt-4 text-center">
                        <p className="text-xs text-muted-foreground">{language === 'hi' ? 'अतिदेय' : 'Overdue'}</p>
                        <p className="text-lg font-bold text-destructive">{batchTotalOverdue}</p>
                      </CardContent></Card>
                    </div>

                    <Card>
                      <CardContent className="p-0 overflow-x-auto">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>{t('common.name')}</TableHead>
                              <TableHead>{language === 'hi' ? 'रोल नं.' : 'Roll No'}</TableHead>
                              <TableHead>{language === 'hi' ? 'कुल शुल्क' : 'Total Fee'}</TableHead>
                              <TableHead>{t('dashboard.paid')}</TableHead>
                              <TableHead>{language === 'hi' ? 'शेष' : 'Balance'}</TableHead>
                              <TableHead>{t('common.status')}</TableHead>
                              <TableHead>{language === 'hi' ? 'कार्रवाई' : 'Action'}</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {filteredStudents.map(s => (
                              <TableRow key={s.id}>
                                <TableCell className="font-medium">{s.name}</TableCell>
                                <TableCell>{s.roll_number || '-'}</TableCell>
                                <TableCell>₹{s.totalFee.toLocaleString()}</TableCell>
                                <TableCell className="text-green-600">₹{s.totalPaid.toLocaleString()}</TableCell>
                                <TableCell className={s.balance > 0 ? 'text-destructive font-medium' : 'text-green-600'}>₹{s.balance.toLocaleString()}</TableCell>
                                <TableCell>
                                  <div className="flex gap-1">
                                    {s.allPaid ? (
                                      <Badge variant="default"><CheckCircle className="h-3 w-3 mr-1" />{t('dashboard.paid')}</Badge>
                                    ) : s.overdue > 0 ? (
                                      <Badge variant="destructive"><AlertTriangle className="h-3 w-3 mr-1" />{language === 'hi' ? 'अतिदेय' : 'Overdue'} ({s.overdue})</Badge>
                                    ) : (
                                      <Badge variant="secondary">{t('dashboard.pending')}</Badge>
                                    )}
                                  </div>
                                </TableCell>
                                <TableCell>
                                  <Button size="sm" variant="outline" onClick={() => { setSelectedInstallmentIds([]); selectStudent(s); }}>
                                    <IndianRupee className="h-3 w-3 mr-1" />{language === 'hi' ? 'शुल्क' : 'Fees'}
                                  </Button>
                                </TableCell>
                              </TableRow>
                            ))}
                            {filteredStudents.length === 0 && (
                              <TableRow><TableCell colSpan={7} className="text-center py-6 text-muted-foreground">{t('common.noData')}</TableCell></TableRow>
                            )}
                          </TableBody>
                        </Table>
                      </CardContent>
                    </Card>
                  </>
                )}

                {!selectedBatchId && (
                  <div className="text-center py-12 text-muted-foreground">
                    <Users className="h-12 w-12 mx-auto mb-3 opacity-30" />
                    <p>{language === 'hi' ? 'छात्रों को देखने के लिए बैच चुनें' : 'Select a batch to view students'}</p>
                  </div>
                )}
              </TabsContent>

              <TabsContent value="search" className="space-y-4">
                <Card>
                  <CardContent className="pt-6">
                    <div className="flex gap-2">
                      <Input placeholder={language === 'hi' ? 'नाम, रोल नं., फोन से खोजें...' : 'Search by name, roll no, phone...'} value={searchQuery} onChange={e => setSearchQuery(e.target.value)} onKeyDown={e => e.key === 'Enter' && searchStudents()} />
                      <Button onClick={searchStudents}><Search className="h-4 w-4" /></Button>
                    </div>
                    {searchResults.length > 0 && (
                      <div className="mt-3 space-y-1 border rounded-md divide-y">
                        {searchResults.map(s => (
                          <div key={s.id} className="flex justify-between items-center p-3 hover:bg-muted cursor-pointer" onClick={() => { setSelectedInstallmentIds([]); selectStudent(s); }}>
                            <div>
                              <span className="font-medium">{s.name}</span>
                              {s.roll_number && <span className="text-sm text-muted-foreground ml-2">({s.roll_number})</span>}
                            </div>
                            <span className="text-sm text-muted-foreground">{s.phone || ''}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </>
        )}
      </div>

      <Dialog open={receiptDialog.open} onOpenChange={o => setReceiptDialog({ open: o, data: receiptDialog.data })}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{language === 'hi' ? 'भुगतान सफल!' : 'Payment Collected!'}</DialogTitle></DialogHeader>
          {receiptDialog.data && (
            <div className="space-y-4">
              <div className="p-4 rounded-lg bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-800 text-center">
                <CheckCircle className="h-10 w-10 text-green-600 mx-auto mb-2" />
                <p className="text-xl font-bold">₹{receiptDialog.data.amount.toLocaleString()}</p>
                <p className="text-sm text-muted-foreground">{language === 'hi' ? 'रसीद' : 'Receipt'}: {receiptDialog.data.receiptNumber}</p>
                {receiptDialog.data.feeMonth && <p className="text-xs text-muted-foreground">{language === 'hi' ? 'माह' : 'Month'}: {receiptDialog.data.feeMonth}</p>}
                {receiptDialog.data.discountAmount && receiptDialog.data.discountAmount > 0 && (
                  <p className="text-xs text-green-600 mt-1">{language === 'hi' ? 'छूट' : 'Discount'}: ₹{receiptDialog.data.discountAmount.toLocaleString()}</p>
                )}
                {receiptDialog.data.isPartialPayment && receiptDialog.data.remainingBalance && (
                  <p className="text-xs text-amber-600 mt-1">{language === 'hi' ? 'शेष राशि' : 'Remaining'}: ₹{receiptDialog.data.remainingBalance.toLocaleString()}</p>
                )}
              </div>
              <div className="flex gap-2">
                <Button className="flex-1" onClick={() => openReceiptWindow(receiptDialog.data!)}>
                  <Printer className="h-4 w-4 mr-1" />{language === 'hi' ? 'रसीद प्रिंट करें' : 'Print Receipt'}
                </Button>
                <Button variant="outline" className="flex-1" onClick={() => setReceiptDialog({ open: false, data: null })}>
                  {language === 'hi' ? 'बंद करें' : 'Close'}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}
