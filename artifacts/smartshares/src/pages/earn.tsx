import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { 
  useGetReferralStats,
  useApplyReferral,
  useListNextOfKin,
  useAddNextOfKin,
  useDeleteNextOfKin,
  useTransferSharesToNokById,
  useGetShareBalance,
  useGetSharePrice,
  type NextOfKinEntry,
} from "@workspace/api-client-react";
import { AppLayout } from "@/components/layout/app-layout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Users, Copy, CheckCircle2, HeartHandshake, Shield, Zap, Plus, Trash2, ArrowRightLeft, UserCheck, Banknote, AlertCircle } from "lucide-react";

const refSchema = z.object({ code: z.string().min(3) });

const nokSchema = z.object({
  name: z.string().min(2, "Full name required"),
  phone: z.string().min(10, "Valid phone number required"),
  email: z.string().email("Valid email").optional().or(z.literal("")),
  relationship: z.string().min(2, "Relationship required"),
  sharePercentage: z.coerce.number().min(0).max(100).default(0),
});

const transferSchema = z.object({
  sharesAmount: z.coerce.number().min(0.0001, "Must transfer at least 0.0001 shares"),
  nokId: z.coerce.number().min(1, "Select a next of kin"),
});

const BONUS_TIERS = [
  { phase: "Phase 1–10",  sold: "0–100M",   rate: "1%",    status: "active" },
  { phase: "Phase 11–20", sold: "100–200M", rate: "0.4%",  status: "upcoming" },
  { phase: "Phase 21–30", sold: "200–300M", rate: "0.2%",  status: "upcoming" },
  { phase: "Phase 31–40", sold: "300–400M", rate: "0.1%",  status: "upcoming" },
  { phase: "Phase 41–50", sold: "400–500M", rate: "0%",    status: "upcoming" },
];

const RELATIONSHIP_OPTIONS = [
  "Spouse", "Child", "Parent", "Sibling", "Grandchild",
  "Grandparent", "Uncle/Aunt", "Nephew/Niece", "Cousin", "Friend", "Other",
];

const COMPANY_ACCOUNT = {
  bank: "First Bank of Nigeria",
  accountName: "Agrillion Global LLC",
  accountNumber: "3012345678",
  sortCode: "011151003",
};

