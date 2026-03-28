import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { usePayElectricity, usePayTv } from "@workspace/api-client-react";
import { AppLayout } from "@/components/layout/app-layout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, Zap, Tv, TrendingUp, Wifi } from "lucide-react";

const DISCOS = [
  { value: "ikeja",        label: "Ikeja Electric (IKEDC) — Lagos" },
  { value: "eko",          label: "Eko Electric (EKEDC) — Lagos" },
  { value: "abuja",        label: "Abuja Electric (AEDC) — FCT" },
  { value: "portharcourt", label: "Port Harcourt Electric (PHEDC)" },
  { value: "enugu",        label: "Enugu Electric (EEDC)" },
  { value: "ibadan",       label: "Ibadan Electric (IBEDC)" },
  { value: "benin",        label: "Benin Electric (BEDC)" },
  { value: "kano",         label: "Kano Electric (KEDCO)" },
  { value: "jos",          label: "Jos Electric (JED)" },
  { value: "yola",         label: "Yola Electric (YEDC)" },
  { value: "kaduna",       label: "Kaduna Electric (KAEDCO)" },
];

const TV_PROVIDERS = [
  { value: "dstv",      label: "DStv",      icon: "📡", idLabel: "Smartcard / IUC Number" },
  { value: "gotv",      label: "GOtv",      icon: "📺", idLabel: "IUC Number" },
  { value: "startimes", label: "StarTimes", icon: "⭐", idLabel: "Smartcard Number" },
  { value: "showmax",   label: "Showmax",   icon: "🎬", idLabel: "Phone or Email" },
];

const TV_PACKAGES: Record<string, Array<{ code: string; label: string; amount: number }>> = {
  dstv: [
    { code: "dstv-padi",     label: "Padi — ₦2,500/mo",    amount: 2500 },
    { code: "dstv-yanga",    label: "Yanga — ₦3,500/mo",   amount: 3500 },
    { code: "dstv-confam",   label: "Confam — ₦7,000/mo",  amount: 7000 },
    { code: "dstv-compact",  label: "Compact — ₦15,700/mo", amount: 15700 },
    { code: "dstv-complus",  label: "Compact+ — ₦25,000/mo", amount: 25000 },
    { code: "dstv-premium",  label: "Premium — ₦37,000/mo", amount: 37000 },
  ],
  gotv: [
    { code: "gotv-smallie",  label: "Smallie — ₦1,575/mo",  amount: 1575 },
    { code: "gotv-jinja",    label: "Jinja — ₦2,715/mo",    amount: 2715 },
    { code: "gotv-jolli",    label: "Jolli — ₦4,115/mo",    amount: 4115 },
    { code: "gotv-max",      label: "Max — ₦7,600/mo",      amount: 7600 },
    { code: "gotv-supa",     label: "Supa — ₦12,500/mo",    amount: 12500 },
  ],
  startimes: [
    { code: "startimes-nova",     label: "Nova — ₦1,700/mo",    amount: 1700 },
    { code: "startimes-basic",    label: "Basic — ₦2,500/mo",   amount: 2500 },
    { code: "startimes-smart",    label: "Smart — ₦3,800/mo",   amount: 3800 },
    { code: "startimes-classic",  label: "Classic — ₦5,100/mo", amount: 5100 },
    { code: "startimes-super",    label: "Super — ₦7,600/mo",   amount: 7600 },
  ],
  showmax: [
    { code: "showmax-mobile",  label: "Mobile — ₦1,200/mo",     amount: 1200 },
    { code: "showmax-standard", label: "Standard — ₦2,900/mo",  amount: 2900 },
    { code: "showmax-standard-sports", label: "Standard + Sports — ₦4,700/mo", amount: 4700 },
    { code: "showmax-mobile-sports",   label: "Mobile + Sports — ₦3,000/mo",  amount: 3000 },
  ],
};

