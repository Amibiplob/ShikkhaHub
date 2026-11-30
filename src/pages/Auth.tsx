import { useState, useEffect } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { supabase, legacyRecovery } from "@/integrations/supabase/client";
import { useAuth } from "@/features/auth/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { GraduationCap, Loader2, ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { useGoogleProvider } from "@/features/auth/useGoogleProvider";
import { rememberAuthReturn, signInDestination } from "@/features/auth/workspaces";
import Header from "@/components/layout/Header";

const Auth = () => {
  const { user, roles, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const googleProvider = useGoogleProvider();
  const [googleLoading, setGoogleLoading] = useState(false);
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [tab, setTab] = useState(searchParams.get("tab") === "signup" ? "signup" : "signin");
  const [loading, setLoading] = useState(false);
  const [showForgotPassword, setShowForgotPassword] = useState(false);

  // Sign-in fields
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // Sign-up fields
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [wantsTeacher, setWantsTeacher] = useState(searchParams.get("role") === "teacher");
  const destination = signInDestination(location.state?.from, roles);

  // Forgot password
  const [resetEmail, setResetEmail] = useState("");

  useEffect(() => {
    // An already-issued implicit recovery link uses an implicit SDK for that
    // document only. Reload this entry before starting any new PKCE auth flow.
    if (legacyRecovery) { window.location.reload(); return; }
    if (user && !authLoading) navigate(destination, { replace: true });
  }, [user, authLoading, navigate, destination]);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) toast.error(error.message);
    // AuthContext resolves roles before the effect chooses the workspace.
    setLoading(false);
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { data, error } = await supabase.auth.signUp({
      email: signupEmail,
      password: signupPassword,
      options: {
        data: { full_name: fullName.trim(), wants_teacher: wantsTeacher },
        emailRedirectTo: window.location.origin,
      },
    });
    if (error) {
      toast.error(error.message);
    } else if (data.user) {
      // The database trigger assigns student access and records teacher requests,
      // including when email confirmation means signup has no session yet.
      toast.success(
        wantsTeacher
          ? "Account created! Check your email to confirm. Your teacher request will be reviewed by an admin."
          : "Account created! Check your email to confirm."
      );
      setTab("signin");
    }
    setLoading(false);
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(resetEmail, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) {
      toast.error(error.message);
    } else {
      toast.success("Password reset email sent! Check your inbox.");
      setShowForgotPassword(false);
    }
    setLoading(false);
  };

  useEffect(() => {
    const reset = () => setGoogleLoading(false);
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  const handleGoogleSignIn = async () => {
    if (legacyRecovery || googleProvider !== "enabled" || googleLoading) return;
    setGoogleLoading(true);
    rememberAuthReturn(location.state?.from);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${window.location.origin}/auth/callback` },
      });
      if (error) throw error;
    } catch {
      toast.error("Could not start Google sign-in. Try again or use email and password.");
    } finally { setGoogleLoading(false); }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main id="main-content" tabIndex={-1} className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-md">
          <div className="mb-8 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-primary">
              <GraduationCap className="h-6 w-6 text-primary-foreground" />
            </div>
            <h1 className="text-2xl font-bold">Welcome to ShikkhaHub</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {showForgotPassword ? "Reset your password" : "Sign in or create an account to get started"}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card p-6">
            {showForgotPassword ? (
              <div>
                <button
                  onClick={() => setShowForgotPassword(false)}
                  className="mb-4 flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Back to sign in
                </button>
                <form onSubmit={handleForgotPassword} className="space-y-4">
                  <div>
                    <Label htmlFor="resetEmail">Email</Label>
                    <Input
                      id="resetEmail"
                      type="email"
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      required
                      placeholder="Enter your email address"
                    />
                  </div>
                  <Button type="submit" className="w-full bg-gradient-primary text-primary-foreground hover:opacity-90" disabled={loading}>
                    {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Send Reset Link
                  </Button>
                </form>
              </div>
            ) : (
              <>
                <Tabs value={tab} onValueChange={setTab}>
                  <TabsList className="grid w-full grid-cols-2 mb-6">
                    <TabsTrigger value="signin">Sign In</TabsTrigger>
                    <TabsTrigger value="signup">Sign Up</TabsTrigger>
                  </TabsList>

                  <TabsContent value="signin">
                    <form onSubmit={handleSignIn} className="space-y-4">
                      <div>
                        <Label htmlFor="email">Email</Label>
                        <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
                      </div>
                      <div>
                        <div className="flex items-center justify-between">
                          <Label htmlFor="password">Password</Label>
                          <button
                            type="button"
                            onClick={() => setShowForgotPassword(true)}
                            className="text-xs text-primary hover:underline"
                          >
                            Forgot password?
                          </button>
                        </div>
                        <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
                      </div>
                      <Button type="submit" className="w-full bg-gradient-primary text-primary-foreground hover:opacity-90" disabled={loading}>
                        {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Sign In
                      </Button>
                    </form>
                  </TabsContent>

                  <TabsContent value="signup">
                    <form onSubmit={handleSignUp} className="space-y-4">
                      <div>
                        <Label htmlFor="fullName">Full Name</Label>
                        <Input id="fullName" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
                      </div>
                      <div>
                        <Label htmlFor="signupEmail">Email</Label>
                        <Input id="signupEmail" type="email" value={signupEmail} onChange={(e) => setSignupEmail(e.target.value)} required />
                      </div>
                      <div>
                        <Label htmlFor="signupPassword">Password</Label>
                        <Input id="signupPassword" type="password" value={signupPassword} onChange={(e) => setSignupPassword(e.target.value)} required minLength={6} />
                      </div>
                      <div>
                        <div className="flex items-start gap-2.5 rounded-lg border border-border bg-background/50 p-3">
                          <Checkbox
                            id="teacherRequest"
                            checked={wantsTeacher}
                            onCheckedChange={(checked) => setWantsTeacher(checked === true)}
                            className="mt-0.5 w-6 rounded"
                          />
                          <div>
                            <Label htmlFor="teacherRequest" className="cursor-pointer font-normal">
                              I want to be a teacher
                            </Label>
                            <p className="text-xs text-muted-foreground">
                              You start as a student; an admin approves teacher access.
                            </p>
                          </div>
                        </div>
                      </div>
                      <Button type="submit" className="w-full bg-gradient-primary text-primary-foreground hover:opacity-90" disabled={loading}>
                        {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Create Account
                      </Button>
                    </form>
                  </TabsContent>
                </Tabs>

                <div className="relative my-6">
                  <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-border" /></div>
                  <div className="relative flex justify-center text-xs text-muted-foreground">
                    <span className="bg-card px-2">or continue with</span>
                  </div>
                </div>

                <Button variant="outline" className="w-full" onClick={handleGoogleSignIn} disabled={googleProvider !== "enabled" || googleLoading || loading}>
                  <svg className="mr-2 h-4 w-4" viewBox="0 0 24 24"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg>
                  {googleLoading ? "Opening Google…" : "Google"}
                </Button>
                {googleProvider !== "enabled" && <p role="status" className="mt-2 text-center text-xs text-muted-foreground">{googleProvider === "checking" ? "Checking Google sign-in…" : "Google sign-in is unavailable. Use email and password."}</p>}
                <p className="mt-3 text-xs text-muted-foreground">Use the same verified email as your existing account. Supabase links eligible identities; different email accounts are kept separate. If sign-in fails, use your existing method or contact support.</p>
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};

export default Auth;
