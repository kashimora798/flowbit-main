import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { IndianRupee, Printer, AlertTriangle, ChevronDown, CheckCircle, Clock, CalendarClock, TrendingUp } from 'lucide-react';
import { openReceiptWindow, type ReceiptData } from '@/lib/receiptGenerator';
import { useInstituteSettings } from '@/hooks/useInstituteSettings';
import { toast } from 'sonner';

export default function StudentFees() {
  const { t, language } = useLanguage();
  const { user } = useAuth();
  const { settings } = useInstituteSettings();
  const [installments, setInstallments] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [feeComponents, setFeeComponents] = useState<any[]>([]);
  const [student, setStudent] = useState<any>(null);

  const today = new Date().toISOString().split('T')[0];

  useEffect(() => {
    if (user) fetchData();
  }, [user]);

  const fetchData = async () => {
    const { data: stud } = await supabase.from('students').select('id, name, roll_number').eq('student_user_id', user!.id).maybeSingle();
    if (!stud) return;
    setStudent(stud);
    const [instRes, payRes, compRes] = await Promise.all([
      supabase.from('fee_installments').select('*, fee_structures(name)').eq('student_id', stud.id).order('due_date'),
      supabase.from('fee_payments').select('*').eq('student_id', stud.id).order('payment_date', { ascending: false }),
      supabase.from('fee_components').select('*, fee_structures!inner(id)'),
    ]);
    setInstallments(instRes.data || []);
    setPayments(payRes.data || []);
    setFeeComponents(compRes.data || []);
  };

  const getMonthFromDueDate = (dueDate: string): string => {
    if (!dueDate) return '';
    const d = new Date(dueDate);
    return d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  };

  const buildReceiptData = (payment: any): ReceiptData => {
    const inst = installments.find(i => i.id === payment.fee_installment_id);
    const paidAmount = Number(payment.amount);
    const instTotal = inst ? Number(inst.amount) : 0;
    const currentPaid = inst ? Number(inst.paid_amount || 0) : 0;
    const isPartial = inst && inst.status === 'partial';
    return {
      receiptNumber: payment.receipt_number || '',
      studentName: student?.name || '',
      rollNumber: student?.roll_number || undefined,
      feeStructureName: inst?.fee_structures?.name || undefined,
      installmentNumber: inst?.installment_number || undefined,
      amount: paidAmount,
      paymentMode: payment.payment_mode || 'cash',
      paymentDate: payment.payment_date,
      notes: payment.notes || undefined,
      isPartialPayment: isPartial,
      installmentTotal: instTotal || undefined,
      totalPaidSoFar: currentPaid || undefined,
      remainingBalance: isPartial ? instTotal - currentPaid : undefined,
      feeMonth: inst?.due_date ? getMonthFromDueDate(inst.due_date) : undefined,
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

  const overdueInstallments = installments.filter(i => i.status !== 'paid' && i.due_date < today);
  const overdueAmount = overdueInstallments.reduce((s, i) => s + Number(i.amount) - Number(i.paid_amount || 0), 0);
  const paidCount = installments.filter(i => i.status === 'paid').length;
  const totalCount = installments.length;
  const progressPercent = totalCount > 0 ? Math.round((paidCount / totalCount) * 100) : 0;
  const totalPaid = payments.reduce((s, p) => s + Number(p.amount), 0);

  // Next upcoming unpaid installment (not overdue)
  const upcomingInstallments = installments.filter(i => i.status !== 'paid' && i.due_date >= today);
  const nextDue = upcomingInstallments[0];
  const nextDueAmount = nextDue ? Number(nextDue.amount) - Number(nextDue.paid_amount || 0) : 0;

  const feeStructureIds = [...new Set(installments.map(i => i.fee_structure_id))];

  // Filter for upcoming & overdue tab
  const urgentInstallments = installments.filter(i => i.status !== 'paid' && (i.due_date < today || i === nextDue || (upcomingInstallments[1] && i === upcomingInstallments[1])));


  return (
    <DashboardLayout>
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <IndianRupee className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold">{t('dashboard.feeStatus')}</h1>
        </div>

        {overdueInstallments.length > 0 && (
          <div className="flex items-center gap-2 p-3 rounded-md bg-destructive/10 border border-destructive/20">
            <AlertTriangle className="h-4 w-4 text-destructive" />
            <span className="text-sm text-destructive font-medium">
              {overdueInstallments.length} {language === 'hi' ? 'किस्त(ें) अतिदेय हैं' : 'installment(s) are overdue'}. {language === 'hi' ? 'कृपया जल्द भुगतान करें।' : 'Please pay soon.'}
            </span>
          </div>
        )}

        {/* Smart KPI Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card><CardContent className="pt-6 text-center">
            <CalendarClock className="h-5 w-5 mx-auto text-primary mb-1" />
            <p className="text-sm text-muted-foreground">{language === 'hi' ? 'अगला भुगतान' : 'Next Due'}</p>
            {nextDue ? (
              <>
                <p className="text-xl font-bold">₹{nextDueAmount.toLocaleString()}</p>
                <p className="text-xs text-muted-foreground">{nextDue.due_date}</p>
              </>
            ) : (
              <p className="text-xl font-bold text-green-600">—</p>
            )}
          </CardContent></Card>
          <Card className={overdueAmount > 0 ? 'border-destructive/30' : ''}>
            <CardContent className="pt-6 text-center">
              <AlertTriangle className={`h-5 w-5 mx-auto mb-1 ${overdueAmount > 0 ? 'text-destructive' : 'text-muted-foreground'}`} />
              <p className="text-sm text-muted-foreground">{language === 'hi' ? 'अतिदेय' : 'Overdue'}</p>
              <p className={`text-xl font-bold ${overdueAmount > 0 ? 'text-destructive' : 'text-green-600'}`}>
                ₹{overdueAmount.toLocaleString()}
              </p>
            </CardContent>
          </Card>
          <Card><CardContent className="pt-6 text-center">
            <CheckCircle className="h-5 w-5 mx-auto text-green-600 mb-1" />
            <p className="text-sm text-muted-foreground">{t('dashboard.paid')}</p>
            <p className="text-xl font-bold text-green-600">₹{totalPaid.toLocaleString()}</p>
          </CardContent></Card>
          <Card><CardContent className="pt-6 text-center">
            <TrendingUp className="h-5 w-5 mx-auto text-primary mb-1" />
            <p className="text-sm text-muted-foreground">{language === 'hi' ? 'प्रगति' : 'Progress'}</p>
            <p className="text-xl font-bold">{paidCount}/{totalCount}</p>
            <Progress value={progressPercent} className="h-2 mt-1" />
          </CardContent></Card>
        </div>

        {/* Fee Breakdown by structure */}
        {feeStructureIds.map(fsId => {
          const comps = feeComponents.filter(c => c.fee_structure_id === fsId);
          const fsName = installments.find(i => i.fee_structure_id === fsId)?.fee_structures?.name;
          if (comps.length === 0) return null;
          return (
            <Collapsible key={fsId}>
              <Card>
                <CollapsibleTrigger className="w-full">
                  <CardHeader className="flex flex-row items-center justify-between">
                    <CardTitle className="text-base">{language === 'hi' ? 'शुल्क विवरण' : 'Fee Breakdown'}: {fsName}</CardTitle>
                    <ChevronDown className="h-4 w-4" />
                  </CardHeader>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <CardContent className="pt-0">
                    <div className="space-y-1">
                      {comps.map((c: any) => (
                        <div key={c.id} className="flex justify-between text-sm py-1 border-b border-border last:border-0">
                          <span>{c.name}</span><span className="font-medium">₹{Number(c.amount).toLocaleString()}</span>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </CollapsibleContent>
              </Card>
            </Collapsible>
          );
        })}


        {/* Installments with tab toggle */}
        <Card>
          <CardHeader>
            <CardTitle>{t('fees.installments')}</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Tabs defaultValue="urgent">
              <div className="px-4">
                <TabsList>
                  <TabsTrigger value="urgent">{language === 'hi' ? 'आगामी और अतिदेय' : 'Upcoming & Overdue'}</TabsTrigger>
                  <TabsTrigger value="all">{language === 'hi' ? 'सभी किस्तें' : 'All Installments'}</TabsTrigger>
                </TabsList>
              </div>
              <TabsContent value="urgent" className="overflow-x-auto">
                {renderInstallmentsTable(urgentInstallments, today, language, t)}
              </TabsContent>
              <TabsContent value="all" className="overflow-x-auto">
                {renderInstallmentsTable(installments, today, language, t)}
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>{t('fees.paymentHistory')}</CardTitle></CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('fees.receiptNo')}</TableHead>
                  <TableHead>{t('common.date')}</TableHead>
                  <TableHead>{t('fees.amount')}</TableHead>
                  <TableHead>{t('fees.paymentMode')}</TableHead>
                  <TableHead>{language === 'hi' ? 'रसीद' : 'Receipt'}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payments.map(p => (
                  <TableRow key={p.id}>
                    <TableCell className="font-mono">{p.receipt_number}</TableCell>
                    <TableCell>{p.payment_date}</TableCell>
                    <TableCell>₹{Number(p.amount).toLocaleString()}</TableCell>
                    <TableCell><Badge variant="outline">{p.payment_mode}</Badge></TableCell>
                    <TableCell>
                      <Button variant="ghost" size="sm" onClick={() => openReceiptWindow(buildReceiptData(p))}>
                        <Printer className="h-4 w-4 mr-1" />{language === 'hi' ? 'प्रिंट' : 'Print'}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                {payments.length === 0 && <TableRow><TableCell colSpan={5} className="text-center py-4 text-muted-foreground">{t('common.noData')}</TableCell></TableRow>}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}

function renderInstallmentsTable(items: any[], today: string, language: string, t: (k: string) => string) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>#</TableHead>
          <TableHead>{t('fees.structure')}</TableHead>
          <TableHead>{t('fees.amount')}</TableHead>
          <TableHead>{language === 'hi' ? 'छूट' : 'Discount'}</TableHead>
          <TableHead>{language === 'hi' ? 'भुगतान' : 'Paid'}</TableHead>
          <TableHead>{t('fees.dueDate')}</TableHead>
          <TableHead>{t('common.status')}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {items.map(i => {
          const isOverdue = i.status !== 'paid' && i.due_date < today;
          const paidAmt = Number(i.paid_amount || 0);
          const discount = Number(i.discount_amount || 0);
          return (
            <TableRow key={i.id}>
              <TableCell>{i.installment_number}</TableCell>
              <TableCell>{i.fee_structures?.name || '-'}</TableCell>
              <TableCell>₹{Number(i.amount).toLocaleString()}</TableCell>
              <TableCell>
                {discount > 0 ? (
                  <span className="text-green-600 text-sm" title={i.discount_reason || ''}>-₹{discount.toLocaleString()}</span>
                ) : '-'}
              </TableCell>
              <TableCell>₹{paidAmt.toLocaleString()}</TableCell>
              <TableCell className={isOverdue ? 'text-destructive font-medium' : ''}>{i.due_date}</TableCell>
              <TableCell>
                <div className="flex items-center gap-1">
                  {i.status === 'paid' ? (
                    <Badge variant="default">{t('dashboard.paid')}</Badge>
                  ) : i.status === 'partial' ? (
                    <Badge variant="secondary">{language === 'hi' ? 'आंशिक' : 'Partial'}</Badge>
                  ) : (
                    <Badge variant="destructive">{t('dashboard.pending')}</Badge>
                  )}
                  {isOverdue && <Badge variant="outline" className="text-destructive border-destructive text-xs">{language === 'hi' ? 'अतिदेय' : 'Overdue'}</Badge>}
                </div>
              </TableCell>
            </TableRow>
          );
        })}
        {items.length === 0 && <TableRow><TableCell colSpan={7} className="text-center py-4 text-muted-foreground">{language === 'hi' ? 'कोई किस्त नहीं' : 'No installments'}</TableCell></TableRow>}
      </TableBody>
    </Table>
  );
}
