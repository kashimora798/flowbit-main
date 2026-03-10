import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useInstituteSettings } from '@/hooks/useInstituteSettings';
import { LanguageToggle } from '@/components/LanguageToggle';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { GraduationCap, Phone, Mail } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

export default function Auth() {
  const { user, role, loading } = useAuth();
  const { t } = useLanguage();
  const { toast } = useToast();
  const { settings } = useInstituteSettings();
  const [isForgot, setIsForgot] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { signIn, resetPassword } = useAuth();

  if (loading) return <div className="min-h-screen flex items-center justify-center"><p>{t('common.loading')}</p></div>;
  if (user && role) return <Navigate to={`/${role}`} replace />;
  if (user && !role) return <div className="min-h-screen flex items-center justify-center"><p>{t('common.loading')}</p></div>;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (isForgot) {
        await resetPassword(email);
        toast({ title: t('auth.resetSent') });
        setIsForgot(false);
      } else {
        await signIn(email, password);
      }
    } catch (err: any) {
      toast({ title: t('common.error'), description: err.message, variant: 'destructive' });
    } finally {
      setSubmitting(false);
    }
  };

  const instituteName = settings?.name || t('app.name');
  const logoUrl = settings?.logo_url;

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/30 p-4">
      <div className="absolute top-4 right-4">
        <LanguageToggle />
      </div>
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          {logoUrl ? (
            <img src={logoUrl} alt={instituteName} className="mx-auto h-16 w-16 object-contain mb-2 rounded-xl" />
          ) : (
            <div className="mx-auto h-12 w-12 rounded-xl bg-primary flex items-center justify-center mb-2">
              <GraduationCap className="h-7 w-7 text-primary-foreground" />
            </div>
          )}
          <CardTitle className="text-2xl">{instituteName}</CardTitle>
          <CardDescription>
            {isForgot ? t('auth.resetPassword') : t('auth.loginSubtitle')}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label>{t('auth.email')}</Label>
              <Input type="email" value={email} onChange={e => setEmail(e.target.value)} required />
            </div>
            {!isForgot && (
              <div className="space-y-2">
                <Label>{t('auth.password')}</Label>
                <Input type="password" value={password} onChange={e => setPassword(e.target.value)} required minLength={6} />
              </div>
            )}
            <Button type="submit" className="w-full" disabled={submitting}>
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
          
          {/* Contact info for new users */}
          <div className="mt-6 pt-4 border-t border-border">
            <p className="text-sm text-muted-foreground text-center mb-3">
              {t('auth.noAccountMessage')}
            </p>
            <div className="space-y-2 text-sm">
              <div className="flex items-center gap-2 justify-center text-muted-foreground">
                <Mail className="h-4 w-4" />
                <span>{t('auth.contactAdmin')}</span>
              </div>
              <div className="flex items-center gap-2 justify-center text-muted-foreground">
                <Phone className="h-4 w-4" />
                <span>{t('auth.contactDeveloper')}</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
