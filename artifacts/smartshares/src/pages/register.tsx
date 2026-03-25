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
  email: z.string().email("Invalid email format").optional().or(z.literal('')),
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

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema)
  });

  const onSubmit = async (data: RegisterForm) => {
    try {
      const result = await registerMutation.mutateAsync({ data });
      login(result.token, result.user);
      toast({ title: "Account Created!", description: "Welcome to SmartShares AG." });
      setLocation("/dashboard");
    } catch (error: any) {
      toast({ 
        title: "Registration Failed", 
        description: error.message || "Could not create account.",
        variant: "destructive"
      });
    }
  };

  return (
    <div className="min-h-screen flex relative overflow-hidden bg-background py-10">
      <div className="absolute inset-0 z-0">
        <img 
          src={`${import.meta.env.BASE_URL}images/auth-bg.png`} 
          alt="Background" 
          className="w-full h-full object-cover opacity-30"
          onError={(e) => (e.currentTarget.style.display = 'none')}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/80 to-transparent" />
      </div>

      <div className="relative z-10 w-full max-w-md mx-auto flex flex-col justify-center px-4">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card p-8 rounded-3xl"
        >
          <div className="text-center mb-6">
            <h1 className="text-3xl font-display font-bold text-foreground">Create Account</h1>
            <p className="text-muted-foreground mt-2">Start turning discounts into shares.</p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <Input {...register("name")} placeholder="Full Name" className="bg-black/50 border-white/10 h-12 rounded-xl" />
              {errors.name && <p className="text-destructive text-sm mt-1">{errors.name.message}</p>}
            </div>
            
            <div>
              <Input {...register("email")} type="email" placeholder="Email Address (Optional)" className="bg-black/50 border-white/10 h-12 rounded-xl" />
              {errors.email && <p className="text-destructive text-sm mt-1">{errors.email.message}</p>}
            </div>

            <div>
              <Input {...register("phone")} placeholder="Phone Number" className="bg-black/50 border-white/10 h-12 rounded-xl" />
              {errors.phone && <p className="text-destructive text-sm mt-1">{errors.phone.message}</p>}
            </div>
            
            <div>
              <Input {...register("password")} type="password" placeholder="Password" className="bg-black/50 border-white/10 h-12 rounded-xl" />
              {errors.password && <p className="text-destructive text-sm mt-1">{errors.password.message}</p>}
            </div>

            <div>
              <Input {...register("referralCode")} placeholder="Referral Code (Optional)" className="bg-black/50 border-white/10 h-12 rounded-xl" />
            </div>

            <Button 
              type="submit" 
              className="w-full h-14 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-lg shadow-lg shadow-primary/25 mt-2"
              disabled={isSubmitting || registerMutation.isPending}
            >
              {(isSubmitting || registerMutation.isPending) ? <Loader2 className="w-6 h-6 animate-spin" /> : "Sign Up"}
            </Button>
          </form>

          <div className="mt-6 text-center text-muted-foreground">
            Already have an account?{" "}
            <Link href="/login">
              <span className="text-primary font-bold hover:underline cursor-pointer">Sign in</span>
            </Link>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
