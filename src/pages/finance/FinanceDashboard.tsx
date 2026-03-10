import { useEffect, useState } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useLanguage } from '@/contexts/LanguageContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { IndianRupee, TrendingUp, Clock, CheckCircle, Printer, Download, AlertTriangle, Users, FileText, BarChart3, ClipboardList } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { openReceiptWindow, type ReceiptData } from '@/lib/receiptGenerator';
import { useInstituteSettings } from '@/hooks/useInstituteSettings';
import { exportToCSV } from '@/lib/exportUtils';

export default function FinanceDashboard() {
  const { language } = useLanguage();
  const navigate = useNavigate();
  const { settings } = useInstituteSettings();
  const [stats, setStats] = useState({ totalCollected: 0, totalPending: 0, todayCollection: 0, paidInstallments: 0, totalStudents: 0, overdueAmount: 0 });
  const [recentPayments, setRecentPayments] = useState<any[]>([]);
  const [trendData, setTrendData] = useState<{ day: string; amount: number }[]>([]);
  const [modeData, setModeData] = useState<{ name: string; value: number }[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState('all');
  const [batchSummary, setBatchSummary] = useState<any[]>([]);

  const COLORS = ['hsl(var(--primary))', 'hsl(var(--chart-2))', 'hsl(var(--chart-3))', 'hsl(var(--chart-4))', 'hsl(var(--chart-5))'];

  useEffect(() => { fetchBatches(); }, []);
  useEffect(() => { fetchStats(); }, [selectedBatchId]);

  const fetchBatches = async () => {
    const { data } = await supabase.from('batches').select('id, name, batch_code').eq('is_active', true).order('name');
    setBatches(data || []);
  };

  const fetchStats = async () => {
    const [paymentsRes, installmentsRes, studentsRes] = await Promise.all([
      supabase.from('fee_payments').select('amount, payment_date, receipt_number, payment_mode, notes, student_id, fee_installment_id, id, fee_installments(fee_structures(batch_id))').order('payment_date', { ascending: false }),
      supabase.from('fee_installments').select('amount, status, paid_amount, due_date, student_id, fee_structures(batch_id)'),
      supabase.from('students').select('id', { count: 'exact', head: true }),
    ]);

    let payments = paymentsRes.data || [];
    let installments = installmentsRes.data || [];
    
    if (selectedBatchId !== 'all') {
      payments = payments.filter((p: any) => p.fee_installments?.fee_structures?.batch_id === selectedBatchId);
      installments = installments.filter((i: any) => i.fee_structures?.batch_id === selectedBatchId);
    }

    const today = new Date().toISOString().split('T')[0];

    setStats({
      totalCollected: payments.reduce((s, p) => s + Number(p.amount), 0),
      todayCollection: payments.filter(p => p.payment_date === today).reduce((s, p) => s + Number(p.amount), 0),
      totalPending: installments.filter(i => i.status !== 'paid').reduce((s, i) => s + Number(i.amount) - Number(i.paid_amount || 0), 0),
      paidInstallments: installments.filter(i => i.status === 'paid').length,
      totalStudents: studentsRes.count || 0,
      overdueAmount: installments.filter(i => i.status !== 'paid' && i.due_date < today).reduce((s, i) => s + Number(i.amount) - Number(i.paid_amount || 0), 0),
    });

    setRecentPayments(payments.slice(0, 15));

    // 7-day trend
    const last7: { day: string; amount: number }[] = [];
    for (let d = 6; d >= 0; d--) {
      const date = new Date();
      date.setDate(date.getDate() - d);
      const dateStr = date.toISOString().split('T')[0];
      const dayTotal = payments.filter(p => p.payment_date === dateStr).reduce((s, p) => s + Number(p.amount), 0);
      last7.push({ day: date.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit' }), amount: dayTotal });
    }
    setTrendData(last7);

    // Mode breakdown
    const modeMap: Record<string, number> = {};
    payments.forEach(p => { modeMap[p.payment_mode || 'cash'] = (modeMap[p.payment_mode || 'cash'] || 0) + Number(p.amount); });
    setModeData(Object.entries(modeMap).map(([name, value]) => ({ name: name.replace(/_/g, ' ').toUpperCase(), value })));

    // Batch summary
    const allPayments = paymentsRes.data || [];
    const allInstallments = installmentsRes.data || [];
    const batchMap: Record<string, { name: string; totalFee: number; collected: number; pending: number; overdue: number }> = {};
    
    allInstallments.forEach((i: any) => {
      const bId = i.fee_structures?.batch_id;
      if (!bId) return;
      if (!batchMap[bId]) batchMap[bId] = { name: '', totalFee: 0, collected: 0, pending: 0, overdue: 0 };
      batchMap[bId].totalFee += Number(i.amount);
      if (i.status !== 'paid') {
        const bal = Number(i.amount) - Number(i.paid_amount || 0);
        batchMap[bId].pending += bal;
        if (i.due_date < today) batchMap[bId].overdue += bal;
      }
    });
    allPayments.forEach((p: any) => {
      const bId = p.fee_installments?.fee_structures?.batch_id;
      if (bId && batchMap[bId]) batchMap[bId].collected += Number(p.amount);
    });

    setBatchSummary(Object.entries(batchMap).map(([id, v]) => ({
      id, name: batches.find(b => b.id === id)?.name || 'Unknown', ...v,
    })).sort((a, b) => b.pending - a.pending));
  };

  const handlePrintReceipt = async (payment: any) => {
    const { data: student } = await supabase.from('students').select('name, roll_number').eq('id', payment.student_id).maybeSingle();
    openReceiptWindow({
      receiptNumber: payment.receipt_number || '', studentName: student?.name || 'Student',
      rollNumber: student?.roll_number || undefined, amount: Number(payment.amount),
      paymentMode: payment.payment_mode || 'cash', paymentDate: payment.payment_date, notes: payment.notes || undefined,
      institute: {
        name: settings?.name || 'Institute', logoUrl: settings?.logo_url, address: settings?.address,
        city: settings?.city, state: settings?.state, pincode: settings?.pincode, phone: settings?.phone,
        email: settings?.email, gstNumber: settings?.gst_number,
        gstPercentage: settings?.gst_percentage ? Number(settings.gst_percentage) : null,
        panNumber: settings?.pan_number, website: settings?.website,
      },
    });
  };

  const exportRecentPayments = () => {
    if (recentPayments.length === 0) return;
    exportToCSV(recentPayments.map(p => ({
      Receipt: p.receipt_number, Date: p.payment_date, Amount: Number(p.amount), Mode: p.payment_mode, Notes: p.notes || '',
    })), `recent-payments-${new Date().toISOString().split('T')[0]}`);
  };

  const cards = [
    { title: language === 'hi' ? 'कुल संग्रह' : 'Total Collection', value: `₹${stats.totalCollected.toLocaleString()}`, icon: IndianRupee, color: 'text-primary' },
    { title: language === 'hi' ? 'आज का संग्रह' : "Today's Collection", value: `₹${stats.todayCollection.toLocaleString()}`, icon: TrendingUp, color: 'text-blue-600' },
    { title: language === 'hi' ? 'कुल बकाया' : 'Total Pending', value: `₹${stats.totalPending.toLocaleString()}`, icon: Clock, color: 'text-amber-600' },
    { title: language === 'hi' ? 'अतिदेय' : 'Overdue', value: `₹${stats.overdueAmount.toLocaleString()}`, icon: AlertTriangle, color: 'text-destructive' },
    { title: language === 'hi' ? 'भुगतान किस्तें' : 'Paid Installments', value: stats.paidInstallments.toString(), icon: CheckCircle, color: 'text-green-600' },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-4 p-4 md:p-6">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h1 className="text-2xl font-bold">{language === 'hi' ? 'फाइनेंस डैशबोर्ड' : 'Finance Dashboard'}</h1>
          <div className="flex items-center gap-2">
            <Label className="text-sm">{language === 'hi' ? 'बैच' : 'Batch'}:</Label>
            <Select value={selectedBatchId} onValueChange={setSelectedBatchId}>
              <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{language === 'hi' ? 'सभी' : 'All Batches'}</SelectItem>
                {batches.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Quick Navigation */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: language === 'hi' ? 'शुल्क संरचना' : 'Fee Structures', icon: ClipboardList, url: '/finance/structures' },
            { label: language === 'hi' ? 'शुल्क संग्रह' : 'Collect Fees', icon: IndianRupee, url: '/finance/collect' },
            { label: language === 'hi' ? 'रिपोर्ट' : 'Fee Reports', icon: BarChart3, url: '/finance/reports' },
            { label: language === 'hi' ? 'छात्र' : 'Students', icon: Users, url: '/finance/students' },
          ].map(item => (
            <Button key={item.url} variant="outline" className="h-auto py-3 flex flex-col gap-1 items-center" onClick={() => navigate(item.url)}>
              <item.icon className="h-5 w-5 text-primary" />
              <span className="text-xs font-medium">{item.label}</span>
            </Button>
          ))}
        </div>

        <div className="grid gap-3 grid-cols-2 md:grid-cols-5">
          {cards.map(card => (
            <Card key={card.title}>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-xs font-medium text-muted-foreground">{card.title}</CardTitle>
                <card.icon className={`h-4 w-4 ${card.color}`} />
              </CardHeader>
              <CardContent><p className="text-xl font-bold">{card.value}</p></CardContent>
            </Card>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card>
            <CardHeader><CardTitle className="text-sm">{language === 'hi' ? 'पिछले 7 दिन' : 'Last 7 Days'}</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={trendData}>
                  <XAxis dataKey="day" fontSize={10} />
                  <YAxis fontSize={10} tickFormatter={v => `₹${(v / 1000).toFixed(0)}k`} />
                  <Tooltip formatter={(value: number) => [`₹${value.toLocaleString()}`, 'Amount']} />
                  <Bar dataKey="amount" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-sm">{language === 'hi' ? 'भुगतान माध्यम' : 'Payment Modes'}</CardTitle></CardHeader>
            <CardContent>
              {modeData.length > 0 ? (
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie data={modeData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} dataKey="value" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                      {modeData.map((_, idx) => <Cell key={idx} fill={COLORS[idx % COLORS.length]} />)}
                    </Pie>
                    <Tooltip formatter={(value: number) => `₹${value.toLocaleString()}`} />
                  </PieChart>
                </ResponsiveContainer>
              ) : <p className="text-center text-muted-foreground py-8 text-sm">{language === 'hi' ? 'कोई डेटा नहीं' : 'No data'}</p>}
            </CardContent>
          </Card>
        </div>

        {/* Batch-wise summary */}
        {selectedBatchId === 'all' && batchSummary.length > 0 && (
          <Card>
            <CardHeader><CardTitle className="text-sm">{language === 'hi' ? 'बैच-वार सारांश' : 'Batch-wise Summary'}</CardTitle></CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{language === 'hi' ? 'बैच' : 'Batch'}</TableHead>
                    <TableHead>{language === 'hi' ? 'कुल शुल्क' : 'Total Fee'}</TableHead>
                    <TableHead>{language === 'hi' ? 'संग्रहित' : 'Collected'}</TableHead>
                    <TableHead>{language === 'hi' ? 'बकाया' : 'Pending'}</TableHead>
                    <TableHead>{language === 'hi' ? 'अतिदेय' : 'Overdue'}</TableHead>
                    <TableHead>{language === 'hi' ? 'दर' : 'Rate'}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {batchSummary.map(b => {
                    const rate = b.totalFee > 0 ? Math.round((b.collected / b.totalFee) * 100) : 0;
                    return (
                      <TableRow key={b.id}>
                        <TableCell className="font-medium">{b.name}</TableCell>
                        <TableCell>₹{b.totalFee.toLocaleString()}</TableCell>
                        <TableCell className="text-green-600">₹{b.collected.toLocaleString()}</TableCell>
                        <TableCell className="text-amber-600">₹{b.pending.toLocaleString()}</TableCell>
                        <TableCell className="text-destructive">₹{b.overdue.toLocaleString()}</TableCell>
                        <TableCell>
                          <Badge variant={rate >= 80 ? 'default' : rate >= 50 ? 'secondary' : 'destructive'}>{rate}%</Badge>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-sm">{language === 'hi' ? 'हाल के भुगतान' : 'Recent Payments'}</CardTitle>
            {recentPayments.length > 0 && (
              <Button variant="outline" size="sm" onClick={exportRecentPayments}>
                <Download className="h-4 w-4 mr-1" />{language === 'hi' ? 'निर्यात' : 'Export'}
              </Button>
            )}
          </CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{language === 'hi' ? 'रसीद' : 'Receipt'}</TableHead>
                  <TableHead>{language === 'hi' ? 'तिथि' : 'Date'}</TableHead>
                  <TableHead>{language === 'hi' ? 'राशि' : 'Amount'}</TableHead>
                  <TableHead>{language === 'hi' ? 'माध्यम' : 'Mode'}</TableHead>
                  <TableHead>{language === 'hi' ? 'प्रिंट' : 'Print'}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentPayments.map(p => (
                  <TableRow key={p.id}>
                    <TableCell className="font-mono text-xs">{p.receipt_number || '-'}</TableCell>
                    <TableCell>{p.payment_date}</TableCell>
                    <TableCell className="font-medium">₹{Number(p.amount).toLocaleString()}</TableCell>
                    <TableCell><Badge variant="outline">{(p.payment_mode || 'Cash').replace(/_/g, ' ')}</Badge></TableCell>
                    <TableCell>
                      <Button variant="ghost" size="sm" onClick={() => handlePrintReceipt(p)}>
                        <Printer className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                {recentPayments.length === 0 && <TableRow><TableCell colSpan={5} className="text-center py-6 text-muted-foreground">{language === 'hi' ? 'कोई भुगतान नहीं' : 'No payments yet'}</TableCell></TableRow>}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
