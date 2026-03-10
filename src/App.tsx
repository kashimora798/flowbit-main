import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { ThemeApplier } from "@/components/ThemeApplier";
import { Suspense, lazy } from "react";
import { ErrorBoundary } from "@/components/ErrorBoundary";

import PortalLogin from "@/pages/PortalLogin";
import ResetPassword from "@/pages/ResetPassword";
import { useSetupCheck } from "@/hooks/useSetupCheck";
import HomePage from "@/pages/public/HomePage";
import CoursesPage from "@/pages/public/CoursesPage";
import AboutPage from "@/pages/public/AboutPage";
import ContactPage from "@/pages/public/ContactPage";
import RegisterPage from "@/pages/public/RegisterPage";
import NotFound from "@/pages/NotFound";
import { Skeleton } from "@/components/ui/skeleton";

// Lazy load by module group
const SetupWizard = lazy(() => import("@/pages/SetupWizard"));

// Admin module - all loaded together once any admin page is accessed
const adminModule = () => import("@/pages/admin");
const AdminDashboard = lazy(() => adminModule().then(m => ({ default: m.AdminDashboard })));
const AdminStudents = lazy(() => adminModule().then(m => ({ default: m.AdminStudents })));
const AdminBatches = lazy(() => adminModule().then(m => ({ default: m.AdminBatches })));
const AdminTeachers = lazy(() => adminModule().then(m => ({ default: m.AdminTeachers })));
const AdminCourses = lazy(() => adminModule().then(m => ({ default: m.AdminCourses })));
const AdminAttendance = lazy(() => adminModule().then(m => ({ default: m.AdminAttendance })));
const AdminTests = lazy(() => adminModule().then(m => ({ default: m.AdminTests })));
const AdminLeads = lazy(() => adminModule().then(m => ({ default: m.AdminLeads })));
const AdminRooms = lazy(() => adminModule().then(m => ({ default: m.AdminRooms })));
const AdminTimetable = lazy(() => adminModule().then(m => ({ default: m.AdminTimetable })));
const AdminParents = lazy(() => adminModule().then(m => ({ default: m.AdminParents })));
const AdminSettings = lazy(() => adminModule().then(m => ({ default: m.AdminSettings })));
const AdminSubjects = lazy(() => adminModule().then(m => ({ default: m.AdminSubjects })));
const AdminHolidays = lazy(() => adminModule().then(m => ({ default: m.AdminHolidays })));
const AdminFeeStructures = lazy(() => adminModule().then(m => ({ default: m.AdminFeeStructures })));
const AdminFeeCollection = lazy(() => adminModule().then(m => ({ default: m.AdminFeeCollection })));
const AdminFeeReports = lazy(() => adminModule().then(m => ({ default: m.AdminFeeReports })));
const AdminAdmission = lazy(() => adminModule().then(m => ({ default: m.AdminAdmission })));
const AdminLeadAnalytics = lazy(() => adminModule().then(m => ({ default: m.AdminLeadAnalytics })));
const AdminAnnouncements = lazy(() => adminModule().then(m => ({ default: m.AdminAnnouncements })));
const AdminWhatsApp = lazy(() => adminModule().then(m => ({ default: m.AdminWhatsApp })));
const AdminPopups = lazy(() => adminModule().then(m => ({ default: m.AdminPopups })));

// Teacher module
const teacherModule = () => import("@/pages/teacher");
const TeacherDashboard = lazy(() => teacherModule().then(m => ({ default: m.TeacherDashboard })));
const TeacherAttendance = lazy(() => teacherModule().then(m => ({ default: m.TeacherAttendance })));
const TeacherTests = lazy(() => teacherModule().then(m => ({ default: m.TeacherTests })));
const TeacherStudents = lazy(() => teacherModule().then(m => ({ default: m.TeacherStudents })));
const TeacherOnlineExams = lazy(() => teacherModule().then(m => ({ default: m.TeacherOnlineExams })));
const TeacherQuestionBank = lazy(() => teacherModule().then(m => ({ default: m.TeacherQuestionBank })));
const TeacherLMS = lazy(() => teacherModule().then(m => ({ default: m.TeacherLMS })));
const TeacherMockTests = lazy(() => teacherModule().then(m => ({ default: m.TeacherMockTests })));
const TeacherTimetable = lazy(() => teacherModule().then(m => ({ default: m.TeacherTimetable })));

