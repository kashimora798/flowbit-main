import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { supabase } from '@/integrations/supabase/client';
import { Trophy, Flame, Zap, Medal, Crown } from 'lucide-react';

interface LeaderboardEntry {
  studentId: string;
  studentName: string;
  avgScore: number;
  totalTests: number;
  xp: number;
  streak: number;
  rank: number;
}

export default function BatchLeaderboard({ batchId, currentStudentId }: { batchId: string; currentStudentId: string }) {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (batchId) fetchLeaderboard();
  }, [batchId]);

  const fetchLeaderboard = async () => {
    setLoading(true);

    // Get batch students
    const { data: bs } = await supabase
      .from('batch_students')
      .select('student_id')
      .eq('batch_id', batchId);

    if (!bs || bs.length === 0) { setEntries([]); setLoading(false); return; }

    const studentIds = bs.map(b => b.student_id);

    // Fetch student names via security definer function (bypasses RLS)
    const { data: nameData } = await supabase.rpc('get_batch_student_names' as any, { _batch_id: batchId });
    const studentNameMap = new Map<string, string>();
    ((nameData as any[]) || []).forEach((n: any) => {
      studentNameMap.set(n.student_id, n.student_name);
    });

    // Get mock test attempts for this batch
    const { data: mockTests } = await supabase.from('mock_tests').select('id, total_marks').eq('batch_id', batchId);
    const mtIds = (mockTests || []).map(m => m.id);

    let attemptsByStudent: Record<string, { scores: number[]; totalMarks: number[] }> = {};

    if (mtIds.length > 0) {
      const { data: attempts } = await supabase
        .from('mock_test_attempts')
        .select('student_id, total_score, mock_test_id')
        .in('student_id', studentIds)
        .in('mock_test_id', mtIds)
        .eq('is_submitted', true);

      const mtMap = new Map((mockTests || []).map(m => [m.id, m.total_marks]));

      (attempts || []).forEach(a => {
        if (!attemptsByStudent[a.student_id]) attemptsByStudent[a.student_id] = { scores: [], totalMarks: [] };
        attemptsByStudent[a.student_id].scores.push(Number(a.total_score || 0));
        attemptsByStudent[a.student_id].totalMarks.push(mtMap.get(a.mock_test_id) || 100);
      });
    }

    // Get streaks
    const { data: streaks } = await supabase
      .from('student_streaks')
      .select('student_id, xp_points, current_streak')
      .in('student_id', studentIds);

    const streakMap = new Map((streaks || []).map(s => [s.student_id, s]));

    // Build leaderboard
    const leaderboard: LeaderboardEntry[] = studentIds.map(sid => {
      const att = attemptsByStudent[sid] || { scores: [], totalMarks: [] };
      const avgScore = att.scores.length > 0
        ? Math.round(att.scores.reduce((s, v, i) => s + (v / (att.totalMarks[i] || 1)) * 100, 0) / att.scores.length)
        : 0;
      const streak = streakMap.get(sid);

      return {
        studentId: sid,
        studentName: studentNameMap.get(sid) || 'Student',
        avgScore,
        totalTests: att.scores.length,
        xp: streak?.xp_points || 0,
        streak: streak?.current_streak || 0,
        rank: 0,
      };
    });

    // Sort by XP (primary), avgScore (secondary)
    leaderboard.sort((a, b) => b.xp - a.xp || b.avgScore - a.avgScore);
    leaderboard.forEach((e, i) => { e.rank = i + 1; });

    setEntries(leaderboard);
    setLoading(false);
  };

  const getRankIcon = (rank: number) => {
    if (rank === 1) return <Crown className="h-5 w-5 text-yellow-500" />;
    if (rank === 2) return <Medal className="h-5 w-5 text-gray-400" />;
    if (rank === 3) return <Medal className="h-5 w-5 text-amber-700" />;
    return <span className="text-sm font-bold text-muted-foreground">#{rank}</span>;
  };

  if (loading) return <Skeleton className="h-48 rounded-xl" />;

  if (entries.length === 0) {
    return (
      <Card>
        <CardContent className="py-8 text-center">
          <Trophy className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
          <p className="text-muted-foreground text-sm">No leaderboard data yet</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          <Trophy className="h-4 w-4 text-yellow-500" /> Batch Leaderboard
        </CardTitle>
        <CardDescription>Rankings based on XP and test scores</CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-12">Rank</TableHead>
              <TableHead>Student</TableHead>
              <TableHead className="text-center">XP</TableHead>
              <TableHead className="text-center">Avg Score</TableHead>
              <TableHead className="text-center">Streak</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {entries.slice(0, 20).map(e => (
              <TableRow key={e.studentId} className={e.studentId === currentStudentId ? 'bg-primary/5 font-medium' : ''}>
                <TableCell className="text-center">{getRankIcon(e.rank)}</TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <span className={e.studentId === currentStudentId ? 'text-primary font-semibold' : ''}>{e.studentName}</span>
                    {e.studentId === currentStudentId && <Badge variant="secondary" className="text-xs">You</Badge>}
                  </div>
                </TableCell>
                <TableCell className="text-center">
                  <div className="flex items-center justify-center gap-1">
                    <Zap className="h-3.5 w-3.5 text-yellow-500" /> {e.xp}
                  </div>
                </TableCell>
                <TableCell className="text-center">{e.avgScore}%</TableCell>
                <TableCell className="text-center">
                  {e.streak > 0 ? (
                    <div className="flex items-center justify-center gap-1">
                      <Flame className="h-3.5 w-3.5 text-orange-500" /> {e.streak}d
                    </div>
                  ) : '—'}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
