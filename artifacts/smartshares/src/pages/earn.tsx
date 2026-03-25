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
  useApplyReferral
} from "@workspace/api-client-react";
import { AppLayout } from "@/components/layout/app-layout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Pickaxe, Gift, Users, Copy, CheckCircle2 } from "lucide-react";
import { motion } from "framer-motion";

const refSchema = z.object({ code: z.string().min(3) });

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

  const refForm = useForm({ resolver: zodResolver(refSchema), defaultValues: { code: "" } });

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
      // Simulate wheel spin delay
      setTimeout(() => {
        setSpinResult(res);
        setIsSpinning(false);
        refetchSpin();
      }, 2000);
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

  return (
    <AppLayout>
      <div className="space-y-8">
        <header>
          <h1 className="text-3xl md:text-4xl font-display font-bold">Earn Rewards</h1>
          <p className="text-muted-foreground mt-1">Mine shares, spin the wheel, and invite friends.</p>
        </header>

        <Tabs defaultValue="mining" className="w-full">
          <TabsList className="w-full max-w-md bg-card p-1 rounded-xl border border-white/5 h-12 mb-6">
            <TabsTrigger value="mining" className="flex-1 rounded-lg data-[state=active]:bg-primary data-[state=active]:text-white">
              <Pickaxe className="w-4 h-4 mr-2" /> Mining
            </TabsTrigger>
            <TabsTrigger value="spin" className="flex-1 rounded-lg data-[state=active]:bg-accent data-[state=active]:text-accent-foreground">
              <Gift className="w-4 h-4 mr-2" /> Spin
            </TabsTrigger>
            <TabsTrigger value="refer" className="flex-1 rounded-lg data-[state=active]:bg-secondary">
              <Users className="w-4 h-4 mr-2" /> Refer
            </TabsTrigger>
          </TabsList>

          {/* MINING TAB */}
          <TabsContent value="mining">
            <Card className="p-8 bg-gradient-to-br from-card to-black border-primary/20 text-center relative overflow-hidden">
              <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-5" />
              <div className="relative z-10 max-w-md mx-auto">
                <div className="w-20 h-20 bg-primary/20 rounded-full flex items-center justify-center mx-auto mb-6 border-4 border-primary/30">
                  <Pickaxe className="w-10 h-10 text-primary" />
                </div>
                <h2 className="text-2xl font-bold mb-2">Daily Share Mining</h2>
                <p className="text-muted-foreground mb-8">
                  Current rate: <span className="text-gold font-bold">{mining?.dailyRate || 0} AG/day</span>. 
                  Rate decreases as total supply drops.
                </p>
                
                <div className="bg-black/50 p-6 rounded-2xl border border-white/10 mb-8">
                  <p className="text-sm text-muted-foreground mb-1">Pending Rewards</p>
                  <p className="text-5xl font-display font-bold text-primary">
                    {mining?.pendingReward?.toFixed(4) || "0.0000"} <span className="text-xl">AG</span>
                  </p>
                </div>

                <Button 
                  size="lg" 
                  className="w-full h-16 rounded-xl text-xl font-bold bg-primary hover:bg-primary/90 shadow-lg shadow-primary/25"
                  disabled={!mining?.canClaim || claimMining.isPending}
                  onClick={onClaimMining}
                >
                  {claimMining.isPending ? <Loader2 className="animate-spin" /> : "Claim Rewards"}
                </Button>
                {!mining?.canClaim && mining?.lastClaimedAt && (
                  <p className="text-xs text-muted-foreground mt-4">
                    Come back in 24 hours to claim again.
                  </p>
                )}
              </div>
            </Card>
          </TabsContent>

          {/* SPIN TAB */}
          <TabsContent value="spin">
            <Card className="p-8 bg-gradient-to-br from-[#1a1a1a] to-black border-accent/20 text-center overflow-hidden">
              <div className="max-w-md mx-auto">
                <h2 className="text-2xl font-display font-bold text-gold mb-2">Daily Spin & Win</h2>
                <p className="text-muted-foreground mb-8">Spin once every 24h to win Naira, Shares, or Cashback boosts!</p>
                
                {/* The Wheel */}
                <div className="relative w-64 h-64 mx-auto mb-8">
                  <motion.div 
                    animate={isSpinning ? { rotate: 360 * 5 } : { rotate: 0 }}
                    transition={isSpinning ? { duration: 2, ease: "linear" } : { duration: 0 }}
                    className="w-full h-full rounded-full border-8 border-accent shadow-[0_0_50px_rgba(212,175,55,0.3)] bg-[url('/logo.png')] bg-cover bg-center"
                    style={{ backgroundBlendMode: 'overlay', backgroundColor: 'rgba(0,0,0,0.8)' }}
                  >
                    {/* Placeholder lines for wheel sections */}
                    <div className="absolute inset-0 border-r border-accent/30 w-1/2" />
                    <div className="absolute inset-0 border-b border-accent/30 h-1/2" />
                  </motion.div>
                  <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-4 text-primary">
                    ▼
                  </div>
                </div>

                {spinResult && !isSpinning && (
                  <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="mb-6 p-4 bg-accent/20 text-accent rounded-xl border border-accent/50">
                    <p className="font-bold text-lg">You won: {spinResult.prize}</p>
                  </motion.div>
                )}

                <Button 
                  size="lg" 
                  className="w-full h-16 rounded-xl text-xl font-bold bg-accent text-accent-foreground hover:bg-accent/90 shadow-lg shadow-accent/25"
                  disabled={!spinStatus?.canSpin || isSpinning}
                  onClick={onSpin}
                >
                  {isSpinning ? "Spinning..." : "Spin Now"}
                </Button>
                <div className="flex justify-between text-xs text-muted-foreground mt-4 px-2">
                  <span>Streak: {spinStatus?.streak || 0} days</span>
                  <span>Total Spins: {spinStatus?.totalSpins || 0}</span>
                </div>
              </div>
            </Card>
          </TabsContent>

          {/* REFERRAL TAB */}
          <TabsContent value="refer">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Card className="p-6 bg-card border-white/5">
                <h3 className="text-xl font-bold mb-4">Your Referral Code</h3>
                <div className="flex gap-2 mb-6">
                  <div className="flex-1 bg-black/50 border border-white/10 h-14 rounded-xl flex items-center justify-center text-2xl font-display font-bold tracking-widest text-primary">
                    {refStats?.referralCode || "------"}
                  </div>
                  <Button onClick={copyRefCode} className="h-14 w-14 rounded-xl bg-secondary hover:bg-secondary/80">
                    {copied ? <CheckCircle2 className="text-primary" /> : <Copy />}
                  </Button>
                </div>
                <p className="text-sm text-muted-foreground mb-4">Share this code with friends. For every 5 friends who complete a transaction, you get <span className="text-gold font-bold">0.1 AG</span>.</p>
                
                <div className="grid grid-cols-2 gap-4 mt-6">
                  <div className="bg-black/30 p-4 rounded-xl text-center border border-white/5">
                    <p className="text-2xl font-bold text-white">{refStats?.totalReferrals || 0}</p>
                    <p className="text-xs text-muted-foreground mt-1">Total Referrals</p>
                  </div>
                  <div className="bg-black/30 p-4 rounded-xl text-center border border-white/5">
                    <p className="text-2xl font-bold text-gold">{refStats?.totalSharesEarned || 0} AG</p>
                    <p className="text-xs text-muted-foreground mt-1">Earned</p>
                  </div>
                </div>
              </Card>

              <Card className="p-6 bg-card border-white/5">
                <h3 className="font-semibold mb-4">Have a referral code?</h3>
                <form onSubmit={refForm.handleSubmit(onApplyRef)} className="space-y-4">
                  <Input {...refForm.register("code")} placeholder="Enter code here" className="h-14 bg-black/50 rounded-xl uppercase" />
                  <Button type="submit" disabled={applyRef.isPending} className="w-full h-12 rounded-xl bg-primary">
                    {applyRef.isPending ? <Loader2 className="animate-spin" /> : "Apply Code"}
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
