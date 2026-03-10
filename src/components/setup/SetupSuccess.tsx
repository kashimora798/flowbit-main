import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';
import { PartyPopper, LayoutDashboard, BookOpen, Users, GraduationCap } from 'lucide-react';

export default function SetupSuccess() {
  const navigate = useNavigate();
  const [showConfetti, setShowConfetti] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => setShowConfetti(false), 4000);
    return () => clearTimeout(t);
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 flex items-center justify-center p-4">
      <div className="max-w-lg w-full text-center space-y-8">
        {/* Confetti effect via CSS */}
        {showConfetti && (
          <div className="fixed inset-0 pointer-events-none overflow-hidden z-50">
            {Array.from({ length: 30 }).map((_, i) => (
              <div
                key={i}
                className="absolute w-2 h-2 rounded-full animate-bounce"
                style={{
                  left: `${Math.random() * 100}%`,
                  top: `-${Math.random() * 20}%`,
                  backgroundColor: ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899'][i % 6],
                  animationDelay: `${Math.random() * 2}s`,
                  animationDuration: `${2 + Math.random() * 3}s`,
                }}
              />
            ))}
          </div>
        )}

        <div className="animate-in zoom-in duration-500">
          <PartyPopper className="h-16 w-16 text-primary mx-auto mb-4" />
          <h1 className="text-3xl font-bold text-foreground">Congratulations! 🎉</h1>
          <p className="text-muted-foreground mt-2">Your institute is now set up and ready to go!</p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {[
            { icon: LayoutDashboard, label: 'Dashboard', path: '/admin' },
            { icon: Users, label: 'Add Students', path: '/admin/students' },
            { icon: GraduationCap, label: 'Add Teachers', path: '/admin/teachers' },
            { icon: BookOpen, label: 'Add Courses', path: '/admin/courses' },
          ].map(item => (
            <button
              key={item.path}
              onClick={() => navigate(item.path)}
              className="flex flex-col items-center gap-2 p-4 rounded-xl border bg-white hover:shadow-md transition-all hover:border-primary/30"
            >
              <item.icon className="h-6 w-6 text-primary" />
              <span className="text-sm font-medium">{item.label}</span>
            </button>
          ))}
        </div>

        <Button size="lg" className="w-full" onClick={() => window.location.href = '/admin'}>
          Go to Dashboard →
        </Button>
      </div>
    </div>
  );
}