export default function Earn() {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const { data: refStats } = useGetReferralStats();
  const { data: nokList = [], refetch: refetchNok } = useListNextOfKin();
  const { data: shareBalance } = useGetShareBalance();
  const { data: sharePrice } = useGetSharePrice();
  const applyRef = useApplyReferral();
  const addNok = useAddNextOfKin();
  const deleteNok = useDeleteNextOfKin();
  const transferNok = useTransferSharesToNokById();

  const copyField = (value: string, field: string) => {
    navigator.clipboard.writeText(value);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const refForm = useForm({ resolver: zodResolver(refSchema), defaultValues: { code: "" } });
  const nokForm = useForm<z.infer<typeof nokSchema>>({ resolver: zodResolver(nokSchema) });
  const transferForm = useForm<z.infer<typeof transferSchema>>({
    resolver: zodResolver(transferSchema),
    defaultValues: { nokId: 0 },
  });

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

  const onAddNok = async (data: z.infer<typeof nokSchema>) => {
    try {
      await addNok.mutateAsync({ ...data, email: data.email || undefined });
      toast({ title: "Next of Kin Added", description: `${data.name} has been added successfully.` });
      nokForm.reset();
      setShowAddForm(false);
      refetchNok();
    } catch (e: any) {
      toast({ title: "Failed", description: e.message, variant: "destructive" });
    }
  };

  const onDeleteNok = async (id: number, name: string) => {
    if (!confirm(`Remove ${name} as next of kin?`)) return;
    try {
      await deleteNok.mutateAsync(id);
      toast({ title: "Removed", description: `${name} removed from next of kin.` });
      refetchNok();
    } catch (e: any) {
      toast({ title: "Failed", description: e.message, variant: "destructive" });
    }
  };

  const onTransfer = async (data: z.infer<typeof transferSchema>) => {
    try {
      const res = await transferNok.mutateAsync(data);
      toast({ title: "Transfer Initiated", description: res.message });
      transferForm.reset();
    } catch (e: any) {
      toast({ title: "Transfer Failed", description: e.message, variant: "destructive" });
    }
  };

  const totalPct = nokList.reduce((s, n) => s + n.sharePercentage, 0);

  // Fund withdrawal calculations
  const sharesOwned = Number(shareBalance?.shares ?? 0);
  const pricePerShare = Number(sharePrice?.currentPrice ?? 0);
  const grossValue = sharesOwned * pricePerShare;
  const adminFee = grossValue * 0.10;
  const netWithdrawal = grossValue - adminFee;

  return (
    <AppLayout>
      <div className="space-y-6 pb-24 md:pb-0">
        <header>
          <h1 className="text-3xl md:text-4xl font-display font-bold">Wealth Programs</h1>
          <p className="text-muted-foreground mt-1 text-sm">Earn bonus shares on every transaction, refer friends, and secure your legacy.</p>
        </header>

        {/* Transaction Bonus Info Banner */}
        <Card className="p-5 bg-gradient-to-br from-primary/20 via-card to-card border-primary/30 rounded-3xl shadow-[0_0_30px_rgba(0,135,81,0.1)]">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 bg-primary/20 rounded-2xl flex items-center justify-center shrink-0 border border-primary/30">
              <Zap className="w-6 h-6 text-primary" />
            </div>
            <div className="flex-1">
              <h2 className="text-lg font-display font-bold mb-1">Auto Transaction Bonus</h2>
              <p className="text-sm text-muted-foreground mb-4">
                Every time you buy airtime, data, pay bills, or purchase AG Shares, you automatically earn bonus AG Shares credited instantly. The bonus rate decreases as more shares are sold.
              </p>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
                {BONUS_TIERS.map((tier) => (
                  <div
                    key={tier.phase}
                    className={`p-3 rounded-2xl border text-center ${
                      tier.status === "active" ? "bg-primary/20 border-primary/40" : "bg-muted/30 border-border"
                    }`}
                  >
                    <p className={`text-xs font-semibold uppercase tracking-wide mb-1 ${tier.status === "active" ? "text-primary" : "text-muted-foreground"}`}>
                      {tier.phase}
                    </p>
                    <p className={`text-lg font-display font-bold ${tier.status === "active" ? "text-gold" : "text-foreground/40"}`}>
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
          <TabsList className="w-full max-w-md bg-muted/50 p-1.5 rounded-2xl border border-border mb-6 h-auto flex gap-2">
            <TabsTrigger value="refer" className="flex-1 rounded-xl data-[state=active]:bg-card data-[state=active]:text-foreground py-3">
              <Users className="w-4 h-4 mr-2" /> Refer
            </TabsTrigger>
            <TabsTrigger value="legacy" className="flex-1 rounded-xl data-[state=active]:bg-card data-[state=active]:text-[#D4AF37] py-3">
              <HeartHandshake className="w-4 h-4 mr-2" /> Legacy
            </TabsTrigger>
          </TabsList>

          {/* REFERRAL TAB */}
          <TabsContent value="refer">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Card className="p-6 bg-card border-border rounded-3xl">
                <div className="w-12 h-12 bg-muted rounded-xl flex items-center justify-center mb-4 border border-border">
                  <Users className="w-6 h-6" />
                </div>
                <h3 className="text-2xl font-display font-bold mb-2">Invite & Earn</h3>
                <p className="text-sm text-muted-foreground mb-6">Get <span className="text-gold font-bold">0.1 AG</span> for every 5 friends who sign up and complete a transaction.</p>
                
                <div className="bg-muted/50 p-2 rounded-2xl border border-border flex items-center mb-8">
                  <div className="flex-1 text-center font-display font-bold text-xl tracking-widest text-primary">
                    {refStats?.referralCode || "------"}
                  </div>
                  <Button onClick={copyRefCode} className="h-12 w-12 rounded-xl bg-white/10 hover:bg-white/20 shrink-0">
                    {copied ? <CheckCircle2 className="text-primary" /> : <Copy className="w-5 h-5" />}
                  </Button>
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-muted/30 p-5 rounded-2xl border border-border relative overflow-hidden">
                    <div className="absolute top-0 right-0 p-2 opacity-5"><Users className="w-10 h-10" /></div>
                    <p className="text-3xl font-display font-bold">{refStats?.totalReferrals || 0}</p>
                    <p className="text-xs text-muted-foreground mt-1 font-semibold uppercase tracking-wider">Referrals</p>
                  </div>
                  <div className="bg-primary/10 p-5 rounded-2xl border border-primary/20 relative overflow-hidden">
                    <div className="absolute top-0 right-0 p-2 opacity-10"><Shield className="w-10 h-10 text-primary" /></div>
                    <p className="text-3xl font-display font-bold text-gold">{refStats?.totalSharesEarned || 0}</p>
                    <p className="text-xs text-primary mt-1 font-semibold uppercase tracking-wider">Earned AG</p>
                  </div>
                </div>
              </Card>

              <Card className="p-6 bg-card border-border rounded-3xl flex flex-col justify-center">
                <div className="text-center mb-6">
                  <h3 className="font-bold text-lg">Have a referral code?</h3>
                  <p className="text-xs text-muted-foreground mt-1">Enter it below to link your account.</p>
                </div>
                <form onSubmit={refForm.handleSubmit(onApplyRef)} className="space-y-4 max-w-sm mx-auto w-full">
                  <Input {...refForm.register("code")} placeholder="ENTER CODE" className="h-14 bg-input rounded-xl text-center text-xl font-bold tracking-widest uppercase focus:border-primary border-border" />
                  <Button type="submit" disabled={applyRef.isPending} className="w-full h-14 rounded-xl bg-foreground text-background font-bold hover:bg-foreground/90">
                    {applyRef.isPending ? <Loader2 className="animate-spin" /> : "Apply Code"}
                  </Button>
                </form>
              </Card>
            </div>
          </TabsContent>

          {/* LEGACY / NOK TAB */}
          <TabsContent value="legacy">
            <div className="space-y-6">
              {/* Header with add button */}
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-display font-bold">Legacy Setup</h2>
                  <p className="text-sm text-muted-foreground mt-1">Secure your AG Shares for your loved ones. Add up to 5 next of kin.</p>
                </div>
                <Button
                  onClick={() => setShowAddForm(!showAddForm)}
                  className="h-12 px-6 rounded-2xl bg-[#D4AF37] hover:bg-[#c9a832] text-black font-bold gap-2"
                >
                  <Plus className="w-5 h-5" />
                  {showAddForm ? "Cancel" : "Add Next of Kin"}
                </Button>
              </div>

              {/* Add NOK Form */}
              {showAddForm && (
                <Card className="p-6 bg-gradient-to-br from-[#D4AF37]/10 to-card border-[#D4AF37]/20 rounded-3xl">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="bg-[#D4AF37]/20 p-2 rounded-xl text-[#D4AF37]">
                      <UserCheck className="w-6 h-6" />
                    </div>
                    <h3 className="text-xl font-display font-bold">New Next of Kin</h3>
                  </div>
                  <form onSubmit={nokForm.handleSubmit(onAddNok)} className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1 block">Full Name *</label>
                        <Input {...nokForm.register("name")} placeholder="Full name" className="h-12 bg-input border-border rounded-xl" />
                        {nokForm.formState.errors.name && <p className="text-destructive text-xs mt-1">{nokForm.formState.errors.name.message as string}</p>}
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1 block">Phone Number *</label>
                        <Input {...nokForm.register("phone")} placeholder="Phone number" className="h-12 bg-input border-border rounded-xl" />
                        {nokForm.formState.errors.phone && <p className="text-destructive text-xs mt-1">{nokForm.formState.errors.phone.message as string}</p>}
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1 block">Email (optional)</label>
                        <Input {...nokForm.register("email")} type="email" placeholder="email@example.com" className="h-12 bg-input border-border rounded-xl" />
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1 block">Relationship *</label>
                        <select {...nokForm.register("relationship")} className="w-full h-12 bg-input border border-border rounded-xl px-4 text-sm text-foreground">
                          <option value="" className="bg-card">Select relationship...</option>
                          {RELATIONSHIP_OPTIONS.map(r => <option key={r} value={r} className="bg-card">{r}</option>)}
                        </select>
                        {nokForm.formState.errors.relationship && <p className="text-destructive text-xs mt-1">{nokForm.formState.errors.relationship.message as string}</p>}
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1 block">
                        Share Inheritance % (optional) — Remaining: {100 - totalPct}%
                      </label>
                      <div className="flex items-center bg-input border border-border rounded-xl px-4 h-12">
                        <Input
                          {...nokForm.register("sharePercentage")}
                          type="number"
                          min={0}
                          max={100 - totalPct}
                          placeholder="0"
                          className="bg-transparent border-none px-0 text-lg font-bold focus-visible:ring-0 h-10 w-20"
                        />
                        <span className="text-muted-foreground font-bold ml-2">%</span>
                        <p className="text-xs text-muted-foreground ml-4">of your AG Shares upon transfer</p>
                      </div>
                    </div>
                    <Button type="submit" disabled={addNok.isPending || nokList.length >= 5} className="w-full h-12 rounded-xl bg-[#D4AF37] hover:bg-[#c9a832] text-black font-bold mt-2">
                      {addNok.isPending ? <Loader2 className="animate-spin" /> : <><Plus className="w-4 h-4 mr-2" /> Add Next of Kin</>}
                    </Button>
                    {nokList.length >= 5 && (
                      <p className="text-xs text-destructive text-center">Maximum of 5 next of kin reached.</p>
                    )}
                  </form>
                </Card>
              )}

              {/* NOK List */}
              {nokList.length > 0 ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-sm uppercase tracking-wider text-muted-foreground">
                      {nokList.length} Next of Kin Registered
                    </h3>
                    <span className="text-xs text-muted-foreground">Total allocation: <span className="font-bold text-gold">{totalPct}%</span></span>
                  </div>
                  {nokList.map((nok: NextOfKinEntry) => (
                    <Card key={nok.id} className="p-5 bg-card border-border rounded-2xl flex items-center gap-4">
                      <div className="w-12 h-12 rounded-full bg-[#D4AF37]/20 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37] font-bold text-lg shrink-0">
                        {nok.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-bold truncate">{nok.name}</p>
                        <p className="text-xs text-muted-foreground">{nok.relationship} · {nok.phone}</p>
                        {nok.email && <p className="text-xs text-muted-foreground">{nok.email}</p>}
                      </div>
                      <div className="text-right shrink-0">
                        {nok.sharePercentage > 0 && (
                          <p className="text-sm font-bold text-gold">{nok.sharePercentage}%</p>
                        )}
                        <p className="text-[10px] text-muted-foreground">{nok.sharePercentage > 0 ? "inheritance" : "no % set"}</p>
                      </div>
                      <button
                        onClick={() => onDeleteNok(nok.id, nok.name)}
                        className="p-2 rounded-xl text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-all"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </Card>
                  ))}
                </div>
              ) : (
                <Card className="p-8 bg-card border-border rounded-3xl text-center">
                  <HeartHandshake className="w-12 h-12 mx-auto mb-3 text-muted-foreground/30" />
                  <p className="font-semibold text-muted-foreground">No next of kin added yet</p>
                  <p className="text-xs text-muted-foreground mt-1">Click "Add Next of Kin" to secure your AG Shares legacy.</p>
                </Card>
              )}

              {/* Transfer Section */}
              {nokList.length > 0 && (
                <Card className="p-6 bg-card border-border rounded-3xl">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="bg-gold/20 p-2 rounded-xl text-gold">
                      <ArrowRightLeft className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="text-xl font-display font-bold">Legacy Transfer</h3>
                      <p className="text-sm text-muted-foreground">Transfer AG Shares to a registered next of kin now.</p>
                    </div>
                  </div>
                  
                  <form onSubmit={transferForm.handleSubmit(onTransfer)} className="space-y-4">
                    <div>
                      <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 block">Select Recipient</label>
                      <select
                        {...transferForm.register("nokId")}
                        className="w-full h-14 bg-input border border-border rounded-xl px-4 text-foreground text-sm"
                      >
                        <option value={0} className="bg-card">Choose next of kin...</option>
                        {nokList.map((n: NextOfKinEntry) => (
                          <option key={n.id} value={n.id} className="bg-card">
                            {n.name} ({n.relationship}){n.sharePercentage > 0 ? ` — ${n.sharePercentage}% allocated` : ""}
                          </option>
                        ))}
                      </select>
                      {transferForm.formState.errors.nokId && <p className="text-destructive text-xs mt-1">Please select a recipient</p>}
                    </div>

                    <div className="bg-muted/40 p-4 rounded-2xl border border-border">
                      <label className="text-xs text-muted-foreground font-semibold uppercase mb-2 block">Amount to Transfer (AG Shares)</label>
                      <div className="flex items-center">
                        <span className="text-xl font-bold text-muted-foreground mr-2">AG</span>
                        <Input
                          {...transferForm.register("sharesAmount")}
                          type="number"
                          step="any"
                          placeholder="0.00"
                          className="h-12 bg-transparent text-2xl font-display font-bold border-none px-0 focus-visible:ring-0 text-foreground"
                        />
                      </div>
                    </div>

                    <Button type="submit" disabled={transferNok.isPending} className="w-full h-14 rounded-xl bg-foreground text-background hover:bg-foreground/90 font-bold">
                      {transferNok.isPending ? <Loader2 className="animate-spin" /> : "Initiate Transfer"}
                    </Button>
                  </form>
                </Card>
              )}

              {/* ── Fund Withdrawal Section ─────────────────────────────── */}
              <Card className="p-6 bg-gradient-to-br from-amber-900/10 to-card border-amber-500/20 rounded-3xl">
                <div className="flex items-center gap-3 mb-6">
                  <div className="bg-amber-500/20 p-2 rounded-xl text-amber-400">
                    <Banknote className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-xl font-display font-bold">Fund Withdrawal</h3>
                    <p className="text-sm text-muted-foreground">Cash out your AG Shares value to your bank account.</p>
                  </div>
                </div>

                {/* Value Breakdown */}
                <div className="bg-muted/40 rounded-2xl p-4 space-y-3 mb-6 border border-border">
                  <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Your Holdings Breakdown</h4>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">AG Shares Balance</span>
                    <span className="font-bold">{sharesOwned.toLocaleString(undefined, { maximumFractionDigits: 4 })} AG</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Current Phase Price</span>
                    <span className="font-bold">₦{pricePerShare.toLocaleString()}/share</span>
                  </div>
                  <div className="border-t border-border pt-3 flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Gross Value</span>
                    <span className="font-bold text-foreground">₦{grossValue.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>
                  </div>
                  <div className="flex items-center justify-between text-red-400">
                    <span className="text-sm font-medium">Admin Fee (10%)</span>
                    <span className="font-bold">− ₦{adminFee.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>
                  </div>
                  <div className="border-t border-border pt-3 flex items-center justify-between">
                    <span className="text-sm font-semibold text-green-400">Net Withdrawal Amount</span>
                    <span className="text-xl font-display font-bold text-green-400">₦{netWithdrawal.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>
                  </div>
                </div>

                {/* Company Account Details */}
                <div className="space-y-3 mb-6">
                  <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Company Account Details</h4>
                  <p className="text-xs text-muted-foreground">Transfer your withdrawal request payment to the account below. Include your AGID in the transfer narration.</p>

                  {[
                    { label: "Bank Name", value: COMPANY_ACCOUNT.bank },
                    { label: "Account Name", value: COMPANY_ACCOUNT.accountName },
                    { label: "Account Number", value: COMPANY_ACCOUNT.accountNumber },
                    { label: "Sort Code", value: COMPANY_ACCOUNT.sortCode },
                  ].map(({ label, value }) => (
                    <div key={label} className="flex items-center justify-between bg-muted/40 rounded-xl px-4 py-3 border border-border">
                      <div>
                        <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">{label}</p>
                        <p className="font-bold text-sm mt-0.5">{value}</p>
                      </div>
                      <button
                        onClick={() => copyField(value, label)}
                        className="p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted transition-all"
                        title={`Copy ${label}`}
                      >
                        {copiedField === label ? (
                          <CheckCircle2 className="w-4 h-4 text-green-400" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  ))}
                </div>

                {/* Notice */}
                <div className="flex items-start gap-3 bg-amber-500/10 border border-amber-500/20 rounded-2xl p-4">
                  <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                  <div className="text-xs text-muted-foreground space-y-1">
                    <p className="font-semibold text-amber-400">Withdrawal Process</p>
                    <p>1. Send your withdrawal request to <span className="font-semibold text-foreground">support@agsmartshares.ng</span> with your AGID.</p>
                    <p>2. Our team will verify your identity and share balance within <span className="font-semibold text-foreground">3–5 business days</span>.</p>
                    <p>3. A 10% administrative fee is deducted from the gross value of your AG Shares.</p>
                    <p>4. The net amount is paid to your registered bank account.</p>
                  </div>
                </div>
              </Card>

            </div>
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}