// Student module
const studentModule = () => import("@/pages/student");
const StudentDashboard = lazy(() => studentModule().then(m => ({ default: m.StudentDashboard })));
const StudentAttendance = lazy(() => studentModule().then(m => ({ default: m.StudentAttendance })));
const StudentResults = lazy(() => studentModule().then(m => ({ default: m.StudentResults })));
const StudentFees = lazy(() => studentModule().then(m => ({ default: m.StudentFees })));
const StudentTimetable = lazy(() => studentModule().then(m => ({ default: m.StudentTimetable })));
const StudentProfile = lazy(() => studentModule().then(m => ({ default: m.StudentProfile })));
const StudentLMS = lazy(() => studentModule().then(m => ({ default: m.StudentLMS })));
const StudentOnlineExams = lazy(() => studentModule().then(m => ({ default: m.StudentOnlineExams })));
const StudentExamResults = lazy(() => studentModule().then(m => ({ default: m.StudentExamResults })));
const StudentMockTests = lazy(() => studentModule().then(m => ({ default: m.StudentMockTests })));
const StudentPractice = lazy(() => studentModule().then(m => ({ default: m.StudentPractice })));
const StudentForums = lazy(() => studentModule().then(m => ({ default: m.StudentForums })));

// Parent module
const parentModule = () => import("@/pages/parent");
const ParentDashboard = lazy(() => parentModule().then(m => ({ default: m.ParentDashboard })));
const ParentAttendance = lazy(() => parentModule().then(m => ({ default: m.ParentAttendance })));
const ParentPerformance = lazy(() => parentModule().then(m => ({ default: m.ParentPerformance })));
const ParentFees = lazy(() => parentModule().then(m => ({ default: m.ParentFees })));
const ParentTimetable = lazy(() => parentModule().then(m => ({ default: m.ParentTimetable })));

// Finance module
const FinanceDashboard = lazy(() => import("@/pages/finance").then(m => ({ default: m.FinanceDashboard })));

