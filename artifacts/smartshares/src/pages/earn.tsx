import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { 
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
import { Loader2, Users, Copy, CheckCircle2, HeartHandshake, Shield, Zap } from "lucide-react";

const refSchema = z.object({ code: z.string().min(3) });

const nokSchema = z.object({
  name: z.string().min(2, "Name required"),
  phone: z.string().min(10, "Phone required"),
  relationship: z.string().min(2, "Relationship required")
});

const transferNokSchema = z.object({
  shares: z.coerce.number().min(0.0001, "Must transfer at least 0.0001 shares")
});

const BONUS_TIERS = [
  { phase: "Phase 1–10",  sold: "0–100M",   rate: "1%",    status: "active" },
  { phase: "Phase 11–20", sold: "100–200M", rate: "0.4%",  status: "upcoming" },
  { phase: "Phase 21–30", sold: "200–300M", rate: "0.2%",  status: "upcoming" },
  { phase: "Phase 31–40", sold: "300–400M", rate: "0.1%",  status: "upcoming" },
  { phase: "Phase 41–50", sold: "400–500M", rate: "0%",    status: "upcoming" },
];

export default function Earn() {
  const { toast } = useToast();

  const { data: refStats } = useGetReferralStats();
  const applyRef = useApplyReferral();
  const [copied, setCopied] = useState(false);

  const updateNok = useUpdateNextOfKin();
  const transferNok = useTransferSharesToNok();

  const refForm = useForm({ resolver: zodResolver(refSchema), defaultValues: { code: "" } });
  const nokForm = useForm({ resolver: zodResolver(nokSchema) });
  const transferNokForm = useForm({ resolver: zodResolver(transferNokSchema) });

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
          <p className="text-muted-foreground mt-1 text-sm">Earn bonus shares on every transaction, refer friends, and secure your legacy.</p>
        </header>

        {/* Transaction Bonus Info Banner */}
        <Card className="p-5 bg-gradient-to-br from-primary/20 via-card to-card border-primary/30 rounded-3xl shadow-[0_0_30px_rgba(0,135,81,0.1)]">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 bg-primary/20 rounded-2xl flex items-center justify-center shrink-0 border border-primary/30">
              <Zap className="w-6 h-6 text-primary" />
            </div>
            <div className="flex-1">
              <h2 className="text-lg font-display font-bold text-white mb-1">Auto Transaction Bonus</h2>
              <p className="text-sm text-muted-foreground mb-4">
                Every time you buy airtime, data, pay bills, or purchase AG Shares, you automatically earn bonus AG Shares credited instantly to your wallet. The bonus rate decreases as more shares are sold — early participants earn more.
              </p>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
                {BONUS_TIERS.map((tier) => (
                  <div
                    key={tier.phase}
                    className={`p-3 rounded-2xl border text-center ${
                      tier.status === "active"
                        ? "bg-primary/20 border-primary/40"
                        : "bg-black/30 border-white/5"
                    }`}
                  >
                    <p className={`text-xs font-semibold uppercase tracking-wide mb-1 ${tier.status === "active" ? "text-primary" : "text-muted-foreground"}`}>
                      {tier.phase}
                    </p>
                    <p className={`text-lg font-display font-bold ${tier.status === "active" ? "text-gold" : "text-white/40"}`}>
                      {tier.rate}
                    </p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">{tier.sold} sold</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Card>

        <Tabs defaultValue="refer" className="w-full">
          <TabsList className="w-full max-w-md bg-black/50 p-1.5 rounded-2xl border border-white/5 mb-6 h-auto flex gap-2">
            <TabsTrigger value="refer" className="flex-1 rounded-xl data-[state=active]:bg-card data-[state=active]:text-white py-3">
              <Users className="w-4 h-4 mr-2" /> Refer
            </TabsTrigger>
            <TabsTrigger value="legacy" className="flex-1 rounded-xl data-[state=active]:bg-card data-[state=active]:text-blue-400 py-3">
              <HeartHandshake className="w-4 h-4 mr-2" /> Legacy
            </TabsTrigger>
          </TabsList>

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
                    <div className="absolute top-0 right-0 p-2 opacity-10"><Shield className="w-10 h-10 text-primary" /></div>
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
