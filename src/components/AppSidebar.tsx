import {
  LayoutDashboard, Users, BookOpen, GraduationCap,
  CalendarCheck, FileText, ClipboardList, LogOut, Settings,
  PhoneCall, DoorOpen, Clock, UserCheck, CalendarDays,
  IndianRupee, BarChart3, User, Megaphone, Monitor, Library, MessageSquare, FlaskConical
} from 'lucide-react';
import logo from '@/assets/logo.png';
import { NavLink } from '@/components/NavLink';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useInstituteSettings } from '@/hooks/useInstituteSettings';
import { LanguageToggle } from '@/components/LanguageToggle';
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent,
  SidebarGroupLabel, SidebarMenu, SidebarMenuButton, SidebarMenuItem,
  SidebarFooter, SidebarHeader,
} from '@/components/ui/sidebar';
import { Button } from '@/components/ui/button';

export function AppSidebar() {
  const { role, signOut, profile } = useAuth();
  const { t, language } = useLanguage();
  const { settings } = useInstituteSettings();
  const instituteName = settings?.name || t('app.name');
  const logoUrl = settings?.logo_url;

  const adminItems = [
    { title: t('nav.dashboard'), url: '/admin', icon: LayoutDashboard },
    { title: t('nav.leads'), url: '/admin/leads', icon: PhoneCall },
    { title: t('nav.students'), url: '/admin/students', icon: Users },
    { title: t('nav.batches'), url: '/admin/batches', icon: BookOpen },
    { title: t('nav.teachers'), url: '/admin/teachers', icon: GraduationCap },
    { title: t('nav.courses'), url: '/admin/courses', icon: ClipboardList },
    { title: t('nav.subjects'), url: '/admin/subjects', icon: BookOpen },
    { title: t('nav.attendance'), url: '/admin/attendance', icon: CalendarCheck },
    { title: t('nav.tests'), url: '/admin/tests', icon: FileText },
    { title: t('nav.rooms'), url: '/admin/rooms', icon: DoorOpen },
    { title: t('nav.timetable'), url: '/admin/timetable', icon: Clock },
    { title: t('nav.parents'), url: '/admin/parents', icon: UserCheck },
    { title: t('nav.holidays'), url: '/admin/holidays', icon: CalendarDays },
    { title: language === 'hi' ? 'फाइनेंस' : 'Finance', url: '/finance', icon: IndianRupee },
    { title: t('nav.announcements'), url: '/admin/announcements', icon: Megaphone },
    { title: 'WhatsApp Reports', url: '/admin/whatsapp', icon: MessageSquare },
    { title: 'Marketing Popups', url: '/admin/popups', icon: Megaphone },
    { title: t('nav.settings'), url: '/admin/settings', icon: Settings },
  ];

  const financeItems = [
    { title: t('nav.dashboard'), url: '/finance', icon: LayoutDashboard },
    { title: t('nav.feeStructures'), url: '/finance/structures', icon: IndianRupee },
    { title: t('nav.feeCollection'), url: '/finance/collect', icon: IndianRupee },
    { title: t('nav.feeReports'), url: '/finance/reports', icon: BarChart3 },
    { title: t('nav.students'), url: '/finance/students', icon: Users },
  ];

  const teacherItems = [
    { title: t('nav.dashboard'), url: '/teacher', icon: LayoutDashboard },
    { title: 'LMS Content', url: '/teacher/lms', icon: BookOpen },
    { title: t('nav.attendance'), url: '/teacher/attendance', icon: CalendarCheck },
    { title: t('nav.tests'), url: '/teacher/tests', icon: FileText },
    { title: 'Online Exams', url: '/teacher/online-exams', icon: Monitor },
    { title: 'Mock Tests', url: '/teacher/mock-tests', icon: FlaskConical },
    { title: 'Question Bank', url: '/teacher/question-bank', icon: Library },
    { title: t('nav.timetable'), url: '/teacher/timetable', icon: Clock },
    { title: t('nav.students'), url: '/teacher/students', icon: Users },
  ];

  const studentItems = [
    { title: t('nav.dashboard'), url: '/student', icon: LayoutDashboard },
    { title: 'My Learning', url: '/student/lms', icon: BookOpen },
    { title: t('nav.timetable'), url: '/student/timetable', icon: Clock },
    { title: t('nav.attendance'), url: '/student/attendance', icon: CalendarCheck },
    { title: t('nav.results'), url: '/student/results', icon: FileText },
    { title: 'Online Exams', url: '/student/online-exams', icon: Monitor },
    { title: 'Mock Tests', url: '/student/mock-tests', icon: FlaskConical },
    { title: 'Practice', url: '/student/practice', icon: GraduationCap },
    { title: 'Forums', url: '/student/forums', icon: MessageSquare },
    { title: t('nav.fees'), url: '/student/fees', icon: IndianRupee },
    { title: t('studentPortal.profile'), url: '/student/profile', icon: User },
  ];

  const parentItems = [
    { title: t('nav.dashboard'), url: '/parent', icon: LayoutDashboard },
    { title: t('nav.attendance'), url: '/parent/attendance', icon: CalendarCheck },
    { title: language === 'hi' ? 'प्रदर्शन' : 'Performance', url: '/parent/performance', icon: BarChart3 },
    { title: t('nav.timetable'), url: '/parent/timetable', icon: Clock },
    { title: t('nav.fees'), url: '/parent/fees', icon: IndianRupee },
  ];

  const items = role === 'admin' ? adminItems
    : role === 'finance' ? financeItems
    : role === 'teacher' ? teacherItems
    : role === 'student' ? studentItems
    : role === 'parent' ? parentItems
    : [];

  // Detect if admin is currently on finance pages to show back link
  const isAdminOnFinance = role === 'admin' && typeof window !== 'undefined' && window.location.pathname.startsWith('/finance');
  const baseUrl = role === 'admin' ? '/admin' : role === 'finance' ? '/finance' : role === 'teacher' ? '/teacher' : role === 'parent' ? '/parent' : '/student';

  return (
    <Sidebar className="border-r border-sidebar-border">
      <SidebarHeader className="p-4 border-b border-sidebar-border">
        <div className="flex items-center gap-2">
          <img src={logoUrl || logo} alt={instituteName} className="h-10 w-10 object-contain rounded-lg" />
          <div className="flex-1 min-w-0">
            <h2 className="text-sm font-bold truncate text-sidebar-foreground">{instituteName}</h2>
            <p className="text-xs text-muted-foreground truncate">{t(`role.${role}`)}</p>
          </div>
          <LanguageToggle />
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>{t('nav.dashboard')}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {items.map((item) => (
                <SidebarMenuItem key={item.url}>
                  <SidebarMenuButton asChild>
                    <NavLink to={item.url} end={item.url === baseUrl} className="hover:bg-sidebar-accent" activeClassName="bg-sidebar-accent text-sidebar-primary font-medium">
                      <item.icon className="mr-2 h-4 w-4" />
                      <span>{item.title}</span>
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="p-4 border-t border-sidebar-border">
        <div className="flex items-center gap-2 mb-3">
          <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary">
            {profile?.full_name?.charAt(0)?.toUpperCase() || '?'}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">{profile?.full_name || ''}</p>
            <p className="text-xs text-muted-foreground truncate">{profile?.email || ''}</p>
          </div>
        </div>
        <Button variant="ghost" size="sm" className="w-full justify-start gap-2" onClick={signOut}>
          <LogOut className="h-4 w-4" />
          {t('auth.logout')}
        </Button>
      </SidebarFooter>
    </Sidebar>
  );
}