// Payment
const PaymentSuccess = lazy(() => import("@/pages/PaymentSuccess"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 2 * 60 * 1000, // 2 minutes
      gcTime: 10 * 60 * 1000, // 10 minutes cache
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

function PageLoader() {
  return (
    <div className="min-h-screen bg-background p-6 space-y-6">
      <Skeleton className="h-8 w-48" />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
      </div>
      <Skeleton className="h-64 rounded-xl" />
    </div>
  );
}

function ProtectedRoute({ children, allowedRoles }: { children: React.ReactNode; allowedRoles: string[] }) {
  const { user, role, loading } = useAuth();
  const { setupCompleted, loading: setupLoading } = useSetupCheck();
  if (loading || setupLoading) return <PageLoader />;
  if (!user) return <Navigate to="/" replace />;
  if (role && !allowedRoles.includes(role)) return <Navigate to={`/${role}`} replace />;
  if (role === 'admin' && setupCompleted === false && !window.location.pathname.startsWith('/setup-wizard')) {
    return <Navigate to="/setup-wizard" replace />;
  }
  return <>{children}</>;
}

function AppRoutes() {
  const { user, role, loading } = useAuth();

  if (loading) return <PageLoader />;

  return (
    <ErrorBoundary>
    <Suspense fallback={<PageLoader />}>
      <Routes>
        {/* Public Pages */}
        <Route path="/" element={<HomePage />} />
        <Route path="/courses" element={<CoursesPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/register" element={<RegisterPage />} />

        {/* Portal Login Pages */}
        <Route path="/portal/admin" element={<PortalLogin portalType="admin" />} />
        <Route path="/portal/finance" element={<PortalLogin portalType="finance" />} />
        <Route path="/portal/teacher" element={<PortalLogin portalType="teacher" />} />
        <Route path="/portal/student" element={<PortalLogin portalType="student" />} />
        <Route path="/portal/parent" element={<PortalLogin portalType="parent" />} />
        <Route path="/auth" element={<Navigate to="/" replace />} />
        <Route path="/reset-password" element={<ResetPassword />} />

        {/* Setup Wizard */}
        <Route path="/setup-wizard" element={<ProtectedRoute allowedRoles={['admin']}><SetupWizard /></ProtectedRoute>} />

        {/* Admin Routes */}
        <Route path="/admin" element={<ProtectedRoute allowedRoles={['admin']}><AdminDashboard /></ProtectedRoute>} />
        <Route path="/admin/students" element={<ProtectedRoute allowedRoles={['admin']}><AdminStudents /></ProtectedRoute>} />
        <Route path="/admin/batches" element={<ProtectedRoute allowedRoles={['admin']}><AdminBatches /></ProtectedRoute>} />
        <Route path="/admin/teachers" element={<ProtectedRoute allowedRoles={['admin']}><AdminTeachers /></ProtectedRoute>} />
        <Route path="/admin/courses" element={<ProtectedRoute allowedRoles={['admin']}><AdminCourses /></ProtectedRoute>} />
        <Route path="/admin/attendance" element={<ProtectedRoute allowedRoles={['admin']}><AdminAttendance /></ProtectedRoute>} />
        <Route path="/admin/tests" element={<ProtectedRoute allowedRoles={['admin']}><AdminTests /></ProtectedRoute>} />
        <Route path="/admin/leads" element={<ProtectedRoute allowedRoles={['admin']}><AdminLeads /></ProtectedRoute>} />
        <Route path="/admin/rooms" element={<ProtectedRoute allowedRoles={['admin']}><AdminRooms /></ProtectedRoute>} />
        <Route path="/admin/timetable" element={<ProtectedRoute allowedRoles={['admin']}><AdminTimetable /></ProtectedRoute>} />
        <Route path="/admin/parents" element={<ProtectedRoute allowedRoles={['admin']}><AdminParents /></ProtectedRoute>} />
        <Route path="/admin/settings" element={<ProtectedRoute allowedRoles={['admin']}><AdminSettings /></ProtectedRoute>} />
        <Route path="/admin/subjects" element={<ProtectedRoute allowedRoles={['admin']}><AdminSubjects /></ProtectedRoute>} />
        <Route path="/admin/holidays" element={<ProtectedRoute allowedRoles={['admin']}><AdminHolidays /></ProtectedRoute>} />
        <Route path="/admin/fees/structures" element={<ProtectedRoute allowedRoles={['admin']}><AdminFeeStructures /></ProtectedRoute>} />
        <Route path="/admin/fees/collect" element={<ProtectedRoute allowedRoles={['admin']}><AdminFeeCollection /></ProtectedRoute>} />
        <Route path="/admin/fees/reports" element={<ProtectedRoute allowedRoles={['admin']}><AdminFeeReports /></ProtectedRoute>} />
        <Route path="/admin/admission/:leadId" element={<ProtectedRoute allowedRoles={['admin']}><AdminAdmission /></ProtectedRoute>} />
        <Route path="/admin/admission" element={<ProtectedRoute allowedRoles={['admin']}><AdminAdmission /></ProtectedRoute>} />
        <Route path="/admin/leads/analytics" element={<ProtectedRoute allowedRoles={['admin']}><AdminLeadAnalytics /></ProtectedRoute>} />
        <Route path="/admin/announcements" element={<ProtectedRoute allowedRoles={['admin']}><AdminAnnouncements /></ProtectedRoute>} />
        <Route path="/admin/whatsapp" element={<ProtectedRoute allowedRoles={['admin']}><AdminWhatsApp /></ProtectedRoute>} />
        <Route path="/admin/popups" element={<ProtectedRoute allowedRoles={['admin']}><AdminPopups /></ProtectedRoute>} />

        {/* Finance Routes - accessible by both admin and finance roles */}
        <Route path="/finance" element={<ProtectedRoute allowedRoles={['finance', 'admin']}><FinanceDashboard /></ProtectedRoute>} />
        <Route path="/finance/structures" element={<ProtectedRoute allowedRoles={['finance', 'admin']}><AdminFeeStructures /></ProtectedRoute>} />
        <Route path="/finance/collect" element={<ProtectedRoute allowedRoles={['finance', 'admin']}><AdminFeeCollection /></ProtectedRoute>} />
        <Route path="/finance/reports" element={<ProtectedRoute allowedRoles={['finance', 'admin']}><AdminFeeReports /></ProtectedRoute>} />
        <Route path="/finance/students" element={<ProtectedRoute allowedRoles={['finance', 'admin']}><AdminStudents /></ProtectedRoute>} />

        {/* Teacher Routes */}
        <Route path="/teacher" element={<ProtectedRoute allowedRoles={['teacher']}><TeacherDashboard /></ProtectedRoute>} />
        <Route path="/teacher/attendance" element={<ProtectedRoute allowedRoles={['teacher']}><TeacherAttendance /></ProtectedRoute>} />
        <Route path="/teacher/tests" element={<ProtectedRoute allowedRoles={['teacher']}><TeacherTests /></ProtectedRoute>} />
        <Route path="/teacher/students" element={<ProtectedRoute allowedRoles={['teacher']}><TeacherStudents /></ProtectedRoute>} />
        <Route path="/teacher/online-exams" element={<ProtectedRoute allowedRoles={['teacher']}><TeacherOnlineExams /></ProtectedRoute>} />
        <Route path="/teacher/question-bank" element={<ProtectedRoute allowedRoles={['teacher']}><TeacherQuestionBank /></ProtectedRoute>} />
        <Route path="/teacher/lms" element={<ProtectedRoute allowedRoles={['teacher']}><TeacherLMS /></ProtectedRoute>} />
        <Route path="/teacher/mock-tests" element={<ProtectedRoute allowedRoles={['teacher']}><TeacherMockTests /></ProtectedRoute>} />
        <Route path="/teacher/timetable" element={<ProtectedRoute allowedRoles={['teacher']}><TeacherTimetable /></ProtectedRoute>} />

        {/* Student Routes */}
        <Route path="/student" element={<ProtectedRoute allowedRoles={['student']}><StudentDashboard /></ProtectedRoute>} />
        <Route path="/student/attendance" element={<ProtectedRoute allowedRoles={['student']}><StudentAttendance /></ProtectedRoute>} />
        <Route path="/student/results" element={<ProtectedRoute allowedRoles={['student']}><StudentResults /></ProtectedRoute>} />
        <Route path="/student/fees" element={<ProtectedRoute allowedRoles={['student']}><StudentFees /></ProtectedRoute>} />
        <Route path="/student/timetable" element={<ProtectedRoute allowedRoles={['student']}><StudentTimetable /></ProtectedRoute>} />
        <Route path="/student/profile" element={<ProtectedRoute allowedRoles={['student']}><StudentProfile /></ProtectedRoute>} />
        <Route path="/student/lms" element={<ProtectedRoute allowedRoles={['student']}><StudentLMS /></ProtectedRoute>} />
        <Route path="/student/online-exams" element={<ProtectedRoute allowedRoles={['student']}><StudentOnlineExams /></ProtectedRoute>} />
        <Route path="/student/online-exams/:examId/results" element={<ProtectedRoute allowedRoles={['student']}><StudentExamResults /></ProtectedRoute>} />
        <Route path="/student/mock-tests" element={<ProtectedRoute allowedRoles={['student']}><StudentMockTests /></ProtectedRoute>} />
        <Route path="/student/practice" element={<ProtectedRoute allowedRoles={['student']}><StudentPractice /></ProtectedRoute>} />
        <Route path="/student/forums" element={<ProtectedRoute allowedRoles={['student']}><StudentForums /></ProtectedRoute>} />

        {/* Parent Routes */}
        <Route path="/parent" element={<ProtectedRoute allowedRoles={['parent']}><ParentDashboard /></ProtectedRoute>} />
        <Route path="/parent/attendance" element={<ProtectedRoute allowedRoles={['parent']}><ParentAttendance /></ProtectedRoute>} />
        <Route path="/parent/performance" element={<ProtectedRoute allowedRoles={['parent']}><ParentPerformance /></ProtectedRoute>} />
        <Route path="/parent/fees" element={<ProtectedRoute allowedRoles={['parent']}><ParentFees /></ProtectedRoute>} />
        <Route path="/parent/timetable" element={<ProtectedRoute allowedRoles={['parent']}><ParentTimetable /></ProtectedRoute>} />

        {/* Payment Success */}
        <Route path="/payment-success" element={<ProtectedRoute allowedRoles={['student', 'parent']}><PaymentSuccess /></ProtectedRoute>} />

        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
    </ErrorBoundary>
  );
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <LanguageProvider>
      <TooltipProvider>
        <ThemeApplier />
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <AuthProvider>
            <AppRoutes />
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </LanguageProvider>
  </QueryClientProvider>
);

export default App;
