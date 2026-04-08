import React from "react";
import { Link, useLocation } from "wouter";
import { motion } from "framer-motion";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useRegister } from "@workspace/api-client-react";
import { useAuth } from "@/lib/auth-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Loader2 } from "lucide-react";

const registerSchema = z.object({
  name: z.string().min(2, "Full name is required"),
  email: z.string().email("Invalid email format").optional().or(z.literal("")),
  phone: z.string().min(10, "Valid phone number required"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  referralCode: z.string().optional(),
});

type RegisterForm = z.infer<typeof registerSchema>;

export default function Register() {
  const [, setLocation] = useLocation();
  const { login } = useAuth();
  const { toast } = useToast();
  const registerMutation = useRegister();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (data: RegisterForm) => {
    try {
      const result = await registerMutation.mutateAsync({ data });
      login(result.token, result.user);
      toast({
        title: "Account Created!",
        description: "Welcome to AG Smart Shares.",
      });
      setLocation("/dashboard");
    } catch (error: any) {
      toast({
        title: "Registration Failed",
        description: error.message || "Could not create account. Please try again.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="min-h-screen flex relative overflow-hidden bg-background py-10">
      <div className="absolute inset-0 z-0">
        <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-primary/20 dark:via-black dark:to-black via-background/80 to-background/60 opacity-60"></div>
        <div className="absolute bottom-0 right-0 w-96 h-96 bg-accent/10 rounded-full blur-[120px]" />
      </div>

      <div className="relative z-10 w-full max-w-md mx-auto flex flex-col justify-center px-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card p-8 rounded-3xl"
        >
          <div className="text-center mb-8">
            <div className="mx-auto mb-4 flex justify-center">
              <img
                src="/logo.png"
                alt="AG Smart Shares"
                className="w-16 h-16 rounded-xl shadow-xl"
                onError={(e) => (e.currentTarget.style.display = "none")}
              />
            </div>
            <h1 className="text-3xl font-display font-bold text-gold tracking-tight">
              Create Account
            </h1>
            <p className="text-muted-foreground mt-2 uppercase tracking-wider text-xs font-semibold">
              Agrillion Global LLC
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <Input
                {...register("name")}
                placeholder="Full Name"
                className="bg-input border-border h-12 rounded-xl focus:border-accent focus:ring-accent"
              />
              {errors.name && (
                <p className="text-destructive text-sm mt-1">{errors.name.message}</p>
              )}
            </div>

            <div>
              <Input
                {...register("email")}
                type="email"
                placeholder="Email Address (Optional)"
                className="bg-input border-border h-12 rounded-xl focus:border-accent focus:ring-accent"
              />
              {errors.email && (
                <p className="text-destructive text-sm mt-1">{errors.email.message}</p>
              )}
            </div>

            <div>
              <Input
                {...register("phone")}
                placeholder="Phone Number"
                className="bg-input border-border h-12 rounded-xl focus:border-accent focus:ring-accent"
              />
              {errors.phone && (
                <p className="text-destructive text-sm mt-1">{errors.phone.message}</p>
              )}
            </div>

            <div>
              <Input
                {...register("password")}
                type="password"
                placeholder="Password"
                className="bg-input border-border h-12 rounded-xl focus:border-accent focus:ring-accent"
              />
              {errors.password && (
                <p className="text-destructive text-sm mt-1">{errors.password.message}</p>
              )}
            </div>

            <div>
              <Input
                {...register("referralCode")}
                placeholder="Referral Code (Optional)"
                className="bg-input border-border h-12 rounded-xl focus:border-accent focus:ring-accent"
              />
            </div>

            <Button
              type="submit"
              disabled={isSubmitting || registerMutation.isPending}
              className="w-full h-14 rounded-xl bg-accent hover:bg-accent/90 text-black font-bold text-lg shadow-[0_0_15px_rgba(212,175,55,0.3)] mt-4"
            >
              {isSubmitting || registerMutation.isPending ? (
                <Loader2 className="w-6 h-6 animate-spin" />
              ) : (
                "Create Account"
              )}
            </Button>
          </form>

          <div className="mt-8 text-center text-muted-foreground text-sm">
            Already have an account?{" "}
            <Link href="/login">
              <span className="text-accent font-bold hover:underline cursor-pointer">
                Sign in
              </span>
            </Link>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