export default function Bills() {
  const { toast } = useToast();
  const payPower = usePayElectricity();
  const payTv = usePayTv();

  const [selectedProvider, setSelectedProvider] = useState("dstv");

  const powerForm = useForm({
    defaultValues: { disco: "ikeja", meterNumber: "", amount: 1000, meterType: "prepaid" }
  });

  const tvForm = useForm({
    defaultValues: { provider: "dstv", smartcard: "", planCode: "dstv-yanga", amount: 3500 }
  });

  const currentProvider = TV_PROVIDERS.find(p => p.value === selectedProvider)!;
  const packages = TV_PACKAGES[selectedProvider] || [];

  const onProviderChange = (val: string) => {
    setSelectedProvider(val);
    tvForm.setValue("provider", val);
    const firstPkg = TV_PACKAGES[val]?.[0];
    if (firstPkg) {
      tvForm.setValue("planCode", firstPkg.code);
      tvForm.setValue("amount", firstPkg.amount);
    }
  };

  const onPackageChange = (code: string) => {
    tvForm.setValue("planCode", code);
    const pkg = packages.find(p => p.code === code);
    if (pkg) tvForm.setValue("amount", pkg.amount);
  };

  const onPowerSubmit = async (data: any) => {
    try {
      const res = await payPower.mutateAsync({ data: { ...data, amount: Number(data.amount) } });
      const total = (res.sharesEarned + (res.bonusShares || 0)).toFixed(4);
      toast({ title: "Electricity Paid!", description: `Token generated. Earned ${total} AG Shares!` });
      powerForm.reset();
    } catch (e: any) {
      toast({ title: "Failed", description: e.message, variant: "destructive" });
    }
  };

  const onTvSubmit = async (data: any) => {
    try {
      const res = await payTv.mutateAsync({ data: { ...data, amount: Number(data.amount) } });
      const total = (res.sharesEarned + (res.bonusShares || 0)).toFixed(4);
      toast({ title: "Subscription Active!", description: `Earned ${total} AG Shares!` });
      tvForm.reset();
    } catch (e: any) {
      toast({ title: "Failed", description: e.message, variant: "destructive" });
    }
  };

  const powerAmt = Number(powerForm.watch("amount")) || 0;

  return (
    <AppLayout>
      <div className="max-w-2xl mx-auto space-y-6 pb-24 md:pb-0">
        <div>
          <h1 className="text-3xl font-display font-bold text-white">Pay Bills</h1>
          <p className="text-muted-foreground mt-1">Pay bills and earn AG Shares instantly — up to 10% bonus right now.</p>
        </div>

        <Tabs defaultValue="power" className="w-full">
          <TabsList className="w-full bg-black/50 p-1.5 rounded-2xl border border-white/5 mb-6 h-16">
            <TabsTrigger value="power" className="w-1/2 rounded-xl data-[state=active]:bg-card data-[state=active]:text-white text-base font-semibold">
              <Zap className="w-5 h-5 mr-2 text-yellow-400" /> Electricity
            </TabsTrigger>
            <TabsTrigger value="tv" className="w-1/2 rounded-xl data-[state=active]:bg-card data-[state=active]:text-white text-base font-semibold">
              <Tv className="w-5 h-5 mr-2 text-blue-400" /> TV & Streaming
            </TabsTrigger>
          </TabsList>

          {/* ELECTRICITY TAB */}
          <TabsContent value="power">
            <Card className="p-6 bg-card border-white/5 rounded-3xl shadow-xl">
              <form onSubmit={powerForm.handleSubmit(onPowerSubmit)} className="space-y-5">
                <div>
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 block">Select DISCO</label>
                  <select {...powerForm.register("disco")} className="w-full h-14 bg-black/40 border border-white/10 rounded-xl px-4 text-white text-sm">
                    {DISCOS.map(d => (
                      <option key={d.value} value={d.value} className="bg-black">{d.label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 block">Meter Number</label>
                  <Input {...powerForm.register("meterNumber")} placeholder="Enter meter number" className="h-14 bg-black/40 text-lg rounded-xl border-white/10" />
                </div>

                <div className="flex gap-6">
                  {["prepaid", "postpaid"].map(type => (
                    <label key={type} className="flex items-center gap-2 cursor-pointer">
                      <input type="radio" {...powerForm.register("meterType")} value={type} className="accent-primary w-4 h-4" />
                      <span className="text-sm font-medium text-white capitalize">{type}</span>
                    </label>
                  ))}
                </div>

                <div>
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 block">Amount (₦)</label>
                  <div className="relative bg-black/40 rounded-xl border border-white/10 flex items-center px-4">
                    <span className="text-2xl font-bold text-muted-foreground mr-2">₦</span>
                    <Input {...powerForm.register("amount")} type="number" className="h-14 bg-transparent text-3xl font-display font-bold border-none px-0 focus-visible:ring-0 text-gold placeholder:text-white/20" />
                  </div>
                </div>

                {powerAmt > 0 && (
                  <div className="bg-primary/10 border border-primary/20 rounded-2xl p-4 flex items-start gap-3">
                    <TrendingUp className="w-5 h-5 text-primary mt-0.5 shrink-0" />
                    <div>
                      <p className="text-sm text-primary font-bold">You'll earn AG Shares!</p>
                      <p className="text-xs text-primary/80 mt-0.5">
                        ~{(powerAmt * 0.01).toFixed(2)} AG from 1% discount + up to <span className="font-bold text-gold">{(powerAmt * 0.10).toFixed(2)} AG</span> transaction bonus
                      </p>
                    </div>
                  </div>
                )}

                <Button type="submit" disabled={payPower.isPending} className="w-full h-16 rounded-2xl bg-yellow-500 hover:bg-yellow-400 text-black text-lg font-bold shadow-[0_0_20px_rgba(234,179,8,0.3)] mt-2">
                  {payPower.isPending ? <Loader2 className="animate-spin w-6 h-6" /> : "Pay Electricity Bill"}
                </Button>
              </form>
            </Card>
          </TabsContent>

          {/* TV & STREAMING TAB */}
          <TabsContent value="tv">
            <Card className="p-6 bg-card border-white/5 rounded-3xl shadow-xl">
              <form onSubmit={tvForm.handleSubmit(onTvSubmit)} className="space-y-5">
                {/* Provider selector */}
                <div>
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3 block">Select Provider</label>
                  <div className="grid grid-cols-4 gap-3">
                    {TV_PROVIDERS.map(p => (
                      <button
                        key={p.value}
                        type="button"
                        onClick={() => onProviderChange(p.value)}
                        className={`flex flex-col items-center justify-center p-3 rounded-2xl border-2 transition-all ${
                          selectedProvider === p.value
                            ? "border-blue-500 bg-blue-500/10 scale-105 shadow-lg"
                            : "border-white/5 bg-black/40 hover:bg-white/5 hover:border-white/20"
                        }`}
                      >
                        <span className="text-2xl mb-1">{p.icon}</span>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-white/80">{p.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Subscriber ID */}
                <div>
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 block">
                    {currentProvider.idLabel}
                  </label>
                  <Input
                    {...tvForm.register("smartcard")}
                    placeholder={selectedProvider === "showmax" ? "Phone number or email" : "Enter your IUC / smartcard number"}
                    className="h-14 bg-black/40 text-lg rounded-xl border-white/10"
                  />
                </div>

                {/* Package selector */}
                <div>
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3 block">Select Package</label>
                  <div className="space-y-2">
                    {packages.map(pkg => {
                      const isSelected = tvForm.watch("planCode") === pkg.code;
                      return (
                        <button
                          key={pkg.code}
                          type="button"
                          onClick={() => onPackageChange(pkg.code)}
                          className={`w-full flex items-center justify-between p-4 rounded-2xl border-2 transition-all text-left ${
                            isSelected
                              ? "border-blue-500 bg-blue-500/10"
                              : "border-white/5 bg-black/30 hover:bg-white/5 hover:border-white/20"
                          }`}
                        >
                          <span className={`font-semibold text-sm ${isSelected ? "text-white" : "text-white/70"}`}>{pkg.label}</span>
                          {isSelected && <span className="text-xs text-blue-400 font-bold">Selected</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {tvForm.watch("amount") > 0 && (
                  <div className="bg-blue-900/20 border border-blue-500/20 rounded-2xl p-4 flex items-start gap-3">
                    <Wifi className="w-5 h-5 text-blue-400 mt-0.5 shrink-0" />
                    <div>
                      <p className="text-sm text-blue-300 font-bold">Earn while you subscribe!</p>
                      <p className="text-xs text-blue-300/70 mt-0.5">
                        Up to <span className="font-bold text-gold">{(Number(tvForm.watch("amount")) * 0.10).toFixed(2)} AG</span> bonus + discount shares on this purchase
                      </p>
                    </div>
                  </div>
                )}

                <Button type="submit" disabled={payTv.isPending || !tvForm.watch("planCode")} className="w-full h-16 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-lg font-bold shadow-[0_0_20px_rgba(59,130,246,0.3)] mt-2">
                  {payTv.isPending ? <Loader2 className="animate-spin w-6 h-6" /> : `Subscribe — ${currentProvider.icon} ${currentProvider.label}`}
                </Button>
              </form>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}
