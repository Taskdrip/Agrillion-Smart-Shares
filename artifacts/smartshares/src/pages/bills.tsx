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
    { code: "dstv-padi",    label: "Padi — ₦4,400/mo",    amount: 4400 },
    { code: "dstv-yanga",   label: "Yanga — ₦6,000/mo",   amount: 6000 },
    { code: "dstv-confam",  label: "Confam — ₦11,000/mo", amount: 11000 },
    { code: "dstv-compact", label: "Compact — ₦19,000/mo", amount: 19000 },
    { code: "dstv-complus", label: "Compact+ — ₦30,000/mo", amount: 30000 },
    { code: "dstv-premium", label: "Premium — ₦44,500/mo (incl. Showmax)", amount: 44500 },
  ],
  gotv: [
    { code: "gotv-smallie", label: "Smallie — ₦1,900/mo (Basic local)",    amount: 1900 },
    { code: "gotv-jinja",   label: "Jinja — ₦3,900/mo (Sports & Movies)",  amount: 3900 },
    { code: "gotv-jolli",   label: "Jolli — ₦5,800/mo (Family)",           amount: 5800 },
    { code: "gotv-max",     label: "Max — ₦8,500/mo (Wide variety)",       amount: 8500 },
    { code: "gotv-supa",    label: "Supa — ₦11,400/mo (EPL + Premium)",    amount: 11400 },
    { code: "gotv-supaplus",label: "Supa+ — ₦16,800/mo (Premier League + Kids)", amount: 16800 },
  ],
  startimes: [
    { code: "st-nova-dish-mo",    label: "Nova Dish — ₦2,100/month",        amount: 2100 },
    { code: "st-nova-ant-mo",     label: "Nova Antenna — ₦2,100/month",     amount: 2100 },
    { code: "st-basic-ant-mo",    label: "Basic Antenna — ₦4,000/month",    amount: 4000 },
    { code: "st-basic-dish-mo",   label: "Basic Dish — ₦5,100/month",       amount: 5100 },
    { code: "st-classic-ant-mo",  label: "Classic Antenna — ₦6,000/month",  amount: 6000 },
    { code: "st-classic-dish-mo", label: "Classic Dish — ₦7,400/month",     amount: 7400 },
    { code: "st-super-ant-mo",    label: "Super Antenna — ₦9,500/month",    amount: 9500 },
    { code: "st-super-dish-mo",   label: "Super Dish — ₦9,800/month",       amount: 9800 },
    { code: "st-global-dish-mo",  label: "Global Dish — ₦21,000/month",     amount: 21000 },
    { code: "st-chinese-dish-mo", label: "Chinese Dish — ₦21,000/month",    amount: 21000 },
    { code: "st-nova-ant-wk",     label: "Nova Antenna — ₦700/week",        amount: 700 },
    { code: "st-nova-dish-wk",    label: "Nova Dish — ₦700/week",           amount: 700 },
    { code: "st-basic-ant-wk",    label: "Basic Antenna — ₦1,400/week",     amount: 1400 },
    { code: "st-basic-dish-wk",   label: "Basic Dish — ₦1,700/week",        amount: 1700 },
    { code: "st-classic-ant-wk",  label: "Classic Antenna — ₦2,000/week",   amount: 2000 },
    { code: "st-classic-dish-wk", label: "Classic Dish — ₦2,500/week",      amount: 2500 },
    { code: "st-super-ant-wk",    label: "Super Antenna — ₦3,200/week",     amount: 3200 },
    { code: "st-super-dish-wk",   label: "Super Dish — ₦3,300/week",        amount: 3300 },
    { code: "st-global-dish-wk",  label: "Global Dish — ₦7,000/week",       amount: 7000 },
    { code: "st-shs-wk1",         label: "SHS Weekly — ₦2,800",             amount: 2800 },
    { code: "st-shs-wk2",         label: "SHS Weekly — ₦4,900",             amount: 4900 },
    { code: "st-shs-wk3",         label: "SHS Weekly — ₦9,100",             amount: 9100 },
    { code: "st-shs-mo1",         label: "SHS Monthly — ₦12,000",           amount: 12000 },
    { code: "st-shs-mo2",         label: "SHS Monthly — ₦19,800",           amount: 19800 },
    { code: "st-shs-mo3",         label: "SHS Monthly — ₦21,000",           amount: 21000 },
    { code: "st-shs-mo4",         label: "SHS Monthly — ₦39,000",           amount: 39000 },
  ],
  showmax: [
    { code: "showmax-mobile",        label: "GE Mobile — ₦2,000/mo",                   amount: 2000 },
    { code: "showmax-all-devices",   label: "GE All Devices — ₦4,500/mo",              amount: 4500 },
    { code: "showmax-pl-mobile",     label: "Premier League Mobile — ₦3,600/mo",       amount: 3600 },
    { code: "showmax-mobile-pl",     label: "GE Mobile + PL Mobile — ₦4,500/mo",      amount: 4500 },
    { code: "showmax-all-pl",        label: "GE All Devices + PL Mobile — ₦6,500/mo", amount: 6500 },
    { code: "showmax-6mo-all",       label: "GE All Devices — 6 Months ₦17,550",      amount: 17550 },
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
    defaultValues: { provider: "dstv", smartcard: "", planCode: "dstv-yanga", amount: 6000 }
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

  const onPackageChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const code = e.target.value;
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
  const tvAmt = Number(tvForm.watch("amount")) || 0;

  return (
    <AppLayout>
      <div className="max-w-2xl mx-auto space-y-6 pb-24 md:pb-0">
        <div>
          <h1 className="text-3xl font-display font-bold">Pay Bills</h1>
          <p className="text-muted-foreground mt-1">Pay bills and earn AG Shares instantly — 1% bonus right now.</p>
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
                      <span className="text-sm font-medium capitalize">{type}</span>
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
                        ~{(powerAmt * 0.01).toFixed(2)} AG from 1% discount + <span className="font-bold text-gold">{(powerAmt * 0.01).toFixed(2)} AG</span> tx bonus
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

                {/* Package selector dropdown */}
                <div>
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 block">Select Package</label>
                  <select
                    value={tvForm.watch("planCode")}
                    onChange={onPackageChange}
                    className="w-full h-14 bg-black/40 border border-white/10 rounded-xl px-4 text-white text-sm"
                  >
                    {packages.map(pkg => (
                      <option key={pkg.code} value={pkg.code} className="bg-black">{pkg.label}</option>
                    ))}
                  </select>
                </div>

                {/* Selected package amount display */}
                {tvAmt > 0 && (
                  <div className="bg-blue-900/20 border border-blue-500/20 rounded-2xl p-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Wifi className="w-5 h-5 text-blue-400 shrink-0" />
                      <div>
                        <p className="text-sm text-blue-300 font-bold">Total to pay</p>
                        <p className="text-xs text-blue-300/70 mt-0.5">
                          + up to <span className="font-bold text-gold">{(tvAmt * 0.01).toFixed(2)} AG</span> bonus shares
                        </p>
                      </div>
                    </div>
                    <p className="text-2xl font-display font-bold text-gold">₦{tvAmt.toLocaleString()}</p>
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
