import { supabase } from '@/integrations/supabase/client';

export type XPReason = 
  | 'practice_correct'
  | 'practice_bonus'
  | 'mock_test_submit'
  | 'online_exam_submit'
  | 'lms_content_complete'
  | 'daily_streak'
  | 'streak_bonus_7day';

/**
 * Award XP to a student and update their streak.
 * Centralizes all XP/streak logic so every activity goes through one path.
 */
export async function awardXP(
  studentId: string,
  xpAmount: number,
  reason: XPReason,
  extraUpdates?: { total_tests_taken_increment?: number; total_content_completed_increment?: number }
) {
  const today = new Date().toISOString().split('T')[0];

  const { data: existing } = await supabase
    .from('student_streaks')
    .select('*')
    .eq('student_id', studentId)
    .maybeSingle();

  if (existing) {
    const lastActive = existing.last_active_date;
    const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
    
    let newStreak = existing.current_streak;
    if (lastActive === yesterday) newStreak += 1;
    else if (lastActive !== today) newStreak = 1;
    // If lastActive === today, keep current streak

    let totalXP = (existing.xp_points || 0) + xpAmount;

    // 7-day streak bonus
    if (newStreak === 7 && existing.current_streak < 7) {
      totalXP += 50;
    }

    await supabase.from('student_streaks').update({
      current_streak: newStreak,
      longest_streak: Math.max(newStreak, existing.longest_streak),
      xp_points: totalXP,
      last_active_date: today,
      total_tests_taken: (existing.total_tests_taken || 0) + (extraUpdates?.total_tests_taken_increment || 0),
      total_content_completed: (existing.total_content_completed || 0) + (extraUpdates?.total_content_completed_increment || 0),
      updated_at: new Date().toISOString(),
    }).eq('student_id', studentId);
  } else {
    await supabase.from('student_streaks').insert({
      student_id: studentId,
      current_streak: 1,
      longest_streak: 1,
      xp_points: xpAmount,
      last_active_date: today,
      total_tests_taken: extraUpdates?.total_tests_taken_increment || 0,
      total_content_completed: extraUpdates?.total_content_completed_increment || 0,
    });
  }
}

/**
 * Calculate XP for a mock test submission.
 * 15 base + (scorePct/10) bonus
 */
export function calcMockTestXP(score: number, totalMarks: number): number {
  const pct = totalMarks > 0 ? Math.round((score / totalMarks) * 100) : 0;
  return 15 + Math.round(pct / 10);
}

/**
 * Calculate XP for an online exam submission.
 * 20 base + (scorePct/10) bonus
 */
export function calcOnlineExamXP(score: number, totalMarks: number): number {
  const pct = totalMarks > 0 ? Math.round((score / totalMarks) * 100) : 0;
  return 20 + Math.round(pct / 10);
}
