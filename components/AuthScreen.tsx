import React, { useEffect, useRef, useState } from 'react';
import { useApp } from '../contexts/AppContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { AlertCircle, Loader2 } from 'lucide-react';
import rabbitLogo from './logo/rabbitlogo.png';

const AuthScreen: React.FC = () => {
  const { login, loginWithGoogle, register } = useApp();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const googleButtonRef = useRef<HTMLDivElement | null>(null);

  const isLogin = mode === 'login';
  const googleClientId = (import.meta as any).env?.VITE_GOOGLE_CLIENT_ID as string | undefined;
  const googleEnvReady = Boolean(googleClientId);

  useEffect(() => {
    if (!googleClientId || !googleButtonRef.current) return;

    const loadAndRenderButton = () => {
      const google = (window as any).google;
      if (!google?.accounts?.id || !googleButtonRef.current) return;

      google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async (response: any) => {
          if (!response?.credential) {
            setError('Google authentication failed. Please try again.');
            return;
          }

          setError('');
          setBusy(true);
          try {
            await loginWithGoogle(response.credential);
          } catch (err: any) {
            setError(err.message || 'Google authentication failed');
          } finally {
            setBusy(false);
          }
        },
      });

      googleButtonRef.current.innerHTML = '';
      google.accounts.id.renderButton(googleButtonRef.current, {
        theme: 'outline',
        size: 'large',
        text: isLogin ? 'signin_with' : 'signup_with',
        shape: 'pill',
        width: 320,
      });
    };

    const existing = document.querySelector('script[data-google-gsi="true"]') as HTMLScriptElement | null;
    if (existing) {
      if ((window as any).google?.accounts?.id) {
        loadAndRenderButton();
      } else {
        existing.addEventListener('load', loadAndRenderButton, { once: true });
      }
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.dataset.googleGsi = 'true';
    script.onload = loadAndRenderButton;
    document.head.appendChild(script);
  }, [googleClientId, isLogin, loginWithGoogle]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (isLogin) {
        await login(email, password);
      } else {
        await register({ email, password, name, phone: phone || undefined });
      }
    } catch (err: any) {
      setError(err.message || 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-muted/40">
      <div className="w-full max-w-md mx-4">
        {/* Logo */}
        <div className="flex flex-col items-center mb-8">
          <div className="size-16 rounded-2xl flex items-center justify-center shadow-lg overflow-hidden">
            <img src={rabbitLogo} alt="Rabit" className="size-12 object-contain" />
          </div>
          <h2 className="mt-3 text-xl font-extrabold tracking-tight">Rabit</h2>
        </div>

        <Card className="rounded-3xl shadow-xl border-0">
          <CardHeader className="text-center pb-0">
            <CardTitle className="text-2xl font-bold">
              {isLogin ? 'Welcome back' : 'Create account'}
            </CardTitle>
            <CardDescription>
              {isLogin
                ? 'Sign in to continue to Rabit'
                : 'Sign up to start chatting on Rabit'}
            </CardDescription>
          </CardHeader>

          <CardContent>
            {error && (
              <Alert variant="destructive" className="mb-6 rounded-xl">
                <AlertCircle className="size-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {!isLogin && (
                <div className="space-y-1.5">
                  <Label htmlFor="name" className="text-xs text-muted-foreground">
                    Full Name
                  </Label>
                  <Input
                    id="name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="h-11 rounded-xl bg-muted/50 border-border"

                    required={!isLogin}
                    minLength={2}
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="email" className="text-xs text-muted-foreground">
                  Email
                </Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-11 rounded-xl bg-muted/50 border-border"
                  placeholder="you@example.com"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="password" className="text-xs text-muted-foreground">
                  Password
                </Label>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-11 rounded-xl bg-muted/50 border-border"
                  placeholder="••••••••"
                  required
                  minLength={8}
                />
                {!isLogin && (
                  <p className="text-[10px] text-muted-foreground mt-1">
                    Min 8 chars, with uppercase, lowercase, and number
                  </p>
                )}
              </div>

              {!isLogin && (
                <div className="space-y-1.5">
                  <Label htmlFor="phone" className="text-xs text-muted-foreground">
                    Phone (optional)
                  </Label>
                  <Input
                    id="phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="h-11 rounded-xl bg-muted/50 border-border"
                    placeholder="+968 71234567"
                  />
                </div>
              )}

              <Button
                type="submit"
                disabled={busy}
                className="w-full h-11 rounded-xl font-semibold mt-2"
              >
                {busy ? (
                  <span className="flex items-center gap-2">
                    <Loader2 className="size-4 animate-spin" />
                    {isLogin ? 'Signing in…' : 'Creating account…'}
                  </span>
                ) : isLogin ? (
                  'Sign in'
                ) : (
                  'Create account'
                )}
              </Button>

              {googleClientId ? (
                <>
                  <div className="relative py-2">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-border/60" />
                    </div>
                    <div className="relative flex justify-center text-[11px] uppercase tracking-wide">
                      <span className="bg-card px-2 text-muted-foreground">or continue with</span>
                    </div>
                  </div>
                  <div className="flex justify-center">
                    <div ref={googleButtonRef} className="min-h-10" />
                  </div>
                </>
              ) : (
                <div className="rounded-xl border border-dashed border-border/70 px-3 py-3 text-center text-xs text-muted-foreground">
                  Google sign-in is not configured in the frontend env.
                </div>
              )}
            </form>

            <div className="mt-6 text-center">
              <Button
                variant="link"
                onClick={() => {
                  setMode(isLogin ? 'register' : 'login');
                  setError('');
                }}
                className="text-sm text-muted-foreground hover:text-foreground"
              >
                {isLogin ? "Don't have an account? " : 'Already have an account? '}
                <span className="font-semibold text-foreground">
                  {isLogin ? 'Sign up' : 'Sign in'}
                </span>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default AuthScreen;
