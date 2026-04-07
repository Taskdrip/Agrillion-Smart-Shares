import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { 
  useBuyAirtime, 
  useBuyData, 
  useGetDataPlans,
  AirtimeRequestNetwork
} from "@workspace/api-client-react";
import { useAuth } from "@/lib/auth-provider";
import { AppLayout } from "@/components/layout/app-layout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, Smartphone, Wifi, TrendingUp, CheckCircle2, User, Users } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const networks = [
  { id: "mtn", name: "MTN", color: "bg-[#FFCC00]", text: "text-black", border: "border-[#FFCC00]" },
  { id: "airtel", name: "Airtel", color: "bg-[#FF0000]", text: "text-white", border: "border-[#FF0000]" },
  { id: "glo", name: "GLO", color: "bg-[#009933]", text: "text-white", border: "border-[#009933]" },
  { id: "9mobile", name: "9mobile", color: "bg-[#006600]", text: "text-white", border: "border-[#006600]" },
];

const airtimeSchema = z.object({
  network: z.enum(["mtn", "airtel", "glo", "9mobile"]),
  phone: z.string().min(10, "Valid phone number required"),
  amount: z.coerce.number().min(50, "Min amount is ₦50").max(50000),
  payWithShares: z.boolean().default(false)
});

const dataSchema = z.object({
  network: z.enum(["mtn", "airtel", "glo", "9mobile"]),
  phone: z.string().min(10),
  planCode: z.string().min(1, "Select a data plan"),
  amount: z.coerce.number(),
  payWithShares: z.boolean().default(false)
});

function RecipientToggle({ forSelf, onChange }: { forSelf: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex bg-muted/50 p-1 rounded-2xl border border-border mb-4">
      <button
        type="button"
        onClick={() => onChange(true)}
        className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold transition-all ${
          forSelf ? "bg-primary text-white shadow-md" : "text-muted-foreground hover:text-foreground"
        }`}
      >
        <User className="w-4 h-4" /> For Myself
      </button>
      <button
        type="button"
        onClick={() => onChange(false)}
        className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold transition-all ${
          !forSelf ? "bg-accent text-black shadow-md" : "text-muted-foreground hover:text-foreground"
        }`}
      >
        <Users className="w-4 h-4" /> For Someone Else
      </button>
    </div>
  );
}

