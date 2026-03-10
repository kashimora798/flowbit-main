import { useEffect, useState } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { Checkbox } from '@/components/ui/checkbox';
import { IndianRupee, Clock, CheckCircle, Printer, AlertTriangle, CalendarClock, TrendingUp, CreditCard, Loader2 } from 'lucide-react';
import { openReceiptWindow, type ReceiptData } from '@/lib/receiptGenerator';
import { useInstituteSettings } from '@/hooks/useInstituteSettings';
import { toast } from 'sonner';

export default function ParentFees() {
  const { language } = useLanguage();
  const { user } = useAuth();
  const { settings } = useInstituteSettings();
  const [children, setChildren] = useState<any[]>([]);
  const [dataMap, setDataMap] = useState<Record<string, { installments: any[]; payments: any[] }>>({});

  const today = new Date().toISOString().split('T')[0];

  useEffect(() => {
    if (!user) return;
    const load = async () => {
      const { data: kids } = await supabase.from('students').select('id, name, roll_number').eq('parent_user_id', user.id);
      setChildren(kids || []);
      if (kids && kids.length > 0) {
        const ids = kids.map(k => k.id);
        const [instRes, payRes] = await Promise.all([
          supabase.from('fee_installments').select('*, fee_structures(name)').in('student_id', ids).order('due_date'),
          supabase.from('fee_payments').select('*').in('student_id', ids).order('payment_date', { ascending: false }),
        ]);
        const map: Record<string, { installments: any[]; payments: any[] }> = {};
        ids.forEach(id => {
          map[id] = {
            installments: (instRes.data || []).filter(i => i.student_id === id),
            payments: (payRes.data || []).filter(p => p.student_id === id),
          };
        });
        setDataMap(map);
      }
    };
    load();
  }, [user]);

  const buildReceiptData = (payment: any, child: any, installments: any[]): ReceiptData => {
    const inst = installments.find(i => i.id === payment.fee_installment_id);
    return {
      receiptNumber: payment.receipt_number || '',
      studentName: child?.name || '',
      rollNumber: child?.roll_number || undefined,
      feeStructureName: inst?.fee_structures?.name || undefined,
      installmentNumber: inst?.installment_number || undefined,
      amount: Number(payment.amount),
      paymentMode: payment.payment_mode || 'cash',
      paymentDate: payment.payment_date,
      notes: payment.notes || undefined,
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

  // Aggregate stats
  const allInstallments = Object.values(dataMap).flatMap(d => d.installments);
  const allPayments = Object.values(dataMap).flatMap(d => d.payments);
  const overdueInsts = allInstallments.filter(i => i.status !== 'paid' && i.due_date < today);
  const overdueAmount = overdueInsts.reduce((s, i) => s + Number(i.amount) - Number(i.paid_amount || 0), 0);
  const totalPaid = allPayments.reduce((s, p) => s + Number(p.amount), 0);
  const paidCount = allInstallments.filter(i => i.status === 'paid').length;
  const totalCount = allInstallments.length;
  const progressPercent = totalCount > 0 ? Math.round((paidCount / totalCount) * 100) : 0;
  const upcomingAll = allInstallments.filter(i => i.status !== 'paid' && i.due_date >= today).sort((a, b) => a.due_date.localeCompare(b.due_date));
  const nextDue = upcomingAll[0];
  const nextDueAmount = nextDue ? Number(nextDue.amount) - Number(nextDue.paid_amount || 0) : 0;

  const renderChildFees = (child: any) => {
    const data = dataMap[child.id] || { installments: [], payments: [] };
    const childOverdue = data.installments.filter(i => i.status !== 'paid' && i.due_date < today);
    const childUpcoming = data.installments.filter(i => i.status !== 'paid' && i.due_date >= today);
    const childNextDue = childUpcoming[0];
    const urgentInstallments = data.installments.filter(i => i.status !== 'paid' && (i.due_date < today || i === childNextDue || (childUpcoming[1] && i === childUpcoming[1])));
    const unpaidInstallments = data.installments.filter(i => i.status !== 'paid');

    return (
      <ChildFeeSection
        key={child.id}
        child={child}
        childOverdue={childOverdue}
        urgentInstallments={urgentInstallments}
        allInstallments={data.installments}
        payments={data.payments}
        unpaidInstallments={unpaidInstallments}
        today={today}
        language={language}
        settings={settings}
        buildReceiptData={buildReceiptData}
      />
    );
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 p-4 md:p-6">
        <h1 className="text-2xl font-bold">{language === 'hi' ? 'फीस स्थिति' : 'Fee Status'}</h1>

        {overdueInsts.length > 0 && (
          <div className="flex items-center gap-2 p-3 rounded-md bg-destructive/10 border border-destructive/20">
            <AlertTriangle className="h-4 w-4 text-destructive" />
            <span className="text-sm text-destructive font-medium">
              {overdueInsts.length} {language === 'hi' ? 'किस्त(ें) अतिदेय' : 'installment(s) overdue'}
            </span>
          </div>
        )}

        {/* Smart KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{language === 'hi' ? 'अगला भुगतान' : 'Next Due'}</CardTitle>
              <CalendarClock className="h-5 w-5 text-primary" />
            </CardHeader>
            <CardContent>
              {nextDue ? (
                <>
                  <p className="text-2xl font-bold">₹{nextDueAmount.toLocaleString()}</p>
                  <p className="text-xs text-muted-foreground">{nextDue.due_date}</p>
                </>
              ) : (
                <p className="text-2xl font-bold text-green-600">—</p>
              )}
            </CardContent>
          </Card>
          <Card className={overdueAmount > 0 ? 'border-destructive/30' : ''}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{language === 'hi' ? 'अतिदेय' : 'Overdue'}</CardTitle>
              <AlertTriangle className={`h-5 w-5 ${overdueAmount > 0 ? 'text-destructive' : 'text-muted-foreground'}`} />
            </CardHeader>
            <CardContent>
              <p className={`text-2xl font-bold ${overdueAmount > 0 ? 'text-destructive' : 'text-green-600'}`}>₹{overdueAmount.toLocaleString()}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{language === 'hi' ? 'कुल भुगतान' : 'Total Paid'}</CardTitle>
              <CheckCircle className="h-5 w-5 text-green-600" />
            </CardHeader>
            <CardContent><p className="text-2xl font-bold text-green-600">₹{totalPaid.toLocaleString()}</p></CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{language === 'hi' ? 'प्रगति' : 'Progress'}</CardTitle>
              <TrendingUp className="h-5 w-5 text-primary" />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{paidCount}/{totalCount}</p>
              <Progress value={progressPercent} className="h-2 mt-1" />
            </CardContent>
          </Card>
        </div>

        {children.length > 1 ? (
          <Tabs defaultValue={children[0]?.id}>
            <TabsList>
              {children.map(c => <TabsTrigger key={c.id} value={c.id}>{c.name}</TabsTrigger>)}
            </TabsList>
            {children.map(c => (
              <TabsContent key={c.id} value={c.id}>{renderChildFees(c)}</TabsContent>
            ))}
          </Tabs>
        ) : children.length === 1 ? (
          renderChildFees(children[0])
        ) : (
          <Card><CardContent className="py-8 text-center text-muted-foreground">{language === 'hi' ? 'कोई डेटा नहीं' : 'No data available'}</CardContent></Card>
        )}
      </div>
    </DashboardLayout>
  );
}

function ChildFeeSection({ child, childOverdue, urgentInstallments, allInstallments, payments, unpaidInstallments, today, language, settings, buildReceiptData }: any) {
  const [selectedInstallments, setSelectedInstallments] = useState<string[]>([]);
  const [payingOnline, setPayingOnline] = useState(false);

  const toggleInstallmentSelection = (instId: string) => {
    setSelectedInstallments(prev => {
      if (prev.includes(instId)) {
        const idx = unpaidInstallments.findIndex((i: any) => i.id === instId);
        return prev.filter((id: string) => {
          const pos = unpaidInstallments.findIndex((i: any) => i.id === id);
          return pos < idx;
        });
      } else {
        const idx = unpaidInstallments.findIndex((i: any) => i.id === instId);
        return unpaidInstallments.slice(0, idx + 1).map((i: any) => i.id);
      }
    });
  };

  const selectedTotal = selectedInstallments.reduce((sum: number, id: string) => {
    const inst = allInstallments.find((i: any) => i.id === id);
    if (!inst) return sum;
    return sum + Number(inst.amount) - Number(inst.paid_amount || 0);
  }, 0);

  const handlePayOnline = async () => {
    if (selectedInstallments.length === 0) return;
    setPayingOnline(true);
    try {
      const { data, error } = await supabase.functions.invoke('create-checkout-session', {
        body: {
          installment_ids: selectedInstallments,
          student_id: child.id,
          success_url: `${window.location.origin}/payment-success?session_id={CHECKOUT_SESSION_ID}`,
          cancel_url: `${window.location.origin}/parent/fees`,
        },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      if (data?.url) {
        window.location.href = data.url;
      }
    } catch (err: any) {
      toast.error(err.message || 'Payment failed');
      setPayingOnline(false);
    }
  };

  return (
    <div className="space-y-4">
      {childOverdue.length > 0 && (
        <div className="flex items-center gap-2 p-3 rounded-md bg-destructive/10 border border-destructive/20">
          <AlertTriangle className="h-4 w-4 text-destructive" />
          <span className="text-sm text-destructive font-medium">
            {language === 'hi' ? 'अतिदेय किस्तें हैं!' : 'Overdue installments!'}
          </span>
        </div>
      )}

      {/* Pay Online */}
      {unpaidInstallments.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <CreditCard className="h-5 w-5" />
              {language === 'hi' ? 'ऑनलाइन भुगतान करें' : 'Pay Online'}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              {language === 'hi' ? 'भुगतान के लिए किस्तें चुनें (क्रम में):' : 'Select installments to pay (in order):'}
            </p>
            <div className="space-y-2">
              {unpaidInstallments.map((inst: any, idx: number) => {
                const remaining = Number(inst.amount) - Number(inst.paid_amount || 0);
                const isSelectable = idx === 0 || selectedInstallments.includes(unpaidInstallments[idx - 1]?.id);
                const isSelected = selectedInstallments.includes(inst.id);
                return (
                  <div key={inst.id} className={`flex items-center gap-3 p-3 rounded-lg border ${isSelected ? 'border-primary bg-primary/5' : ''} ${!isSelectable ? 'opacity-50' : ''}`}>
                    <Checkbox
                      checked={isSelected}
                      disabled={!isSelectable && !isSelected}
                      onCheckedChange={() => toggleInstallmentSelection(inst.id)}
                    />
                    <div className="flex-1">
                      <span className="text-sm font-medium">
                        {inst.fee_structures?.name} - #{inst.installment_number}
                      </span>
                      <span className="text-xs text-muted-foreground ml-2">{language === 'hi' ? 'देय:' : 'Due:'} {inst.due_date}</span>
                    </div>
                    <span className="font-bold">₹{remaining.toLocaleString()}</span>
                  </div>
                );
              })}
            </div>
            {selectedInstallments.length > 0 && (
              <div className="flex items-center justify-between pt-3 border-t">
                <div>
                  <p className="text-sm text-muted-foreground">{language === 'hi' ? 'कुल राशि' : 'Total Amount'}</p>
                  <p className="text-2xl font-bold">₹{selectedTotal.toLocaleString()}</p>
                </div>
                <Button onClick={handlePayOnline} disabled={payingOnline} size="lg">
                  {payingOnline ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <CreditCard className="h-4 w-4 mr-2" />}
                  {language === 'hi' ? 'अभी भुगतान करें' : 'Pay Now'}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle className="text-lg">{language === 'hi' ? 'किस्त विवरण' : 'Installment Details'}</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Tabs defaultValue="urgent">
            <div className="px-4">
              <TabsList>
                <TabsTrigger value="urgent">{language === 'hi' ? 'आगामी और अतिदेय' : 'Upcoming & Overdue'}</TabsTrigger>
                <TabsTrigger value="all">{language === 'hi' ? 'सभी किस्तें' : 'All Installments'}</TabsTrigger>
              </TabsList>
            </div>
            <TabsContent value="urgent" className="overflow-x-auto">
              {renderInstTable(urgentInstallments, today, language)}
            </TabsContent>
            <TabsContent value="all" className="overflow-x-auto">
              {renderInstTable(allInstallments, today, language)}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {payments.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-lg">{language === 'hi' ? 'भुगतान इतिहास' : 'Payment History'}</CardTitle></CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{language === 'hi' ? 'तिथि' : 'Date'}</TableHead>
                  <TableHead>{language === 'hi' ? 'राशि' : 'Amount'}</TableHead>
                  <TableHead>{language === 'hi' ? 'रसीद' : 'Receipt'}</TableHead>
                  <TableHead>{language === 'hi' ? 'माध्यम' : 'Mode'}</TableHead>
                  <TableHead>{language === 'hi' ? 'प्रिंट' : 'Print'}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payments.map((p: any) => (
                  <TableRow key={p.id}>
                    <TableCell>{p.payment_date}</TableCell>
                    <TableCell className="font-medium">₹{Number(p.amount).toLocaleString()}</TableCell>
                    <TableCell className="font-mono text-sm">{p.receipt_number || '-'}</TableCell>
                    <TableCell><Badge variant="outline">{p.payment_mode || 'Cash'}</Badge></TableCell>
                    <TableCell>
                      <Button variant="ghost" size="sm" onClick={() => openReceiptWindow(buildReceiptData(p, child, allInstallments))}>
                        <Printer className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function renderInstTable(items: any[], today: string, language: string) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>#</TableHead>
          <TableHead>{language === 'hi' ? 'राशि' : 'Amount'}</TableHead>
          <TableHead>{language === 'hi' ? 'छूट' : 'Discount'}</TableHead>
          <TableHead>{language === 'hi' ? 'भुगतान' : 'Paid'}</TableHead>
          <TableHead>{language === 'hi' ? 'देय तिथि' : 'Due Date'}</TableHead>
          <TableHead>{language === 'hi' ? 'स्थिति' : 'Status'}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {items.length === 0 ? (
          <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">{language === 'hi' ? 'कोई किस्त नहीं' : 'No installments'}</TableCell></TableRow>
        ) : items.map(inst => {
          const isOverdue = inst.status !== 'paid' && inst.due_date < today;
          const discount = Number(inst.discount_amount || 0);
          return (
            <TableRow key={inst.id}>
              <TableCell>{inst.installment_number}</TableCell>
              <TableCell className="font-medium">₹{Number(inst.amount).toLocaleString()}</TableCell>
              <TableCell>
                {discount > 0 ? (
                  <span className="text-green-600 text-sm" title={inst.discount_reason || ''}>-₹{discount.toLocaleString()}</span>
                ) : '-'}
              </TableCell>
              <TableCell>₹{Number(inst.paid_amount || 0).toLocaleString()}</TableCell>
              <TableCell className={isOverdue ? 'text-destructive font-medium' : ''}>{inst.due_date}</TableCell>
              <TableCell>
                <div className="flex items-center gap-1">
                  {inst.status === 'paid' ? (
                    <Badge variant="default">{language === 'hi' ? 'भुगतान' : 'Paid'}</Badge>
                  ) : inst.status === 'partial' ? (
                    <Badge variant="secondary">{language === 'hi' ? 'आंशिक' : 'Partial'}</Badge>
                  ) : (
                    <Badge variant="destructive">{language === 'hi' ? 'बकाया' : 'Pending'}</Badge>
                  )}
                  {isOverdue && <Badge variant="outline" className="text-destructive border-destructive text-xs">{language === 'hi' ? 'अतिदेय' : 'Overdue'}</Badge>}
                </div>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
