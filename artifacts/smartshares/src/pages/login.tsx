import React from "react";
import { Link, useLocation } from "wouter";
import { motion } from "framer-motion";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useLogin } from "@workspace/api-client-react";
import { useAuth } from "@/lib/auth-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Loader2 } from "lucide-react";

const loginSchema = z.object({
  identifier: z.string().min(3, "Please enter email or phone number"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

type LoginForm = z.infer<typeof loginSchema>;

export default function Login() {
  const [, setLocation] = useLocation();
  const { login } = useAuth();
  const { toast } = useToast();
  const loginMutation = useLogin();

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema)
  });

  const onSubmit = async (data: LoginForm) => {
    try {
      const result = await loginMutation.mutateAsync({ data });
      login(result.token, result.user);
      toast({ title: "Welcome back!", description: "Successfully logged in." });
      setLocation("/dashboard");
    } catch (error: any) {
      toast({ 
        title: "Login Failed", 
        description: error.message || "Invalid credentials. Please try again.",
        variant: "destructive"
      });
    }
  };

  return (
    <div className="min-h-screen flex relative overflow-hidden bg-background">
      <div className="absolute inset-0 z-0">
        <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-primary/20 dark:via-black dark:to-black via-background/80 to-background/60 opacity-60"></div>
        <div className="absolute bottom-0 right-0 w-96 h-96 bg-accent/10 rounded-full blur-[120px]" />
      </div>

      <div className="relative z-10 w-full max-w-md mx-auto flex flex-col justify-center px-4 sm:px-6">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card p-8 rounded-3xl"
        >
          <div className="text-center mb-10">
            <div className="mx-auto mb-6 flex justify-center">
              <img src="/logo.png" alt="AG Smart Shares" className="w-24 h-24 rounded-2xl shadow-2xl" onError={(e) => (e.currentTarget.style.display = 'none')} />
            </div>
            <h1 className="text-3xl font-display font-bold text-gold tracking-tight">AG Smart Shares</h1>
            <p className="text-muted-foreground mt-2 text-sm uppercase tracking-widest font-semibold">Agrillion Global LLC</p>
            <p className="text-base mt-3 font-semibold tracking-wide">
              Turn Your{" "}
              <span className="text-primary font-extrabold text-lg drop-shadow-[0_0_8px_rgba(0,135,81,0.7)] uppercase tracking-widest">Discounts</span>
              {" "}Into{" "}
              <span className="text-gold font-extrabold text-lg drop-shadow-[0_0_8px_rgba(212,175,55,0.7)] uppercase tracking-widest">Assets</span>
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <div>
              <Input 
                {...register("identifier")}
                placeholder="Email or Phone Number" 
                className="bg-input border-border h-14 rounded-xl px-4 text-lg focus:border-accent focus:ring-accent"
              />
              {errors.identifier && <p className="text-destructive text-sm mt-1">{errors.identifier.message}</p>}
            </div>
            
            <div>
              <Input 
                {...register("password")}
                type="password"
                placeholder="Password" 
                className="bg-input border-border h-14 rounded-xl px-4 text-lg focus:border-accent focus:ring-accent"
              />
              {errors.password && <p className="text-destructive text-sm mt-1">{errors.password.message}</p>}
            </div>

            <Button 
              type="submit" 
              className="w-full h-14 rounded-xl bg-accent hover:bg-accent/90 text-black font-bold text-lg shadow-[0_0_20px_rgba(212,175,55,0.3)] mt-6 transition-all"
              disabled={isSubmitting || loginMutation.isPending}
            >
              {(isSubmitting || loginMutation.isPending) ? <Loader2 className="w-6 h-6 animate-spin" /> : "Sign In"}
            </Button>
          </form>

          <div className="mt-8 text-center text-muted-foreground text-sm">
            Don't have an account?{" "}
            <Link href="/register">
              <span className="text-accent font-bold hover:underline cursor-pointer">Create one</span>
            </Link>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
