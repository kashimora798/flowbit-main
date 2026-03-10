

# Feature & Automation Roadmap — Implementation Plan

This is a comprehensive roadmap with 4 sections and ~16 features. Given the scale, I recommend implementing them in priority order based on impact and feasibility within the current architecture. Here is the phased plan:

---

## Phase 1: Zero-Click Admin Automations (Highest Impact)

### 1A. Smart Attendance Alerts ✅ DONE
- ✅ Absent-student WhatsApp notification after attendance save (already existed)
- ✅ **Weekly Sunday auto-summary**: Edge function `weekly-attendance-cron` computes last week's attendance % + test scores per student and generates WhatsApp summaries. Scheduled every Sunday 10 AM IST via pg_cron.

### 1B. Automated WhatsApp Finance Engine ✅ DONE
- ✅ **Fee reminder cron**: Edge function `fee-reminder-cron` runs daily at 9 AM IST, checks `fee_installments` for T-5 (upcoming), T-day (due today), T+3 (overdue) and generates personalized WhatsApp messages with payment details.
- ✅ Auto-updates overdue statuses for pending installments past due date.
- Auto-receipt generation already exists via `receiptGenerator.ts`.

### 1C. Auto-Lead Routing & Follow-up
- Add `assigned_to` round-robin logic in the `register-lead` edge function.
- New edge function `lead-followup-cron` that checks for leads with no follow-up in 24h and sends escalation alerts.
- **Files**: Edit `register-lead` edge function, new cron function.

### 1D. Automated Batch Promotion & Archiving
- New admin action button "Promote Batches" that archives current-year batches, creates next-year batches, transfers students, and rolls over fee structures.
- **Files**: New component in `AdminBatches.tsx`, logic using existing soft-delete + batch creation.

---

## Phase 2: Student Module Enhancements ✅ DONE

### 2A. Topic-Wise Analytics ✅
- ✅ Added `topic` column to `exam_questions` and `mock_test_questions`
- ✅ `TopicAnalytics` radar chart component integrated into StudentDashboard Performance tab
- ✅ Computes per-topic scores from exam attempts

### 2B. Competitive Gamification ✅
- ✅ `student_streaks` table with XP, streak tracking
- ✅ `BatchLeaderboard` component in Rankings tab showing XP, avg scores, streaks
- ✅ XP earned from adaptive practice sessions

### 2C. Adaptive Practice Tests ✅
- ✅ `StudentPractice.tsx` page with difficulty auto-adjustment (easy→medium→hard)
- ✅ Updates `student_streaks` after each session
- ✅ Route `/student/practice` + sidebar nav

### 2D. Peer Discussion Forums ✅
- ✅ `discussions` and `discussion_replies` tables with RLS
- ✅ `StudentForums.tsx` with batch-scoped threads, replies, pinning
- ✅ Route `/student/forums` + sidebar nav

---

## Phase 3: Teacher Module — 10x Productivity ✅ DONE

### 3A. AI Question Paper Generator ✅
- ✅ `generate-questions` edge function already exists with difficulty/pattern/exam-type support
- ✅ Full UI in `TeacherQuestionBank.tsx` with subject, topic, difficulty, count, type, exam type inputs
- ✅ Generated questions can be previewed, selected, and saved to question bank

### 3B. Actionable Intervention Dashboard ✅
- ✅ `InterventionAlerts` component queries `exam_attempts` to find:
  - Students scoring <40% in 3+ tests
  - Questions with >60% class failure rate
- ✅ Displayed as alert cards in `TeacherDashboard.tsx`

### 3C. Automated Syllabus Tracker ✅
- ✅ `syllabus_plan` table with RLS for admin, teachers, and students
- ✅ `SyllabusTracker` component with progress bar, chapter checklist, overdue alerts
- ✅ Integrated into `TeacherDashboard.tsx` with batch selector

### 3D. Mobile OMR Scanner
- This requires native camera/image processing capabilities beyond what a web app can reliably do. Recommend deferring or using an external OMR service API integration.

---

## Phase 4: LMS Improvements

### 4A. In-Video Quizzes
- New `video_quiz_points` table linking timestamps to questions within `lms_content`.
- Custom video player component that pauses at timestamps and shows quiz overlay.
- **Files**: Migration, new `VideoQuizPlayer` component.

### 4B. AI Doubt Resolution
- New `doubt_queue` table for student-submitted doubts (text + image).
- Edge function using AI to provide initial hints.
- Teacher-facing queue UI to resolve remaining doubts.
- **Files**: Migration, new edge function, new pages for student + teacher.

### 4C & 4D: Offline Video / Digital Whiteboard
- These require PWA/native app capabilities and hardware integrations. Recommend deferring to a later phase or dedicated mobile app project.

---

## Recommended Implementation Order

| Priority | Feature | Effort | Impact | Status |
|----------|---------|--------|--------|--------|
| 1 | Fee Reminder Cron (1B) | Medium | Very High | ✅ Done |
| 2 | Weekly Attendance Cron (1A) | Low | High | ✅ Done |
| 3 | Intervention Dashboard (3B) | Medium | High | |
| 4 | Topic-Wise Analytics (2A) | Medium | High | |
| 5 | AI Paper Generator Enhancement (3A) | Low | High | |
| 6 | Lead Auto-Routing (1C) | Medium | Medium | |
| 7 | Gamification & Leaderboard (2B) | Medium | Medium | |
| 8 | Batch Promotion (1D) | Medium | Medium | |
| 9 | Syllabus Tracker (3C) | Medium | Medium | |
| 10 | Discussion Forums (2D) | Medium | Medium | |
| 11 | AI Doubt Engine (4B) | High | High | |
| 12 | In-Video Quizzes (4A) | High | Medium | |
| 13 | Adaptive Practice (2C) | High | Medium | |
