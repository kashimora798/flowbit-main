import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart';
import { RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, ResponsiveContainer } from 'recharts';
import { Target } from 'lucide-react';

interface TopicScore {
  topic: string;
  score: number;
  total: number;
  pct: number;
}

interface TopicAnalyticsProps {
  topicScores: TopicScore[];
}

export default function TopicAnalytics({ topicScores }: TopicAnalyticsProps) {
  if (topicScores.length === 0) {
    return (
      <Card>
        <CardContent className="py-8 text-center">
          <Target className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
          <p className="text-muted-foreground text-sm">No topic-wise data yet. Take some exams to see your strengths & weaknesses!</p>
        </CardContent>
      </Card>
    );
  }

  const chartData = topicScores.slice(0, 8).map(t => ({
    topic: t.topic.length > 15 ? t.topic.slice(0, 15) + '…' : t.topic,
    fullTopic: t.topic,
    score: t.pct,
  }));

  const chartConfig = {
    score: { label: 'Score %', color: 'hsl(var(--primary))' },
  };

  // Sort for strength/weakness badges
  const sorted = [...topicScores].sort((a, b) => a.pct - b.pct);
  const weakest = sorted.slice(0, 3);
  const strongest = sorted.slice(-3).reverse();

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          <Target className="h-4 w-4 text-primary" /> Topic-Wise Analysis
        </CardTitle>
        <CardDescription>Strengths & weaknesses across topics</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {chartData.length >= 3 && (
          <ChartContainer config={chartConfig} className="h-64 w-full">
            <RadarChart data={chartData} cx="50%" cy="50%" outerRadius="80%">
              <PolarGrid />
              <PolarAngleAxis dataKey="topic" className="text-xs" />
              <PolarRadiusAxis domain={[0, 100]} tick={false} />
              <Radar name="score" dataKey="score" stroke="hsl(var(--primary))" fill="hsl(var(--primary))" fillOpacity={0.3} strokeWidth={2} />
              <ChartTooltip content={<ChartTooltipContent />} />
            </RadarChart>
          </ChartContainer>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <p className="text-xs font-semibold text-destructive mb-1.5">⚠️ Needs Improvement</p>
            <div className="space-y-1">
              {weakest.map(t => (
                <div key={t.topic} className="flex items-center justify-between text-sm p-2 rounded bg-red-50 dark:bg-red-900/10">
                  <span className="truncate">{t.topic}</span>
                  <Badge variant="destructive" className="text-xs">{t.pct}%</Badge>
                </div>
              ))}
            </div>
          </div>
          <div>
            <p className="text-xs font-semibold text-green-600 mb-1.5">💪 Strengths</p>
            <div className="space-y-1">
              {strongest.map(t => (
                <div key={t.topic} className="flex items-center justify-between text-sm p-2 rounded bg-green-50 dark:bg-green-900/10">
                  <span className="truncate">{t.topic}</span>
                  <Badge className="bg-green-600 text-xs">{t.pct}%</Badge>
                </div>
              ))}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
