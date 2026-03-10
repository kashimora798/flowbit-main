import { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { CheckCircle, Printer, ArrowLeft, Loader2, FileText } from 'lucide-react';
import { openReceiptWindow, type ReceiptData, type ReceiptLineItem } from '@/lib/receiptGenerator';
import { useInstituteSettings } from '@/hooks/useInstituteSettings';

export default function PaymentSuccess() {
  const { language } = useLanguage();
  const { user, role } = useAuth();
  const { settings } = useInstituteSettings();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [payments, setPayments] = useState<any[]>([]);
  const [student, setStudent] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const sessionId = searchParams.get('session_id');

  useEffect(() => {
    if (!sessionId || !user) return;

    const fetchPayments = async () => {
      setLoading(true);
      let attempts = 0;
      const maxAttempts = 10;
      const poll = async () => {
        const { data } = await (supabase
          .from('fee_payments')
          .select('*, fee_installments(installment_number, due_date, fee_structures(name))') as any)
          .eq('stripe_session_id', sessionId);

        if (data && data.length > 0) {
          setPayments(data);
          const studentId = data[0].student_id;
          const { data: stud } = await supabase
            .from('students')
            .select('id, name, roll_number')
            .eq('id', studentId)
            .single();
          setStudent(stud);
          setLoading(false);
          return;
        }

        attempts++;
        if (attempts < maxAttempts) {
          setTimeout(poll, 2000);
        } else {
          setLoading(false);
        }
      };
      poll();
    };

    fetchPayments();
  }, [sessionId, user]);

  const instituteData = {
    name: settings?.name || 'Institute',
    logoUrl: settings?.logo_url,
    address: settings?.address,
    city: settings?.city,
    state: settings?.state,
    pincode: settings?.pincode,
    phone: settings?.phone,
    email: settings?.email,
    gstNumber: settings?.gst_number,
    gstPercentage: settings?.gst_percentage ? Number(settings.gst_percentage) : null,
    panNumber: settings?.pan_number,
    website: settings?.website,
  };

  const buildReceiptData = (payment: any): ReceiptData => {
    const inst = (payment as any).fee_installments;
    return {
      receiptNumber: payment.receipt_number || '',
      studentName: student?.name || '',
      rollNumber: student?.roll_number || undefined,
      feeStructureName: inst?.fee_structures?.name || undefined,
      installmentNumber: inst?.installment_number || undefined,
      amount: Number(payment.amount),
      paymentMode: 'online',
      paymentDate: payment.payment_date,
      transactionId: sessionId || undefined,
      notes: undefined,
      institute: instituteData,
    };
  };

  const buildConsolidatedReceipt = (): ReceiptData => {
    const lineItems: ReceiptLineItem[] = payments.map((p) => {
      const inst = (p as any).fee_installments;
      const fsName = inst?.fee_structures?.name || 'Fee';
      return {
        description: `${fsName} - Installment #${inst?.installment_number || '?'}`,
        amount: Number(p.amount),
        installmentNumber: inst?.installment_number,
        dueDate: inst?.due_date,
      };
    });

    const firstReceipt = payments[0]?.receipt_number || '';
    const lastReceipt = payments.length > 1 ? payments[payments.length - 1]?.receipt_number : '';
    const receiptRange = lastReceipt && lastReceipt !== firstReceipt
      ? `${firstReceipt} to ${lastReceipt}`
      : firstReceipt;

    return {
      receiptNumber: receiptRange,
      studentName: student?.name || '',
      rollNumber: student?.roll_number || undefined,
      feeStructureName: payments[0]?.fee_installments?.fee_structures?.name || undefined,
      amount: totalPaid,
      paymentMode: 'online',
      paymentDate: payments[0]?.payment_date,
      transactionId: sessionId || undefined,
      lineItems,
      institute: instituteData,
    };
  };

  const totalPaid = payments.reduce((s, p) => s + Number(p.amount), 0);
  const backUrl = role === 'parent' ? '/parent/fees' : '/student/fees';

  return (
    <DashboardLayout>
      <div className="max-w-2xl mx-auto space-y-6 p-4 md:p-6">
        {loading ? (
          <Card>
            <CardContent className="py-16 text-center">
              <Loader2 className="h-8 w-8 animate-spin mx-auto text-primary mb-4" />
              <p className="text-lg font-medium">
                {language === 'hi' ? 'भुगतान की पुष्टि हो रही है...' : 'Confirming your payment...'}
              </p>
              <p className="text-sm text-muted-foreground mt-1">
                {language === 'hi' ? 'कृपया प्रतीक्षा करें' : 'Please wait a moment'}
              </p>
            </CardContent>
          </Card>
        ) : payments.length > 0 ? (
          <>
            <Card className="border-primary/20 bg-primary/5">
              <CardContent className="py-8 text-center">
                <CheckCircle className="h-16 w-16 text-primary mx-auto mb-4" />
                <h1 className="text-2xl font-bold text-primary">
                  {language === 'hi' ? 'भुगतान सफल!' : 'Payment Successful!'}
                </h1>
                <p className="text-3xl font-bold mt-2">₹{totalPaid.toLocaleString()}</p>
                <p className="text-sm text-muted-foreground mt-1">
                  {payments.length} {language === 'hi' ? 'किस्त(ें) भुगतान हुई' : 'installment(s) paid'}
                </p>
                {sessionId && (
                  <p className="text-xs text-muted-foreground mt-2 font-mono">
                    Transaction: {sessionId}
                  </p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>{language === 'hi' ? 'भुगतान विवरण' : 'Payment Details'}</CardTitle>
                {payments.length > 1 && (
                  <Button variant="outline" size="sm" onClick={() => openReceiptWindow(buildConsolidatedReceipt())}>
                    <FileText className="h-4 w-4 mr-2" />
                    {language === 'hi' ? 'संयुक्त रसीद' : 'Combined Receipt'}
                  </Button>
                )}
              </CardHeader>
              <CardContent className="space-y-3">
                {payments.map((p) => {
                  const inst = (p as any).fee_installments;
                  return (
                    <div key={p.id} className="flex items-center justify-between p-3 rounded-lg border">
                      <div>
                        <p className="font-medium">
                          {inst?.fee_structures?.name || 'Fee'} - #{inst?.installment_number}
                        </p>
                        <div className="flex gap-2 mt-1">
                          <Badge variant="outline" className="text-xs">{p.receipt_number}</Badge>
                          <Badge variant="secondary" className="text-xs">Online</Badge>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold">₹{Number(p.amount).toLocaleString()}</span>
                        <Button variant="ghost" size="icon" onClick={() => openReceiptWindow(buildReceiptData(p))}>
                          <Printer className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>

            <Button variant="outline" className="w-full" onClick={() => navigate(backUrl)}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              {language === 'hi' ? 'फीस पेज पर वापस जाएं' : 'Back to Fees'}
            </Button>
          </>
        ) : (
          <Card>
            <CardContent className="py-12 text-center">
              <p className="text-lg font-medium text-muted-foreground">
                {language === 'hi' ? 'भुगतान जानकारी नहीं मिली' : 'Payment information not found'}
              </p>
              <p className="text-sm text-muted-foreground mt-1">
                {language === 'hi' ? 'यदि आपने भुगतान किया है, तो कुछ समय बाद पुनः प्रयास करें' : 'If you made a payment, please try again in a moment'}
              </p>
              <Button variant="outline" className="mt-4" onClick={() => navigate(backUrl)}>
                <ArrowLeft className="h-4 w-4 mr-2" />
                {language === 'hi' ? 'वापस जाएं' : 'Go Back'}
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
}
