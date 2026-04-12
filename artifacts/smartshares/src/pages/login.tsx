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
import { Loader2, ShieldCheck, TrendingUp, Zap, Users, Globe2, Landmark } from "lucide-react";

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
    <div className="min-h-screen relative overflow-hidden bg-background">
      <div className="absolute inset-0 z-0">
        <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-primary/20 dark:via-black dark:to-black via-background/80 to-background/60 opacity-60"></div>
        <div className="absolute bottom-0 right-0 w-96 h-96 bg-accent/10 rounded-full blur-[120px]" />
      </div>

      <div className="relative z-10 w-full max-w-4xl mx-auto px-4 sm:px-6 py-10">

        {/* Login Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card p-8 rounded-3xl max-w-md mx-auto"
        >
          <div className="text-center mb-10">
            <div className="mx-auto mb-6 flex justify-center">
              <img src="/logo.png" alt="AG Smart Shares" className="w-24 h-24 rounded-2xl shadow-2xl" onError={(e) => (e.currentTarget.style.display = 'none')} />
            </div>
            <h1 className="text-3xl font-display font-bold text-gold tracking-tight">AG Smart Shares</h1>
            <p className="text-muted-foreground mt-2 text-sm uppercase tracking-widest font-semibold">Agrillion Global LLC</p>
            <p className="text-base mt-3 font-semibold tracking-wide">
              Your{" "}
              <span className="text-primary font-extrabold text-lg drop-shadow-[0_0_8px_rgba(0,135,81,0.7)] uppercase tracking-widest">Discounts</span>
              ,{" "}your{" "}
              <span className="text-gold font-extrabold text-lg drop-shadow-[0_0_8px_rgba(212,175,55,0.7)] uppercase tracking-widest">Wealth</span>
              .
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

        {/* About Us Section */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="mt-16 space-y-10"
        >
          {/* About heading */}
          <div className="text-center">
            <h2 className="text-2xl md:text-3xl font-display font-bold text-foreground">About AG Smart Shares</h2>
            <p className="text-muted-foreground mt-3 max-w-2xl mx-auto leading-relaxed">
              AG Smart Shares is a first-of-its-kind financial super app by <span className="text-foreground font-semibold">Agrillion Global LLC</span> — a technology and investment company registered in Cheyenne, Wyoming, USA. We believe every naira you spend on everyday services should also build your wealth.
            </p>
          </div>

          {/* Mission statement */}
          <div className="glass-card p-8 rounded-3xl border-primary/20 text-center">
            <p className="text-lg md:text-xl font-semibold text-foreground leading-relaxed max-w-2xl mx-auto">
              "We are on a mission to spread wealth creation. Every time you buy airtime, pay a bill, or transact on our platform, you automatically earn <span className="text-primary font-bold">AG Shares</span> — real digital assets that grow in value as our community grows."
            </p>
            <p className="text-sm text-muted-foreground mt-4 font-medium">— Agrillion Global LLC</p>
          </div>

          {/* Feature pillars */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5">
            {[
              {
                icon: Zap,
                color: "text-yellow-400",
                bg: "bg-yellow-400/10",
                border: "border-yellow-400/20",
                title: "Instant Earnings",
                desc: "Earn 1% of every transaction as AG Shares automatically — airtime, data, electricity, cable TV, and more."
              },
              {
                icon: TrendingUp,
                color: "text-primary",
                bg: "bg-primary/10",
                border: "border-primary/20",
                title: "50-Phase Value Engine",
                desc: "AG Shares follow a 50-phase scarcity model. The earlier you join, the lower the price. Value can only increase."
              },
              {
                icon: ShieldCheck,
                color: "text-gold",
                bg: "bg-gold/10",
                border: "border-gold/20",
                title: "Secure & Transparent",
                desc: "Built on bank-grade encryption. Every share transaction is logged, audited, and visible to you in real time."
              },
              {
                icon: Landmark,
                color: "text-blue-400",
                bg: "bg-blue-400/10",
                border: "border-blue-400/20",
                title: "Backed by Real Business",
                desc: "Agrillion Global LLC is a registered US-based company. Your investment is backed by real business operations and a growing user base."
              },
              {
                icon: Users,
                color: "text-purple-400",
                bg: "bg-purple-400/10",
                border: "border-purple-400/20",
                title: "Community Rewards",
                desc: "Refer friends and climb the leaderboard. Top shareholders earn additional bonuses, recognition, and priority access to new phases."
              },
              {
                icon: Globe2,
                color: "text-cyan-400",
                bg: "bg-cyan-400/10",
                border: "border-cyan-400/20",
                title: "Nigeria & Global",
                desc: "Serving users in Nigeria with VTpass-powered telecom and bill payments, with plans to expand across Africa and beyond."
              }
            ].map((item) => (
              <div key={item.title} className="glass-card p-6 rounded-2xl group hover:border-primary/30 transition-colors">
                <div className={`w-12 h-12 ${item.bg} rounded-xl flex items-center justify-center border ${item.border} mb-4`}>
                  <item.icon className={`w-6 h-6 ${item.color}`} />
                </div>
                <h3 className="font-bold text-foreground mb-2">{item.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>

          {/* Footer strip */}
          <div className="text-center pt-4 pb-8 border-t border-border">
            <p className="text-xs text-muted-foreground">
              © {new Date().getFullYear()} Agrillion Global LLC · 1501 South Greeley Hwy, Suite C #1234, Cheyenne, WY 82007, USA
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4 mt-3 text-xs text-muted-foreground">
              <a href="mailto:agrillionsmartshares@agrillionglobal.com" className="hover:text-gold transition-colors">agrillionsmartshares@agrillionglobal.com</a>
              <span className="text-border hidden sm:block">·</span>
              <a href="tel:+2347056445844" className="hover:text-primary transition-colors">+234 705 644 5844</a>
              <span className="text-border hidden sm:block">·</span>
              <a href="tel:+13072434047" className="hover:text-primary transition-colors">+1 307 243 4047</a>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
