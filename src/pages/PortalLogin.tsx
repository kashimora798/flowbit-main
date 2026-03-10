import { useState, useRef } from 'react';
import { Navigate, Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useInstituteSettings } from '@/hooks/useInstituteSettings';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Shield, IndianRupee, GraduationCap, BookOpen, ArrowLeft, Users, AlertTriangle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

type PortalType = 'admin' | 'finance' | 'teacher' | 'student' | 'parent';

const portalConfig: Record<PortalType, { icon: any; label: string; labelHi: string; accent: string; bg: string }> = {
  admin: { icon: Shield, label: 'Admin Portal', labelHi: 'एडमिन पोर्टल', accent: 'text-red-600', bg: 'bg-red-600' },
  finance: { icon: IndianRupee, label: 'Finance Portal', labelHi: 'फाइनेंस पोर्टल', accent: 'text-amber-600', bg: 'bg-amber-600' },
  teacher: { icon: GraduationCap, label: 'Teacher Portal', labelHi: 'शिक्षक पोर्टल', accent: 'text-blue-600', bg: 'bg-blue-600' },
  student: { icon: BookOpen, label: 'Student Portal', labelHi: 'छात्र पोर्टल', accent: 'text-primary', bg: 'bg-primary' },
  parent: { icon: Users, label: 'Parent Portal', labelHi: 'अभिभावक पोर्टल', accent: 'text-green-600', bg: 'bg-green-600' },
};

export default function PortalLogin({ portalType }: { portalType: PortalType }) {
  const { user, role, loading, signIn, signOut, resetPassword } = useAuth();
  const { t, language } = useLanguage();
  const { toast } = useToast();
  const { settings } = useInstituteSettings();
  const [isForgot, setIsForgot] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const failCountRef = useRef(0);
  const [rateLimited, setRateLimited] = useState(false);

  const config = portalConfig[portalType];
  const Icon = config.icon;
  const instituteName = settings?.name || t('app.name');
  const logoUrl = settings?.logo_url;

  if (loading) return <div className="min-h-screen flex items-center justify-center"><p>{t('common.loading')}</p></div>;

  // Define which roles can access which portals
  const portalAccessMap: Record<PortalType, string[]> = {
    admin: ['admin'],
    finance: ['finance', 'admin'],
    teacher: ['teacher'],
    student: ['student'],
    parent: ['parent'],
  };

  // If logged in with a role that can access this portal, redirect to dashboard
  if (user && role && portalAccessMap[portalType]?.includes(role)) {
    const redirectPath = portalType === 'finance' ? '/finance' : `/${role}`;
    return <Navigate to={redirectPath} replace />;
  }

  // If logged in with wrong role, show mismatch
  if (user && role && !portalAccessMap[portalType]?.includes(role)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-muted/30 p-4">
        <Card className="w-full max-w-md text-center">
          <CardHeader>
            <CardTitle className="text-destructive">{language === 'hi' ? 'अनधिकृत' : 'Unauthorized'}</CardTitle>
            <CardDescription>
              {language === 'hi'
                ? `आपकी भूमिका "${t(`role.${role}`)}" है। इस पोर्टल तक पहुँच नहीं है।`
                : `Your role is "${t(`role.${role}`)}". You don't have access to this portal.`}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button onClick={() => signOut()} variant="outline" className="w-full">
              {t('auth.logout')}
            </Button>
            <Link to="/">
              <Button variant="ghost" className="w-full gap-2">
                <ArrowLeft className="h-4 w-4" />
                {language === 'hi' ? 'होम पर जाएं' : 'Go to Home'}
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const validateForm = () => {
    const errors: { email?: string; password?: string } = {};
    if (!email.trim()) errors.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) && !email.includes('@')) errors.email = 'Invalid email format';
    if (!isForgot && password.length < 6) errors.password = 'Password must be at least 6 characters';
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;
    if (rateLimited) return;
    setSubmitting(true);
    try {
      if (isForgot) {
        await resetPassword(email.trim());
        toast({ title: t('auth.resetSent') });
        setIsForgot(false);
      } else {
        await signIn(email.trim(), password);
        failCountRef.current = 0;
      }
    } catch (err: any) {
      failCountRef.current++;
      if (failCountRef.current >= 5) {
        setRateLimited(true);
        setTimeout(() => { setRateLimited(false); failCountRef.current = 0; }, 60000);
      }
      toast({ title: t('common.error'), description: err.message, variant: 'destructive' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/30 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <Link to="/" className="flex items-center gap-2 justify-center mb-4">
            {logoUrl ? (
              <img src={logoUrl} alt={instituteName} className="h-16 w-16 object-contain rounded-xl" />
            ) : (
              <div className="h-16 w-16 rounded-xl bg-primary flex items-center justify-center">
                <GraduationCap className="h-9 w-9 text-primary-foreground" />
              </div>
            )}
            <span className="text-lg font-extrabold tracking-tight text-foreground">
              {instituteName}
            </span>
          </Link>
          <div className={`mx-auto h-14 w-14 rounded-2xl ${config.bg} flex items-center justify-center mb-2`}>
            <Icon className="h-8 w-8 text-white" />
          </div>
          <CardTitle className="text-2xl">{language === 'hi' ? config.labelHi : config.label}</CardTitle>
          <CardDescription>
            {isForgot ? t('auth.resetPassword') : t('auth.loginSubtitle')}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {rateLimited && (
              <div className="flex items-center gap-2 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                {language === 'hi' ? 'बहुत अधिक प्रयास। कृपया 1 मिनट प्रतीक्षा करें।' : 'Too many attempts. Please wait 1 minute.'}
              </div>
            )}
            <div className="space-y-2">
              <Label>{t('auth.email')}</Label>
              <Input type="email" value={email} onChange={e => { setEmail(e.target.value); setFieldErrors(p => ({ ...p, email: undefined })); }} required />
              {fieldErrors.email && <p className="text-xs text-destructive">{fieldErrors.email}</p>}
            </div>
            {!isForgot && (
              <div className="space-y-2">
                <Label>{t('auth.password')}</Label>
                <Input type="password" value={password} onChange={e => { setPassword(e.target.value); setFieldErrors(p => ({ ...p, password: undefined })); }} required minLength={6} />
                {fieldErrors.password && <p className="text-xs text-destructive">{fieldErrors.password}</p>}
              </div>
            )}
            <Button type="submit" className="w-full" disabled={submitting || rateLimited}>
              {submitting ? t('common.loading') : isForgot ? t('auth.resetPassword') : t('auth.login')}
            </Button>
          </form>
          <div className="mt-4 text-center text-sm space-y-3">
            {!isForgot && (
              <button onClick={() => setIsForgot(true)} className="text-primary hover:underline block mx-auto">
                {t('auth.forgotPassword')}
              </button>
            )}
            {isForgot && (
              <button onClick={() => setIsForgot(false)} className="text-muted-foreground hover:text-foreground">
                {t('auth.backToLogin')}
              </button>
            )}
          </div>
          <div className="mt-6 pt-4 border-t border-border text-center">
            <Link to="/" className="text-sm text-muted-foreground hover:text-primary inline-flex items-center gap-1">
              <ArrowLeft className="h-3 w-3" />
              {language === 'hi' ? 'होम पर वापस जाएं' : 'Back to Home'}
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
