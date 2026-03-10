import { SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';
import { AppSidebar } from '@/components/AppSidebar';
import { NotificationBell } from '@/components/NotificationBell';
import { AIAssistant } from '@/components/AIAssistant';
import { useAuth } from '@/contexts/AuthContext';

export function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { role } = useAuth();
  return (
    <SidebarProvider>
        <div className="min-h-screen flex w-full overflow-x-hidden">
        <AppSidebar />
        <main className="flex-1 flex flex-col min-w-0">
          <header className="h-14 flex items-center justify-between border-b px-4 bg-background shrink-0">
            <SidebarTrigger />
            <NotificationBell />
          </header>
          <div className="flex-1 p-3 sm:p-4 md:p-6 overflow-y-auto overflow-x-hidden">
            {children}
          </div>
        </main>
        {role === 'admin' && <AIAssistant />}
      </div>
    </SidebarProvider>
  );
}
