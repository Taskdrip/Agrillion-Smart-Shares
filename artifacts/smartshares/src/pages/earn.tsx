import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { 
  useGetMiningStatus, 
  useClaimMiningReward,
  useGetSpinStatus,
  useDailySpin,
  useGetReferralStats,
  useApplyReferral,
  useUpdateNextOfKin,
  useTransferSharesToNok
} from "@workspace/api-client-react";
import { AppLayout } from "@/components/layout/app-layout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Pickaxe, Gift, Users, Copy, CheckCircle2, HeartHandshake, Shield } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const refSchema = z.object({ code: z.string().min(3) });

const nokSchema = z.object({
  name: z.string().min(2, "Name required"),
  phone: z.string().min(10, "Phone required"),
  relationship: z.string().min(2, "Relationship required")
});

const transferNokSchema = z.object({
  shares: z.coerce.number().min(0.0001, "Must transfer at least 0.0001 shares")
});

export default function Earn() {
  const { toast } = useToast();
  
  const { data: mining, refetch: refetchMining } = useGetMiningStatus();
  const claimMining = useClaimMiningReward();

  const { data: spinStatus, refetch: refetchSpin } = useGetSpinStatus();
  const spinMutation = useDailySpin();
  const [spinResult, setSpinResult] = useState<any>(null);
  const [isSpinning, setIsSpinning] = useState(false);

  const { data: refStats } = useGetReferralStats();
  const applyRef = useApplyReferral();
  const [copied, setCopied] = useState(false);

  const updateNok = useUpdateNextOfKin();
  const transferNok = useTransferSharesToNok();

  const refForm = useForm({ resolver: zodResolver(refSchema), defaultValues: { code: "" } });
  const nokForm = useForm({ resolver: zodResolver(nokSchema) });
  const transferNokForm = useForm({ resolver: zodResolver(transferNokSchema) });

  const onClaimMining = async () => {
    try {
      const res = await claimMining.mutateAsync();
      toast({ title: "Rewards Claimed!", description: `Added ${res.reward} AG to your balance.` });
      refetchMining();
    } catch (e: any) {
      toast({ title: "Claim failed", description: e.message, variant: "destructive" });
    }
  };

  const onSpin = async () => {
    setIsSpinning(true);
    try {
      const res = await spinMutation.mutateAsync();
      setTimeout(() => {
        setSpinResult(res);
        setIsSpinning(false);
        refetchSpin();
      }, 3000);
    } catch (e: any) {
      setIsSpinning(false);
      toast({ title: "Spin failed", description: e.message, variant: "destructive" });
    }
  };

  const onApplyRef = async (data: any) => {
    try {
      await applyRef.mutateAsync({ data });
      toast({ title: "Referral Applied!" });
      refForm.reset();
    } catch (e: any) {
      toast({ title: "Failed", description: e.message, variant: "destructive" });
    }
  };

  const copyRefCode = () => {
    if (refStats?.referralCode) {
      navigator.clipboard.writeText(refStats.referralCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const onNokSubmit = async (data: any) => {
    try {
      await updateNok.mutateAsync({ data });
      toast({ title: "Success", description: "Next of Kin updated successfully" });
      nokForm.reset();
    } catch (e: any) {
      toast({ title: "Failed", description: e.message, variant: "destructive" });
    }
  };

  const onTransferSubmit = async (data: any) => {
    try {
      await transferNok.mutateAsync({ data });
      toast({ title: "Transfer Successful", description: `Transferred ${data.shares} AG to Next of Kin` });
      transferNokForm.reset();
    } catch (e: any) {
      toast({ title: "Transfer Failed", description: e.message, variant: "destructive" });
    }
  };

  return (
    <AppLayout>
      <div className="space-y-6 pb-24 md:pb-0">
        <header>
          <h1 className="text-3xl md:text-4xl font-display font-bold text-white">Wealth Programs</h1>
          <p className="text-muted-foreground mt-1 text-sm">Mine shares, refer friends, and secure your legacy.</p>
        </header>

        <Tabs defaultValue="mining" className="w-full">
          <TabsList className="w-full max-w-2xl bg-black/50 p-1.5 rounded-2xl border border-white/5 mb-6 h-auto flex flex-wrap gap-2 md:gap-0">
            <TabsTrigger value="mining" className="flex-1 rounded-xl data-[state=active]:bg-card data-[state=active]:text-primary py-3">
              <Pickaxe className="w-4 h-4 mr-2" /> Mining
            </TabsTrigger>
            <TabsTrigger value="spin" className="flex-1 rounded-xl data-[state=active]:bg-card data-[state=active]:text-accent py-3">
              <Gift className="w-4 h-4 mr-2" /> Spin
            </TabsTrigger>
            <TabsTrigger value="refer" className="flex-1 rounded-xl data-[state=active]:bg-card data-[state=active]:text-white py-3">
              <Users className="w-4 h-4 mr-2" /> Refer
            </TabsTrigger>
            <TabsTrigger value="legacy" className="flex-1 rounded-xl data-[state=active]:bg-card data-[state=active]:text-blue-400 py-3">
              <HeartHandshake className="w-4 h-4 mr-2" /> Legacy
            </TabsTrigger>
          </TabsList>

          {/* MINING TAB */}
          <TabsContent value="mining">
            <Card className="p-8 bg-card border-primary/20 rounded-3xl text-center relative overflow-hidden shadow-[0_0_40px_rgba(0,135,81,0.1)]">
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-primary/20 via-transparent to-transparent opacity-50" />
              
              <div className="relative z-10 max-w-md mx-auto">
                <div className="w-24 h-24 bg-black border border-primary/30 rounded-full flex items-center justify-center mx-auto mb-6 shadow-[0_0_20px_rgba(0,135,81,0.3)] relative">
                  <Pickaxe className="w-12 h-12 text-primary" />
                  <div className="absolute inset-0 rounded-full border border-primary pulse-dot"></div>
                </div>
                
                <h2 className="text-3xl font-display font-bold mb-2 text-white">Cloud Mining Active</h2>
                <p className="text-muted-foreground mb-8 text-sm">
                  You are currently mining at <span className="text-primary font-bold">{mining?.dailyRate || 0} AG/day</span>. 
                  Keep your engine running.
                </p>
                
                <div className="bg-black/60 p-6 rounded-3xl border border-white/5 mb-8 shadow-inner">
                  <p className="text-xs text-muted-foreground uppercase tracking-widest font-semibold mb-2">Mined Balance</p>
                  <p className="text-5xl font-display font-bold text-gold">
                    {mining?.pendingReward?.toFixed(4) || "0.0000"} <span className="text-xl text-white/50">AG</span>
                  </p>
                </div>

                <Button 
                  size="lg" 
                  className="w-full h-16 rounded-2xl text-lg font-bold bg-primary hover:bg-primary/90 text-white shadow-[0_0_20px_rgba(0,135,81,0.4)] transition-all"
                  disabled={!mining?.canClaim || claimMining.isPending}
                  onClick={onClaimMining}
                >
                  {claimMining.isPending ? <Loader2 className="animate-spin" /> : "Claim to Wallet"}
                </Button>
                
                {!mining?.canClaim && (
                  <p className="text-xs text-primary mt-4 font-semibold">
                    Mining in progress... Come back later to claim.
                  </p>
                )}
              </div>
            </Card>
          </TabsContent>

          {/* SPIN TAB */}
          <TabsContent value="spin">
            <Card className="p-8 bg-card border-accent/20 rounded-3xl text-center relative overflow-hidden shadow-[0_0_40px_rgba(212,175,55,0.1)]">
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-accent/10 via-transparent to-transparent" />
              
              <div className="relative z-10 max-w-md mx-auto">
                <h2 className="text-3xl font-display font-bold text-gold mb-2">Fortune Wheel</h2>
                <p className="text-muted-foreground mb-10 text-sm">Spin once every 24h to win free AG Shares, Naira, or Cashback boosts.</p>
                
                <div className="relative w-72 h-72 mx-auto mb-10">
                  <motion.div 
                    animate={isSpinning ? { rotate: 360 * 8 } : { rotate: 0 }}
                    transition={isSpinning ? { duration: 3, ease: "circOut" } : { duration: 0 }}
                    className="w-full h-full rounded-full border-[12px] border-black shadow-[0_0_50px_rgba(212,175,55,0.4)] relative overflow-hidden flex items-center justify-center bg-card"
                  >
                    {/* Wheel Sections Mockup */}
                    <div className="absolute inset-0 bg-[conic-gradient(from_0deg,hsl(var(--accent)/0.2)_0deg_90deg,transparent_90deg_180deg,hsl(var(--accent)/0.2)_180deg_270deg,transparent_270deg_360deg)]"></div>
                    <img src="/logo.png" alt="Logo" className="w-20 h-20 z-10" onError={(e) => (e.currentTarget.style.display = 'none')} />
                  </motion.div>
                  {/* Pointer */}
                  <div className="absolute -top-4 left-1/2 -translate-x-1/2 w-8 h-8 bg-gold rotate-45 border-4 border-black z-20"></div>
                </div>

                <AnimatePresence>
                  {spinResult && !isSpinning && (
                    <motion.div 
                      initial={{ scale: 0.8, opacity: 0, y: 20 }} 
                      animate={{ scale: 1, opacity: 1, y: 0 }} 
                      className="mb-6 p-4 bg-accent/10 text-gold rounded-2xl border border-accent/30 shadow-lg"
                    >
                      <p className="text-xs uppercase tracking-widest text-white/70 mb-1">You Won</p>
                      <p className="font-display font-bold text-2xl">{spinResult.prize}</p>
                    </motion.div>
                  )}
                </AnimatePresence>

                <Button 
                  size="lg" 
                  className="w-full h-16 rounded-2xl text-lg font-bold bg-accent text-black hover:bg-accent/90 shadow-[0_0_20px_rgba(212,175,55,0.4)]"
                  disabled={!spinStatus?.canSpin || isSpinning}
                  onClick={onSpin}
                >
                  {isSpinning ? "Spinning..." : "Spin Now"}
                </Button>
                <div className="flex justify-center gap-6 text-xs font-semibold text-muted-foreground mt-6">
                  <span className="bg-black px-3 py-1.5 rounded-lg border border-white/5">Streak: <span className="text-gold">{spinStatus?.streak || 0}</span></span>
                  <span className="bg-black px-3 py-1.5 rounded-lg border border-white/5">Total: <span className="text-white">{spinStatus?.totalSpins || 0}</span></span>
                </div>
              </div>
            </Card>
          </TabsContent>

          {/* REFERRAL TAB */}
          <TabsContent value="refer">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Card className="p-6 bg-card border-white/5 rounded-3xl">
                <div className="w-12 h-12 bg-white/5 rounded-xl flex items-center justify-center mb-4 border border-white/10">
                  <Users className="w-6 h-6 text-white" />
                </div>
                <h3 className="text-2xl font-display font-bold text-white mb-2">Invite & Earn</h3>
                <p className="text-sm text-muted-foreground mb-6">Get <span className="text-gold font-bold">0.1 AG</span> for every 5 friends who sign up and complete a transaction.</p>
                
                <div className="bg-black/50 p-2 rounded-2xl border border-white/5 flex items-center mb-8">
                  <div className="flex-1 text-center font-display font-bold text-xl tracking-widest text-primary">
                    {refStats?.referralCode || "------"}
                  </div>
                  <Button onClick={copyRefCode} className="h-12 w-12 rounded-xl bg-white/10 hover:bg-white/20 text-white shrink-0">
                    {copied ? <CheckCircle2 className="text-primary" /> : <Copy className="w-5 h-5" />}
                  </Button>
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-black/30 p-5 rounded-2xl border border-white/5 relative overflow-hidden">
                    <div className="absolute top-0 right-0 p-2 opacity-5"><Users className="w-10 h-10" /></div>
                    <p className="text-3xl font-display font-bold text-white">{refStats?.totalReferrals || 0}</p>
                    <p className="text-xs text-muted-foreground mt-1 font-semibold uppercase tracking-wider">Referrals</p>
                  </div>
                  <div className="bg-primary/10 p-5 rounded-2xl border border-primary/20 relative overflow-hidden">
                    <div className="absolute top-0 right-0 p-2 opacity-10"><Gift className="w-10 h-10 text-primary" /></div>
                    <p className="text-3xl font-display font-bold text-gold">{refStats?.totalSharesEarned || 0}</p>
                    <p className="text-xs text-primary mt-1 font-semibold uppercase tracking-wider">Earned AG</p>
                  </div>
                </div>
              </Card>

              <Card className="p-6 bg-card border-white/5 rounded-3xl flex flex-col justify-center">
                <div className="text-center mb-6">
                  <h3 className="font-bold text-lg text-white">Have a referral code?</h3>
                  <p className="text-xs text-muted-foreground mt-1">Enter it below to link your account.</p>
                </div>
                <form onSubmit={refForm.handleSubmit(onApplyRef)} className="space-y-4 max-w-sm mx-auto w-full">
                  <Input {...refForm.register("code")} placeholder="ENTER CODE" className="h-14 bg-black/50 rounded-xl text-center text-xl font-bold tracking-widest uppercase focus:border-primary border-white/10" />
                  <Button type="submit" disabled={applyRef.isPending} className="w-full h-14 rounded-xl bg-white text-black font-bold hover:bg-white/90">
                    {applyRef.isPending ? <Loader2 className="animate-spin" /> : "Apply Code"}
                  </Button>
                </form>
              </Card>
            </div>
          </TabsContent>

          {/* LEGACY / NOK TAB */}
          <TabsContent value="legacy">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Card className="p-6 bg-gradient-to-br from-blue-900/20 to-card border-blue-500/20 rounded-3xl">
                <div className="flex items-center gap-3 mb-6">
                  <div className="bg-blue-500/20 p-2 rounded-xl text-blue-400">
                    <Shield className="w-6 h-6" />
                  </div>
                  <h3 className="text-xl font-display font-bold text-white">Next of Kin Setup</h3>
                </div>
                <p className="text-sm text-muted-foreground mb-6">Secure your wealth. Ensure your AG Shares can be transferred to your family in the future.</p>
                
                <form onSubmit={nokForm.handleSubmit(onNokSubmit)} className="space-y-4">
                  <div>
                    <Input {...nokForm.register("name")} placeholder="Full Name" className="h-12 bg-black/40 border-white/10 rounded-xl" />
                    {nokForm.formState.errors.name && <p className="text-destructive text-xs mt-1">{nokForm.formState.errors.name.message as string}</p>}
                  </div>
                  <div>
                    <Input {...nokForm.register("phone")} placeholder="Phone Number" className="h-12 bg-black/40 border-white/10 rounded-xl" />
                  </div>
                  <div>
                    <Input {...nokForm.register("relationship")} placeholder="Relationship (e.g. Spouse, Child)" className="h-12 bg-black/40 border-white/10 rounded-xl" />
                  </div>
                  <Button type="submit" disabled={updateNok.isPending} className="w-full h-12 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold mt-2">
                    {updateNok.isPending ? <Loader2 className="animate-spin" /> : "Save Next of Kin"}
                  </Button>
                </form>
              </Card>

              <Card className="p-6 bg-card border-white/5 rounded-3xl flex flex-col">
                <div className="flex items-center gap-3 mb-6">
                  <div className="bg-gold/20 p-2 rounded-xl text-gold">
                    <HeartHandshake className="w-6 h-6" />
                  </div>
                  <h3 className="text-xl font-display font-bold text-white">Legacy Transfer</h3>
                </div>
                <p className="text-sm text-muted-foreground mb-6">Transfer a portion of your AG Shares immediately to your registered Next of Kin's account.</p>
                
                <form onSubmit={transferNokForm.handleSubmit(onTransferSubmit)} className="space-y-4 flex-1 flex flex-col justify-center">
                  <div className="bg-black/40 p-4 rounded-2xl border border-white/5">
                    <label className="text-xs text-muted-foreground font-semibold uppercase mb-2 block">Amount to Transfer</label>
                    <div className="flex items-center">
                      <span className="text-xl font-bold text-muted-foreground mr-2">AG</span>
                      <Input {...transferNokForm.register("shares")} type="number" step="any" placeholder="0.00" className="h-12 bg-transparent text-2xl font-display font-bold border-none px-0 focus-visible:ring-0 text-white" />
                    </div>
                  </div>
                  <Button type="submit" disabled={transferNok.isPending} className="w-full h-14 rounded-xl bg-white text-black hover:bg-white/90 font-bold mt-auto">
                    {transferNok.isPending ? <Loader2 className="animate-spin" /> : "Initiate Transfer"}
                  </Button>
                </form>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}
