import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useLanguage } from '@/contexts/LanguageContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { BarChart3, Download, IndianRupee, AlertTriangle, CheckCircle, Clock, Printer, TrendingUp } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { exportToCSV } from '@/lib/exportUtils';
import { openReceiptWindow, type ReceiptData } from '@/lib/receiptGenerator';
import { useInstituteSettings } from '@/hooks/useInstituteSettings';

export default function AdminFeeReports() {
  const { t, language } = useLanguage();
  const { settings } = useInstituteSettings();

  const [batches, setBatches] = useState<any[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState('all');
  const [dateFrom, setDateFrom] = useState(() => {
    const d = new Date(); d.setDate(1);
    return d.toISOString().split('T')[0];
  });
  const [dateTo, setDateTo] = useState(new Date().toISOString().split('T')[0]);
  const [paymentModeFilter, setPaymentModeFilter] = useState('all');

  const [payments, setPayments] = useState<any[]>([]);
  const [pendingInstallments, setPendingInstallments] = useState<any[]>([]);
  const [allInstallments, setAllInstallments] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const today = new Date().toISOString().split('T')[0];

  useEffect(() => { fetchBatches(); fetchAllData(); }, []);

  const fetchBatches = async () => {
    const { data } = await supabase.from('batches').select('id, name, batch_code').eq('is_active', true).order('name');
    setBatches(data || []);
  };

  const fetchAllData = async () => {
    setLoading(true);
    await Promise.all([fetchPayments(), fetchPending(), fetchInstallments()]);
    setLoading(false);
  };

  const fetchPayments = async () => {
    let query = supabase.from('fee_payments')
      .select('*, students(name, roll_number, phone), fee_installments(due_date, fee_structure_id, fee_structures(name, batch_id))')
      .gte('payment_date', dateFrom).lte('payment_date', dateTo)
      .order('payment_date', { ascending: false });
    
    if (paymentModeFilter !== 'all') query = query.eq('payment_mode', paymentModeFilter);
    const { data } = await query;
    
    let filtered = data || [];
    if (selectedBatchId !== 'all') {
      filtered = filtered.filter((p: any) => p.fee_installments?.fee_structures?.batch_id === selectedBatchId);
    }
    setPayments(filtered);
  };

  const fetchPending = async () => {
    let query = supabase.from('fee_installments')
      .select('*, students(name, roll_number, phone), fee_structures(name, batch_id)')
      .in('status', ['pending', 'partial']).order('due_date');
    const { data } = await query;
    let filtered = data || [];
    if (selectedBatchId !== 'all') {
      filtered = filtered.filter((i: any) => i.fee_structures?.batch_id === selectedBatchId);
    }
    setPendingInstallments(filtered);
  };

  const fetchInstallments = async () => {
    const { data } = await supabase.from('fee_installments')
      .select('amount, paid_amount, status, due_date, fee_structures(batch_id)');
    let filtered = data || [];
    if (selectedBatchId !== 'all') {
      filtered = filtered.filter((i: any) => i.fee_structures?.batch_id === selectedBatchId);
    }
    setAllInstallments(filtered);
  };

  useEffect(() => { fetchAllData(); }, [selectedBatchId, dateFrom, dateTo, paymentModeFilter]);

  const totalCollection = payments.reduce((s, p) => s + Number(p.amount), 0);
  const totalPending = pendingInstallments.reduce((s, i) => s + Number(i.amount) - Number(i.paid_amount || 0), 0);
  const overdueInstallments = pendingInstallments.filter(i => i.due_date < today);
  const totalOverdue = overdueInstallments.reduce((s, i) => s + Number(i.amount) - Number(i.paid_amount || 0), 0);
  const totalFees = allInstallments.reduce((s, i) => s + Number(i.amount), 0);
  const totalPaidAll = allInstallments.reduce((s, i) => s + Number(i.paid_amount || 0), 0);
  const collectionRate = totalFees > 0 ? Math.round((totalPaidAll / totalFees) * 100) : 0;

  // Payment mode breakdown
  const modeBreakdown: Record<string, number> = {};
  payments.forEach(p => { modeBreakdown[p.payment_mode || 'cash'] = (modeBreakdown[p.payment_mode || 'cash'] || 0) + Number(p.amount); });
  const COLORS = ['hsl(var(--primary))', 'hsl(var(--chart-2))', 'hsl(var(--chart-3))', 'hsl(var(--chart-4))', 'hsl(var(--chart-5))'];
  const pieData = Object.entries(modeBreakdown).map(([name, value]) => ({ name: name.replace(/_/g, ' ').toUpperCase(), value }));

  // Daily trend
  const dailyMap: Record<string, number> = {};
  payments.forEach(p => { dailyMap[p.payment_date] = (dailyMap[p.payment_date] || 0) + Number(p.amount); });
  const trendData = Object.entries(dailyMap).sort().map(([day, amount]) => ({
    day: new Date(day).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
    amount,
  }));

  const getMonthFromDueDate = (dueDate: string): string => {
    if (!dueDate) return '';
    return new Date(dueDate).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  };

  const exportCollectionReport = () => {
    if (payments.length === 0) return;
    exportToCSV(payments.map(p => ({
      Receipt: p.receipt_number, Student: p.students?.name, 'Roll No': p.students?.roll_number || '',
      Date: p.payment_date, Amount: Number(p.amount), Mode: p.payment_mode, Notes: p.notes || '',
    })), `collection-report-${dateFrom}-to-${dateTo}`);
  };

  const exportPendingReport = () => {
    if (pendingInstallments.length === 0) return;
    exportToCSV(pendingInstallments.map(i => ({
      Student: i.students?.name, 'Roll No': i.students?.roll_number || '', Phone: i.students?.phone || '',
      'Fee Structure': i.fee_structures?.name || '', Installment: i.installment_number,
      Amount: Number(i.amount), Paid: Number(i.paid_amount || 0),
      Balance: Number(i.amount) - Number(i.paid_amount || 0),
      'Due Date': i.due_date, Status: i.due_date < today ? 'Overdue' : i.status,
    })), `pending-fees-${today}`);
  };

  const handlePrintReceipt = (payment: any) => {
    const inst = payment.fee_installments;
    const receiptData: ReceiptData = {
      receiptNumber: payment.receipt_number || '',
      studentName: payment.students?.name || '',
      rollNumber: payment.students?.roll_number || undefined,
      feeStructureName: inst?.fee_structures?.name || undefined,
      amount: Number(payment.amount),
      paymentMode: payment.payment_mode || 'cash',
      paymentDate: payment.payment_date,
      notes: payment.notes || undefined,
      feeMonth: inst?.due_date ? getMonthFromDueDate(inst.due_date) : undefined,
      institute: {
        name: settings?.name || 'Institute', logoUrl: settings?.logo_url,
        address: settings?.address, city: settings?.city, state: settings?.state,
        pincode: settings?.pincode, phone: settings?.phone, email: settings?.email,
        gstNumber: settings?.gst_number, gstPercentage: settings?.gst_percentage ? Number(settings.gst_percentage) : null,
        panNumber: settings?.pan_number, website: settings?.website,
      },
    };
    openReceiptWindow(receiptData);
  };

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold">{t('fees.reports')}</h1>
        </div>

        {/* Filters row */}
        <div className="flex flex-wrap gap-3 items-end">
          <div>
            <Label>{language === 'hi' ? 'बैच' : 'Batch'}</Label>
            <Select value={selectedBatchId} onValueChange={setSelectedBatchId}>
              <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{language === 'hi' ? 'सभी बैच' : 'All Batches'}</SelectItem>
                {batches.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div><Label>{language === 'hi' ? 'से' : 'From'}</Label><Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="w-40" /></div>
          <div><Label>{language === 'hi' ? 'तक' : 'To'}</Label><Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="w-40" /></div>
          <div>
            <Label>{language === 'hi' ? 'माध्यम' : 'Mode'}</Label>
            <Select value={paymentModeFilter} onValueChange={setPaymentModeFilter}>
              <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{language === 'hi' ? 'सभी' : 'All'}</SelectItem>
                <SelectItem value="cash">Cash</SelectItem>
                <SelectItem value="upi">UPI</SelectItem>
                <SelectItem value="cheque">Cheque</SelectItem>
                <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                <SelectItem value="online">Online</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          <Card><CardContent className="pt-4 text-center">
            <IndianRupee className="h-5 w-5 mx-auto text-primary mb-1" />
            <p className="text-xs text-muted-foreground">{language === 'hi' ? 'कुल शुल्क' : 'Total Fees'}</p>
            <p className="text-lg font-bold">₹{totalFees.toLocaleString()}</p>
          </CardContent></Card>
          <Card><CardContent className="pt-4 text-center">
            <CheckCircle className="h-5 w-5 mx-auto text-green-600 mb-1" />
            <p className="text-xs text-muted-foreground">{language === 'hi' ? 'संग्रहित' : 'Collected'}</p>
            <p className="text-lg font-bold text-green-600">₹{totalCollection.toLocaleString()}</p>
          </CardContent></Card>
          <Card><CardContent className="pt-4 text-center">
            <Clock className="h-5 w-5 mx-auto text-amber-600 mb-1" />
            <p className="text-xs text-muted-foreground">{language === 'hi' ? 'बकाया' : 'Pending'}</p>
            <p className="text-lg font-bold text-amber-600">₹{totalPending.toLocaleString()}</p>
          </CardContent></Card>
          <Card><CardContent className="pt-4 text-center">
            <AlertTriangle className="h-5 w-5 mx-auto text-destructive mb-1" />
            <p className="text-xs text-muted-foreground">{language === 'hi' ? 'अतिदेय' : 'Overdue'}</p>
            <p className="text-lg font-bold text-destructive">₹{totalOverdue.toLocaleString()}</p>
          </CardContent></Card>
          <Card><CardContent className="pt-4 text-center">
            <TrendingUp className="h-5 w-5 mx-auto text-blue-600 mb-1" />
            <p className="text-xs text-muted-foreground">{language === 'hi' ? 'संग्रह दर' : 'Collection Rate'}</p>
            <p className="text-lg font-bold text-blue-600">{collectionRate}%</p>
          </CardContent></Card>
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card>
            <CardHeader><CardTitle className="text-sm">{language === 'hi' ? 'दैनिक संग्रह' : 'Daily Collection Trend'}</CardTitle></CardHeader>
            <CardContent>
              {trendData.length > 0 ? (
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={trendData}>
                    <XAxis dataKey="day" fontSize={10} />
                    <YAxis fontSize={10} tickFormatter={v => `₹${(v / 1000).toFixed(0)}k`} />
                    <Tooltip formatter={(value: number) => [`₹${value.toLocaleString()}`, 'Amount']} />
                    <Bar dataKey="amount" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : <p className="text-center text-muted-foreground py-8 text-sm">{t('common.noData')}</p>}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-sm">{language === 'hi' ? 'भुगतान माध्यम' : 'Payment Mode Breakdown'}</CardTitle></CardHeader>
            <CardContent>
              {pieData.length > 0 ? (
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie data={pieData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} dataKey="value" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                      {pieData.map((_, idx) => <Cell key={idx} fill={COLORS[idx % COLORS.length]} />)}
                    </Pie>
                    <Tooltip formatter={(value: number) => `₹${value.toLocaleString()}`} />
                  </PieChart>
                </ResponsiveContainer>
              ) : <p className="text-center text-muted-foreground py-8 text-sm">{t('common.noData')}</p>}
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="collection">
          <TabsList>
            <TabsTrigger value="collection">{language === 'hi' ? 'संग्रह रिपोर्ट' : 'Collection Report'}</TabsTrigger>
            <TabsTrigger value="pending">{language === 'hi' ? 'बकाया रिपोर्ट' : 'Pending Report'}</TabsTrigger>
            <TabsTrigger value="overdue">{language === 'hi' ? 'अतिदेय रिपोर्ट' : 'Overdue Report'}</TabsTrigger>
          </TabsList>

          <TabsContent value="collection" className="space-y-3">
            <div className="flex justify-end">
              <Button variant="outline" size="sm" onClick={exportCollectionReport} disabled={payments.length === 0}>
                <Download className="h-4 w-4 mr-1" />{language === 'hi' ? 'CSV निर्यात' : 'Export CSV'}
              </Button>
            </div>
            <Card>
              <CardContent className="p-0 overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('fees.receiptNo')}</TableHead>
                      <TableHead>{t('common.name')}</TableHead>
                      <TableHead>{language === 'hi' ? 'माह' : 'Month'}</TableHead>
                      <TableHead>{t('common.date')}</TableHead>
                      <TableHead>{t('fees.amount')}</TableHead>
                      <TableHead>{t('fees.paymentMode')}</TableHead>
                      <TableHead>{language === 'hi' ? 'रसीद' : 'Receipt'}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {payments.map(p => (
                      <TableRow key={p.id}>
                        <TableCell className="font-mono text-xs">{p.receipt_number}</TableCell>
                        <TableCell>{p.students?.name}</TableCell>
                        <TableCell className="text-xs">{p.fee_installments?.due_date ? getMonthFromDueDate(p.fee_installments.due_date) : '-'}</TableCell>
                        <TableCell>{p.payment_date}</TableCell>
                        <TableCell className="font-medium">₹{Number(p.amount).toLocaleString()}</TableCell>
                        <TableCell><Badge variant="outline">{(p.payment_mode || 'cash').replace(/_/g, ' ')}</Badge></TableCell>
                        <TableCell>
                          <Button variant="ghost" size="icon" onClick={() => handlePrintReceipt(p)}>
                            <Printer className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                    {payments.length === 0 && <TableRow><TableCell colSpan={7} className="text-center py-6 text-muted-foreground">{t('common.noData')}</TableCell></TableRow>}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
            <p className="text-sm text-muted-foreground text-right">{language === 'hi' ? 'कुल' : 'Total'}: ₹{totalCollection.toLocaleString()} ({payments.length} {language === 'hi' ? 'भुगतान' : 'payments'})</p>
          </TabsContent>

          <TabsContent value="pending" className="space-y-3">
            <div className="flex justify-end">
              <Button variant="outline" size="sm" onClick={exportPendingReport} disabled={pendingInstallments.length === 0}>
                <Download className="h-4 w-4 mr-1" />{language === 'hi' ? 'CSV निर्यात' : 'Export CSV'}
              </Button>
            </div>
            <Card>
              <CardContent className="p-0 overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('common.name')}</TableHead>
                      <TableHead>{t('common.phone')}</TableHead>
                      <TableHead>{t('fees.structure')}</TableHead>
                      <TableHead>{language === 'hi' ? 'माह' : 'Month'}</TableHead>
                      <TableHead>{t('fees.amount')}</TableHead>
                      <TableHead>{language === 'hi' ? 'भुगतान' : 'Paid'}</TableHead>
                      <TableHead>{language === 'hi' ? 'शेष' : 'Balance'}</TableHead>
                      <TableHead>{t('fees.dueDate')}</TableHead>
                      <TableHead>{t('common.status')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pendingInstallments.map(i => {
                      const balance = Number(i.amount) - Number(i.paid_amount || 0);
                      const isOverdue = i.due_date < today;
                      return (
                        <TableRow key={i.id}>
                          <TableCell className="font-medium">{i.students?.name}</TableCell>
                          <TableCell className="text-xs">{i.students?.phone || '-'}</TableCell>
                          <TableCell className="text-xs">{i.fee_structures?.name || '-'}</TableCell>
                          <TableCell className="text-xs">{getMonthFromDueDate(i.due_date)}</TableCell>
                          <TableCell>₹{Number(i.amount).toLocaleString()}</TableCell>
                          <TableCell>₹{Number(i.paid_amount || 0).toLocaleString()}</TableCell>
                          <TableCell className="text-destructive font-medium">₹{balance.toLocaleString()}</TableCell>
                          <TableCell className={isOverdue ? 'text-destructive font-medium' : ''}>{i.due_date}</TableCell>
                          <TableCell>
                            <div className="flex gap-1">
                              {i.status === 'partial' && <Badge variant="secondary">{language === 'hi' ? 'आंशिक' : 'Partial'}</Badge>}
                              {isOverdue && <Badge variant="destructive">{language === 'hi' ? 'अतिदेय' : 'Overdue'}</Badge>}
                              {!isOverdue && i.status !== 'partial' && <Badge variant="outline">{t('dashboard.pending')}</Badge>}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                    {pendingInstallments.length === 0 && <TableRow><TableCell colSpan={9} className="text-center py-6 text-muted-foreground">{t('common.noData')}</TableCell></TableRow>}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="overdue" className="space-y-3">
            <Card>
              <CardContent className="p-0 overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('common.name')}</TableHead>
                      <TableHead>{t('common.phone')}</TableHead>
                      <TableHead>{language === 'hi' ? 'माह' : 'Month'}</TableHead>
                      <TableHead>{t('fees.amount')}</TableHead>
                      <TableHead>{language === 'hi' ? 'शेष' : 'Balance'}</TableHead>
                      <TableHead>{t('fees.dueDate')}</TableHead>
                      <TableHead>{language === 'hi' ? 'दिन अतिदेय' : 'Days Overdue'}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {overdueInstallments.map(i => {
                      const balance = Number(i.amount) - Number(i.paid_amount || 0);
                      const daysOverdue = Math.floor((new Date().getTime() - new Date(i.due_date).getTime()) / (1000 * 60 * 60 * 24));
                      return (
                        <TableRow key={i.id}>
                          <TableCell className="font-medium">{i.students?.name}</TableCell>
                          <TableCell className="text-xs">{i.students?.phone || '-'}</TableCell>
                          <TableCell className="text-xs">{getMonthFromDueDate(i.due_date)}</TableCell>
                          <TableCell>₹{Number(i.amount).toLocaleString()}</TableCell>
                          <TableCell className="text-destructive font-medium">₹{balance.toLocaleString()}</TableCell>
                          <TableCell>{i.due_date}</TableCell>
                          <TableCell>
                            <Badge variant={daysOverdue > 30 ? 'destructive' : 'secondary'}>
                              {daysOverdue} {language === 'hi' ? 'दिन' : 'days'}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                    {overdueInstallments.length === 0 && <TableRow><TableCell colSpan={7} className="text-center py-6 text-green-600">✓ {language === 'hi' ? 'कोई अतिदेय नहीं' : 'No overdue installments'}</TableCell></TableRow>}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
