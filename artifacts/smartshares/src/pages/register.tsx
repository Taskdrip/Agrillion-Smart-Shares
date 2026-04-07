import React, { useState } from "react";
import { Link, useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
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
  const [step, setStep] = useState<1 | 2>(1);
  const [formData, setFormData] = useState<RegisterForm | null>(null);
  const [otp, setOtp] = useState("");

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema)
  });

  const onSubmitStep1 = (data: RegisterForm) => {
    setFormData(data);
    setStep(2); // Move to OTP
  };

  const handleVerifyOtp = async () => {
    if (otp.length < 6) {
      toast({ title: "Invalid OTP", description: "Please enter 6 digits", variant: "destructive" });
      return;
    }
    
    if (formData) {
      try {
        const result = await registerMutation.mutateAsync({ data: formData });
        login(result.token, result.user);
        toast({ title: "Account Created!", description: "Welcome to AG Smart Shares." });
        setLocation("/dashboard");
      } catch (error: any) {
        toast({ 
          title: "Registration Failed", 
          description: error.message || "Could not create account.",
          variant: "destructive"
        });
        setStep(1); // Go back if failed
      }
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
              <img src="/logo.png" alt="AG Smart Shares" className="w-16 h-16 rounded-xl shadow-xl" onError={(e) => (e.currentTarget.style.display = 'none')} />
            </div>
            <h1 className="text-3xl font-display font-bold text-gold tracking-tight">Create Account</h1>
            <p className="text-muted-foreground mt-2 uppercase tracking-wider text-xs font-semibold">Agrillion Global LLC</p>
          </div>

          <AnimatePresence mode="wait">
            {step === 1 ? (
              <motion.form 
                key="step1"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                onSubmit={handleSubmit(onSubmitStep1)} 
                className="space-y-4"
              >
                <div>
                  <Input {...register("name")} placeholder="Full Name" className="bg-input border-border h-12 rounded-xl focus:border-accent focus:ring-accent" />
                  {errors.name && <p className="text-destructive text-sm mt-1">{errors.name.message}</p>}
                </div>
                
                <div>
                  <Input {...register("email")} type="email" placeholder="Email Address (Optional)" className="bg-input border-border h-12 rounded-xl focus:border-accent focus:ring-accent" />
                  {errors.email && <p className="text-destructive text-sm mt-1">{errors.email.message}</p>}
                </div>

                <div>
                  <Input {...register("phone")} placeholder="Phone Number" className="bg-input border-border h-12 rounded-xl focus:border-accent focus:ring-accent" />
                  {errors.phone && <p className="text-destructive text-sm mt-1">{errors.phone.message}</p>}
                </div>
                
                <div>
                  <Input {...register("password")} type="password" placeholder="Password" className="bg-input border-border h-12 rounded-xl focus:border-accent focus:ring-accent" />
                  {errors.password && <p className="text-destructive text-sm mt-1">{errors.password.message}</p>}
                </div>

                <div>
                  <Input {...register("referralCode")} placeholder="Referral Code (Optional)" className="bg-input border-border h-12 rounded-xl focus:border-accent focus:ring-accent" />
                </div>

                <Button 
                  type="submit" 
                  className="w-full h-14 rounded-xl bg-accent hover:bg-accent/90 text-black font-bold text-lg shadow-[0_0_15px_rgba(212,175,55,0.3)] mt-4"
                >
                  Continue
                </Button>
              </motion.form>
            ) : (
              <motion.div 
                key="step2"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className="space-y-6"
              >
                <div className="text-center">
                  <p className="text-foreground mb-2">We sent a verification code to</p>
                  <p className="font-bold text-gold text-lg">{formData?.phone}</p>
                </div>

                <div>
                  <Input 
                    type="text"
                    maxLength={6}
                    placeholder="Enter 6-digit OTP" 
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                    className="bg-input border-border h-14 rounded-xl text-center text-2xl tracking-[0.5em] font-display focus:border-accent focus:ring-accent"
                  />
                </div>

                <Button 
                  onClick={handleVerifyOtp}
                  disabled={registerMutation.isPending || otp.length < 6}
                  className="w-full h-14 rounded-xl bg-accent hover:bg-accent/90 text-black font-bold text-lg shadow-[0_0_15px_rgba(212,175,55,0.3)]"
                >
                  {registerMutation.isPending ? <Loader2 className="w-6 h-6 animate-spin" /> : "Verify & Create Account"}
                </Button>
                
                <button 
                  onClick={() => setStep(1)} 
                  className="w-full text-sm text-muted-foreground hover:text-foreground mt-4"
                >
                  Back to Details
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="mt-8 text-center text-muted-foreground text-sm">
            Already have an account?{" "}
            <Link href="/login">
              <span className="text-accent font-bold hover:underline cursor-pointer">Sign in</span>
            </Link>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
