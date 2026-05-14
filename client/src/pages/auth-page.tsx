import { useEffect } from "react";
import { useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Sparkles } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

async function postAuthDestination(): Promise<string> {
  try {
    const res = await fetch("/api/budget/categories", { credentials: "include" });
    if (!res.ok) return "/dashboard";
    const cats = (await res.json()) as unknown;
    return Array.isArray(cats) && cats.length === 0 ? "/builder" : "/dashboard";
  } catch {
    return "/dashboard";
  }
}

const authSchema = z.object({
  username: z.string().min(3, "Username must be at least 3 characters"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

const registerSchema = authSchema.extend({
  yourFirstName: z.string().optional(),
  yourLastName: z.string().optional(),
  partnerFirstName: z.string().optional(),
  partnerLastName: z.string().optional(),
});

type AuthForm = z.infer<typeof authSchema>;
type RegisterForm = z.infer<typeof registerSchema>;

export function LoginForm() {
  const { loginMutation } = useAuth();
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<AuthForm>({ resolver: zodResolver(authSchema) });

  const onSubmit = (data: AuthForm) => {
    loginMutation.mutate(data, {
      onSuccess: async () => {
        const dest = await postAuthDestination();
        setLocation(dest);
      },
      onError: (err) =>
        toast({ title: "Login failed", description: err.message, variant: "destructive" }),
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Welcome back</CardTitle>
        <CardDescription>Sign in to your Unveil account</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1">
            <Label htmlFor="login-username">Username</Label>
            <Input id="login-username" {...register("username")} autoComplete="username" />
            {errors.username && (
              <p className="text-xs text-destructive">{errors.username.message}</p>
            )}
          </div>
          <div className="space-y-1">
            <Label htmlFor="login-password">Password</Label>
            <Input
              id="login-password"
              type="password"
              {...register("password")}
              autoComplete="current-password"
            />
            {errors.password && (
              <p className="text-xs text-destructive">{errors.password.message}</p>
            )}
          </div>
          <Button type="submit" className="w-full" disabled={loginMutation.isPending}>
            {loginMutation.isPending ? "Signing in…" : "Sign in"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

const DEV_REGISTER_DEFAULTS: RegisterForm = {
  yourFirstName: "Alex",
  yourLastName: "Rivera",
  partnerFirstName: "Jordan",
  partnerLastName: "Kim",
  username: "testuser",
  password: "testtest",
};

export function RegisterForm() {
  const { registerMutation } = useAuth();
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: import.meta.env.DEV ? DEV_REGISTER_DEFAULTS : undefined,
  });

  const onSubmit = (data: RegisterForm) => {
    const yourName = [data.yourFirstName, data.yourLastName].filter(Boolean).join(" ");
    const partnerName = [data.partnerFirstName, data.partnerLastName].filter(Boolean).join(" ");
    registerMutation.mutate(
      { username: data.username, password: data.password, yourName, partnerName },
      {
        onSuccess: () => setLocation("/builder"),
        onError: (err) =>
          toast({ title: "Registration failed", description: err.message, variant: "destructive" }),
      }
    );
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Create account</CardTitle>
        <CardDescription>Start planning your perfect wedding</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Your name</p>
          <div className="grid grid-cols-2 gap-3 -mt-2">
            <div className="space-y-1">
              <Label htmlFor="reg-your-first-name">First name</Label>
              <Input id="reg-your-first-name" {...register("yourFirstName")} placeholder="e.g. Alex" />
            </div>
            <div className="space-y-1">
              <Label htmlFor="reg-your-last-name">Last name</Label>
              <Input id="reg-your-last-name" {...register("yourLastName")} placeholder="e.g. Rivera" />
            </div>
          </div>
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Partner's name</p>
          <div className="grid grid-cols-2 gap-3 -mt-2">
            <div className="space-y-1">
              <Label htmlFor="reg-partner-first-name">First name</Label>
              <Input id="reg-partner-first-name" {...register("partnerFirstName")} placeholder="e.g. Jordan" />
            </div>
            <div className="space-y-1">
              <Label htmlFor="reg-partner-last-name">Last name</Label>
              <Input id="reg-partner-last-name" {...register("partnerLastName")} placeholder="e.g. Kim" />
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="reg-username">Username</Label>
            <Input id="reg-username" {...register("username")} autoComplete="username" />
            {errors.username && (
              <p className="text-xs text-destructive">{errors.username.message}</p>
            )}
          </div>
          <div className="space-y-1">
            <Label htmlFor="reg-password">Password</Label>
            <Input
              id="reg-password"
              type="password"
              {...register("password")}
              autoComplete="new-password"
            />
            {errors.password && (
              <p className="text-xs text-destructive">{errors.password.message}</p>
            )}
          </div>
          <Button type="submit" className="w-full" disabled={registerMutation.isPending}>
            {registerMutation.isPending ? "Creating account…" : "Create account"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export default function AuthPage() {
  const { user, isLoading } = useAuth();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (isLoading || !user) return;
    let cancelled = false;
    postAuthDestination().then((dest) => {
      if (!cancelled) setLocation(dest);
    });
    return () => {
      cancelled = true;
    };
  }, [user, isLoading, setLocation]);

  if (isLoading || user) return null;

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-md">
        <div className="flex items-center justify-center gap-2 mb-8">
          <Sparkles className="w-6 h-6 text-accent" />
          <span style={{ fontFamily: "'Marcellus', Georgia, serif", fontSize: "2rem" }} className="text-blue">
            Unveil
          </span>
        </div>
        <Tabs defaultValue="login">
          <TabsList className="w-full mb-2">
            <TabsTrigger value="login" className="flex-1">
              Login
            </TabsTrigger>
            <TabsTrigger value="register" className="flex-1">
              Register
            </TabsTrigger>
          </TabsList>
          <TabsContent value="login">
            <LoginForm />
          </TabsContent>
          <TabsContent value="register">
            <RegisterForm />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