export default function Telecom() {
  const { toast } = useToast();
  const { user } = useAuth();
  const buyAirtime = useBuyAirtime();
  const buyData = useBuyData();
  
  const [selectedNetwork, setSelectedNetwork] = useState<AirtimeRequestNetwork>("mtn");
  const [successData, setSuccessData] = useState<{shares: number, bonus: number, amount: number, type: string} | null>(null);
  const [airtimeForSelf, setAirtimeForSelf] = useState(true);
  const [dataForSelf, setDataForSelf] = useState(true);
  
  const { data: dataPlansObj, isLoading: loadingPlans } = useGetDataPlans({ network: selectedNetwork });
  const dataPlans = dataPlansObj?.plans || [];

  const airtimeForm = useForm<z.infer<typeof airtimeSchema>>({
    resolver: zodResolver(airtimeSchema),
    defaultValues: { network: "mtn", payWithShares: false, phone: user?.phone || "" }
  });

  const dataForm = useForm<z.infer<typeof dataSchema>>({
    resolver: zodResolver(dataSchema),
    defaultValues: { network: "mtn", payWithShares: false, phone: user?.phone || "" }
  });

  const handleAirtimeForSelfChange = (v: boolean) => {
    setAirtimeForSelf(v);
    airtimeForm.setValue("phone", v ? (user?.phone || "") : "");
    if (!v) setTimeout(() => document.getElementById("airtime-phone")?.focus(), 100);
  };

  const handleDataForSelfChange = (v: boolean) => {
    setDataForSelf(v);
    dataForm.setValue("phone", v ? (user?.phone || "") : "");
    if (!v) setTimeout(() => document.getElementById("data-phone")?.focus(), 100);
  };

  const showSuccess = (shares: number, bonus: number, amount: number, type: string) => {
    setSuccessData({ shares, bonus, amount, type });
    setTimeout(() => setSuccessData(null), 6000);
  };

  const onAirtimeSubmit = async (data: z.infer<typeof airtimeSchema>) => {
    try {
      const res = await buyAirtime.mutateAsync({ data });
      showSuccess(res.sharesEarned, res.bonusShares || 0, data.amount, "Airtime");
      airtimeForm.reset({ ...data, amount: 0, phone: airtimeForSelf ? (user?.phone || "") : "" });
    } catch (err: any) {
      toast({ title: "Transaction Failed", description: err.message, variant: "destructive" });
    }
  };

  const onDataSubmit = async (formData: z.infer<typeof dataSchema>) => {
    try {
      const res = await buyData.mutateAsync({ data: formData });
      showSuccess(res.sharesEarned, res.bonusShares || 0, formData.amount, "Data");
      dataForm.reset({ ...formData, planCode: "", phone: dataForSelf ? (user?.phone || "") : "" });
    } catch (err: any) {
      toast({ title: "Transaction Failed", description: err.message, variant: "destructive" });
    }
  };

  const renderNetworkSelector = (form: any, isData = false) => (
    <div className="grid grid-cols-4 gap-3 mb-6">
      {networks.map((net) => {
        const isSelected = form.watch("network") === net.id;
        return (
          <button
            key={net.id}
            type="button"
            onClick={() => {
              form.setValue("network", net.id);
              setSelectedNetwork(net.id as AirtimeRequestNetwork);
              if (isData) form.setValue("planCode", "");
            }}
            className={`flex flex-col items-center justify-center p-3 rounded-2xl border-2 transition-all ${
              isSelected ? `${net.border} bg-white/5 scale-105 shadow-lg` : 'border-border bg-muted/40 hover:bg-muted hover:border-primary/30'
            }`}
          >
            <div className={`w-10 h-10 rounded-full ${net.color} flex items-center justify-center font-bold ${net.text} mb-2 shadow-md`}>
              {net.name[0]}
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{net.name}</span>
          </button>
        );
      })}
    </div>
  );

  return (
    <AppLayout>
      <div className="max-w-2xl mx-auto space-y-6 pb-24 md:pb-0 relative">
        
        <AnimatePresence>
          {successData && (
            <motion.div 
              initial={{ opacity: 0, y: -50 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -50 }}
              className="absolute -top-4 left-0 right-0 z-50 p-4 bg-gradient-to-r from-primary to-accent rounded-2xl shadow-2xl flex items-center gap-4"
            >
              <div className="bg-muted p-2 rounded-full text-foreground">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div className="text-black flex-1">
                <p className="font-bold text-lg">{successData.type} Successful!</p>
                <div className="flex gap-4 mt-1 flex-wrap">
                  <span className="text-sm font-medium">
                    Discount: <span className="font-display font-bold">{successData.shares.toFixed(4)} AG</span>
                  </span>
                  {successData.bonus > 0 && (
                    <span className="text-sm font-medium">
                      Tx Bonus: <span className="font-display font-bold">+{successData.bonus.toFixed(4)} AG</span>
                    </span>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="bg-primary/10 border border-primary/20 rounded-3xl p-6 relative overflow-hidden">
          <div className="absolute right-0 top-0 w-32 h-32 bg-primary/20 rounded-full blur-3xl"></div>
          <div className="flex items-start gap-4 relative z-10">
            <div className="bg-primary p-3 rounded-2xl shadow-lg shadow-primary/20">
              <TrendingUp className="w-8 h-8 text-foreground" />
            </div>
            <div>
              <h1 className="text-2xl font-display font-bold mb-1">Spend to Earn</h1>
              <p className="text-primary/90 text-sm font-medium">
                Buy airtime/data — get <span className="text-gold font-bold">1–10% discount</span> converted to AG Shares automatically. Turn Your <span className="text-primary font-extrabold uppercase">Discounts</span> Into <span className="text-gold font-extrabold uppercase">Assets</span>.
              </p>
            </div>
          </div>
        </div>

        <Tabs defaultValue="airtime" className="w-full">
          <TabsList className="w-full bg-muted/50 p-1.5 rounded-2xl border border-border mb-6 h-16">
            <TabsTrigger value="airtime" className="w-1/2 rounded-xl data-[state=active]:bg-card data-[state=active]:text-foreground text-base font-semibold data-[state=active]:shadow-lg">
              <Smartphone className="w-5 h-5 mr-2 text-primary" /> Airtime
            </TabsTrigger>
            <TabsTrigger value="data" className="w-1/2 rounded-xl data-[state=active]:bg-card data-[state=active]:text-foreground text-base font-semibold data-[state=active]:shadow-lg">
              <Wifi className="w-5 h-5 mr-2 text-accent" /> Data
            </TabsTrigger>
          </TabsList>

          <TabsContent value="airtime">
            <Card className="p-6 bg-card border-border rounded-3xl shadow-xl">
              <form onSubmit={airtimeForm.handleSubmit(onAirtimeSubmit)} className="space-y-5">
                {renderNetworkSelector(airtimeForm)}

                <RecipientToggle forSelf={airtimeForSelf} onChange={handleAirtimeForSelfChange} />
                
                <div className="bg-muted/40 rounded-2xl p-4 border border-border">
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 block">
                    {airtimeForSelf ? "Your Phone Number" : "Recipient's Phone Number"}
                  </label>
                  <Input
                    id="airtime-phone"
                    {...airtimeForm.register("phone")}
                    placeholder="080..."
                    readOnly={airtimeForSelf && !!user?.phone}
                    className={`h-12 bg-transparent text-xl font-bold border-none px-0 focus-visible:ring-0 placeholder:text-foreground/20 ${airtimeForSelf && user?.phone ? "text-muted-foreground" : "text-foreground"}`}
                  />
                  {!airtimeForSelf && (
                    <p className="text-[10px] text-accent mt-1 font-medium">Enter the phone number you want to recharge</p>
                  )}
                  {airtimeForm.formState.errors.phone && <p className="text-destructive text-xs mt-1">{airtimeForm.formState.errors.phone.message}</p>}
                </div>
                
                <div className="bg-muted/40 rounded-2xl p-4 border border-border">
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 block">Amount (₦)</label>
                  <div className="flex items-center">
                    <span className="text-2xl font-bold text-muted-foreground mr-2">₦</span>
                    <Input {...airtimeForm.register("amount")} type="number" placeholder="1000" className="h-12 bg-transparent text-3xl font-display font-bold border-none px-0 focus-visible:ring-0 text-gold placeholder:text-foreground/10" />
                  </div>
                  {airtimeForm.formState.errors.amount && <p className="text-destructive text-xs mt-1">{airtimeForm.formState.errors.amount.message}</p>}
                </div>

                <Button 
                  type="submit" 
                  disabled={buyAirtime.isPending} 
                  className="w-full h-16 rounded-2xl bg-primary hover:bg-primary/90 text-white text-lg font-bold shadow-[0_0_20px_rgba(0,135,81,0.3)] mt-6"
                >
                  {buyAirtime.isPending ? <Loader2 className="animate-spin w-6 h-6" /> : `Recharge ${airtimeForSelf ? "My Line" : "Their Line"} & Earn Shares`}
                </Button>
              </form>
            </Card>
          </TabsContent>

          <TabsContent value="data">
            <Card className="p-6 bg-card border-border rounded-3xl shadow-xl">
              <form onSubmit={dataForm.handleSubmit(onDataSubmit)} className="space-y-5">
                {renderNetworkSelector(dataForm, true)}

                <RecipientToggle forSelf={dataForSelf} onChange={handleDataForSelfChange} />
                
                <div className="bg-muted/40 rounded-2xl p-4 border border-border">
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 block">
                    {dataForSelf ? "Your Phone Number" : "Recipient's Phone Number"}
                  </label>
                  <Input
                    id="data-phone"
                    {...dataForm.register("phone")}
                    placeholder="080..."
                    readOnly={dataForSelf && !!user?.phone}
                    className={`h-12 bg-transparent text-xl font-bold border-none px-0 focus-visible:ring-0 placeholder:text-foreground/20 ${dataForSelf && user?.phone ? "text-muted-foreground" : "text-foreground"}`}
                  />
                  {!dataForSelf && (
                    <p className="text-[10px] text-accent mt-1 font-medium">Enter the phone number to receive data</p>
                  )}
                  {dataForm.formState.errors.phone && <p className="text-destructive text-xs mt-1">{dataForm.formState.errors.phone.message}</p>}
                </div>
                
                <div className="bg-muted/40 rounded-2xl p-4 border border-border">
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 block">Select Data Plan</label>
                  <div className="relative">
                    <select 
                      {...dataForm.register("planCode")}
                      className="w-full h-12 bg-transparent text-lg font-bold border-none px-0 focus:outline-none focus:ring-0 text-foreground appearance-none"
                      onChange={(e) => {
                        const plan = dataPlans.find(p => p.code === e.target.value);
                        if (plan) dataForm.setValue("amount", plan.amount);
                        dataForm.setValue("planCode", e.target.value);
                      }}
                    >
                      <option value="" className="bg-card">Choose a plan...</option>
                      {loadingPlans ? (
                        <option disabled className="bg-card">Loading plans...</option>
                      ) : (
                        dataPlans.map(plan => (
                          <option key={plan.code} value={plan.code} className="bg-card py-2">
                            {plan.name} - ₦{plan.amount}
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                  {dataForm.formState.errors.planCode && <p className="text-destructive text-xs mt-1">{dataForm.formState.errors.planCode.message}</p>}
                </div>

                <Button 
                  type="submit" 
                  disabled={buyData.isPending || !dataForm.watch("planCode")} 
                  className="w-full h-16 rounded-2xl bg-accent hover:bg-accent/90 text-black text-lg font-bold shadow-[0_0_20px_rgba(212,175,55,0.3)] mt-6"
                >
                  {buyData.isPending ? <Loader2 className="animate-spin w-6 h-6" /> : `Buy Data for ${dataForSelf ? "Myself" : "Someone Else"} & Earn Shares`}
                </Button>
              </form>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}
