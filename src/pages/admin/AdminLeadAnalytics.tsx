import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useLanguage } from '@/contexts/LanguageContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend, FunnelChart } from 'recharts';

const STAGE_ORDER = ['new_inquiry', 'contacted', 'demo_scheduled', 'demo_attended', 'negotiation', 'admission_done', 'lost'];
const COLORS = ['#3B82F6', '#F59E0B', '#8B5CF6', '#6366F1', '#F97316', '#22C55E', '#EF4444'];

export default function AdminLeadAnalytics() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [leads, setLeads] = useState<any[]>([]);

  useEffect(() => {
    supabase.from('leads').select('*').then(({ data }) => setLeads(data || []));
  }, []);

  const totalLeads = leads.length;
  const converted = leads.filter(l => l.stage === 'admission_done').length;
  const lost = leads.filter(l => l.stage === 'lost').length;
  const active = totalLeads - converted - lost;
  const conversionRate = totalLeads > 0 ? ((converted / totalLeads) * 100).toFixed(1) : '0';

  // Source distribution
  const sourceData = Object.entries(
    leads.reduce((acc, l) => { acc[l.source] = (acc[l.source] || 0) + 1; return acc; }, {} as Record<string, number>)
  ).map(([name, value]) => ({ name: t(`leads.${name}`), value })).sort((a, b) => (b.value as number) - (a.value as number));

  // Stage funnel
  const stageData = STAGE_ORDER.filter(s => s !== 'lost').map((stage, i) => ({
    name: t(`leads.${stage}`),
    value: leads.filter(l => l.stage === stage).length,
    fill: COLORS[i],
  }));

  // Monthly trend
  const monthlyData = leads.reduce((acc, l) => {
    const month = new Date(l.created_at).toLocaleDateString('en', { month: 'short', year: '2-digit' });
    acc[month] = (acc[month] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);
  const monthlyChartData = Object.entries(monthlyData).map(([month, count]) => ({ month, count }));

  // Source conversion
  const sourceConversionMap = leads.reduce((acc, l) => {
    if (!acc[l.source]) acc[l.source] = { total: 0, converted: 0 };
    acc[l.source].total++;
    if (l.stage === 'admission_done') acc[l.source].converted++;
    return acc;
  }, {} as Record<string, { total: number; converted: number }>);

  const sourceConversion = Object.entries(sourceConversionMap).map(([source, data]) => {
    const d = data as { total: number; converted: number };
    return {
      source: t(`leads.${source}`),
      total: d.total,
      converted: d.converted,
      rate: d.total > 0 ? ((d.converted / d.total) * 100).toFixed(0) : '0',
    };
  }).sort((a, b) => b.total - a.total);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate('/admin/leads')}><ArrowLeft className="h-4 w-4" /></Button>
          <h1 className="text-2xl font-bold">{t('leads.analyticsTitle')}</h1>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card><CardContent className="p-4 text-center">
            <p className="text-sm text-muted-foreground">{t('leads.totalLeads')}</p>
            <p className="text-3xl font-bold">{totalLeads}</p>
          </CardContent></Card>
          <Card><CardContent className="p-4 text-center">
            <p className="text-sm text-muted-foreground">{t('leads.activeLeads')}</p>
            <p className="text-3xl font-bold text-primary">{active}</p>
          </CardContent></Card>
          <Card><CardContent className="p-4 text-center">
            <p className="text-sm text-muted-foreground">{t('leads.converted')}</p>
            <p className="text-3xl font-bold text-accent-foreground">{converted}</p>
          </CardContent></Card>
          <Card><CardContent className="p-4 text-center">
            <p className="text-sm text-muted-foreground">{t('leads.conversionRate')}</p>
            <p className="text-3xl font-bold text-primary">{conversionRate}%</p>
          </CardContent></Card>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {/* Source Distribution */}
          <Card>
            <CardHeader><CardTitle className="text-base">{t('leads.sourceDistribution')}</CardTitle></CardHeader>
            <CardContent>
              {sourceData.length > 0 ? (
                <ResponsiveContainer width="100%" height={250}>
                  <PieChart>
                    <Pie data={sourceData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
                      {sourceData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              ) : <p className="text-center text-muted-foreground py-8">{t('common.noData')}</p>}
            </CardContent>
          </Card>

          {/* Stage Funnel */}
          <Card>
            <CardHeader><CardTitle className="text-base">{t('leads.conversionFunnel')}</CardTitle></CardHeader>
            <CardContent>
              {stageData.length > 0 ? (
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={stageData} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis type="number" />
                    <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="value" fill="hsl(var(--primary))">
                      {stageData.map((entry, i) => <Cell key={i} fill={COLORS[i]} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : <p className="text-center text-muted-foreground py-8">{t('common.noData')}</p>}
            </CardContent>
          </Card>

          {/* Monthly Trend */}
          <Card>
            <CardHeader><CardTitle className="text-base">{t('leads.monthlyTrend')}</CardTitle></CardHeader>
            <CardContent>
              {monthlyChartData.length > 0 ? (
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={monthlyChartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="month" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="count" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : <p className="text-center text-muted-foreground py-8">{t('common.noData')}</p>}
            </CardContent>
          </Card>

          {/* Source Conversion Table */}
          <Card>
            <CardHeader><CardTitle className="text-base">{t('leads.sourceConversion')}</CardTitle></CardHeader>
            <CardContent>
              <div className="space-y-2">
                {sourceConversion.map(sc => (
                  <div key={sc.source} className="flex items-center justify-between text-sm">
                    <span>{sc.source}</span>
                    <div className="flex items-center gap-3">
                      <span className="text-muted-foreground">{sc.converted}/{sc.total}</span>
                      <div className="w-16 bg-muted rounded-full h-2">
                        <div className="bg-primary rounded-full h-2" style={{ width: `${sc.rate}%` }} />
                      </div>
                      <span className="font-medium w-10 text-right">{sc.rate}%</span>
                    </div>
                  </div>
                ))}
                {sourceConversion.length === 0 && <p className="text-center text-muted-foreground py-4">{t('common.noData')}</p>}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
}
