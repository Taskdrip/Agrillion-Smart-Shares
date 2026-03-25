import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { 
  useBuyAirtime, 
  useBuyData, 
  useGetDataPlans,
  AirtimeRequestNetwork,
  DataRequestNetwork
} from "@workspace/api-client-react";
import { AppLayout } from "@/components/layout/app-layout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, Smartphone, Wifi, TrendingUp } from "lucide-react";

const networks = [
  { id: "mtn", name: "MTN", color: "bg-yellow-500", text: "text-yellow-500" },
  { id: "airtel", name: "Airtel", color: "bg-red-500", text: "text-red-500" },
  { id: "glo", name: "GLO", color: "bg-green-600", text: "text-green-600" },
  { id: "9mobile", name: "9mobile", color: "bg-teal-600", text: "text-teal-600" },
];

const airtimeSchema = z.object({
  network: z.enum(["mtn", "airtel", "glo", "9mobile"]),
  phone: z.string().min(10, "Valid phone number required"),
  amount: z.coerce.number().min(50).max(50000),
  payWithShares: z.boolean().default(false)
});

const dataSchema = z.object({
  network: z.enum(["mtn", "airtel", "glo", "9mobile"]),
  phone: z.string().min(10),
  planCode: z.string().min(1, "Select a data plan"),
  amount: z.coerce.number(),
  payWithShares: z.boolean().default(false)
});

export default function Telecom() {
  const { toast } = useToast();
  const buyAirtime = useBuyAirtime();
  const buyData = useBuyData();
  
  const [selectedNetwork, setSelectedNetwork] = useState<AirtimeRequestNetwork>("mtn");
  
  // Only fetch data plans when on Data tab and network is selected
  const { data: dataPlansObj, isLoading: loadingPlans } = useGetDataPlans({ network: selectedNetwork });
  const dataPlans = dataPlansObj?.plans || [];

  const airtimeForm = useForm<z.infer<typeof airtimeSchema>>({
    resolver: zodResolver(airtimeSchema),
    defaultValues: { network: "mtn", payWithShares: false }
  });

  const dataForm = useForm<z.infer<typeof dataSchema>>({
    resolver: zodResolver(dataSchema),
    defaultValues: { network: "mtn", payWithShares: false }
  });

  const onAirtimeSubmit = async (data: z.infer<typeof airtimeSchema>) => {
    try {
      const res = await buyAirtime.mutateAsync({ data });
      toast({ 
        title: "Airtime Successful", 
        description: `Purchased ₦${data.amount} for ${data.phone}. Earned ${res.sharesEarned.toFixed(4)} AG shares!` 
      });
      airtimeForm.reset({ ...data, amount: 0, phone: "" });
    } catch (err: any) {
      toast({ title: "Transaction Failed", description: err.message, variant: "destructive" });
    }
  };

  const onDataSubmit = async (formData: z.infer<typeof dataSchema>) => {
    try {
      const res = await buyData.mutateAsync({ data: formData });
      toast({ 
        title: "Data Successful", 
        description: `Data purchased for ${formData.phone}. Earned ${res.sharesEarned.toFixed(4)} AG shares!` 
      });
      dataForm.reset({ ...formData, planCode: "", phone: "" });
    } catch (err: any) {
      toast({ title: "Transaction Failed", description: err.message, variant: "destructive" });
    }
  };

  const renderNetworkSelector = (form: any, isData = false) => (
    <div className="grid grid-cols-4 gap-2 mb-6">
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
            className={`flex flex-col items-center justify-center py-3 rounded-xl border transition-all ${
              isSelected ? `border-${net.color.split('-')[1]}-500 bg-secondary/50` : 'border-white/5 bg-black/20 hover:bg-secondary/30'
            }`}
          >
            <div className={`w-8 h-8 rounded-full ${net.color} flex items-center justify-center font-bold text-white mb-2 shadow-lg`}>
              {net.name[0]}
            </div>
            <span className="text-xs font-semibold">{net.name}</span>
          </button>
        );
      })}
    </div>
  );

  return (
    <AppLayout>
      <div className="max-w-2xl mx-auto space-y-8">
        <div>
          <h1 className="text-3xl font-display font-bold">Airtime & Data</h1>
          <p className="text-muted-foreground mt-1">Get 1% discount auto-converted to AG Shares on every purchase.</p>
        </div>

        <Tabs defaultValue="airtime" className="w-full">
          <TabsList className="w-full bg-card p-1 rounded-xl border border-white/5 mb-6 h-14">
            <TabsTrigger value="airtime" className="w-1/2 rounded-lg data-[state=active]:bg-secondary text-base">
              <Smartphone className="w-4 h-4 mr-2" /> Airtime
            </TabsTrigger>
            <TabsTrigger value="data" className="w-1/2 rounded-lg data-[state=active]:bg-secondary text-base">
              <Wifi className="w-4 h-4 mr-2" /> Data
            </TabsTrigger>
          </TabsList>

          <TabsContent value="airtime">
            <Card className="p-6 bg-card border-white/5">
              <form onSubmit={airtimeForm.handleSubmit(onAirtimeSubmit)} className="space-y-4">
                {renderNetworkSelector(airtimeForm)}
                
                <div>
                  <label className="text-sm font-medium mb-1 block">Phone Number</label>
                  <Input {...airtimeForm.register("phone")} placeholder="080..." className="h-14 bg-black/40 text-lg rounded-xl" />
                </div>
                
                <div>
                  <label className="text-sm font-medium mb-1 block">Amount (₦)</label>
                  <Input {...airtimeForm.register("amount")} type="number" placeholder="1000" className="h-14 bg-black/40 text-lg rounded-xl font-bold text-primary" />
                </div>

                {/* Preview Box */}
                {airtimeForm.watch("amount") > 0 && (
                  <div className="bg-primary/10 border border-primary/20 rounded-xl p-4 mt-4 flex items-start gap-3">
                    <TrendingUp className="w-5 h-5 text-primary mt-0.5" />
                    <div>
                      <p className="text-sm text-primary font-semibold">You will earn shares!</p>
                      <p className="text-xs text-primary/80 mt-1">
                        ₦{(airtimeForm.watch("amount") * 0.01).toFixed(2)} discount will be auto-converted to AG Shares at the current market price. Plus 0.5% cashback!
                      </p>
                    </div>
                  </div>
                )}

                <Button 
                  type="submit" 
                  disabled={buyAirtime.isPending} 
                  className="w-full h-14 rounded-xl bg-primary hover:bg-primary/90 text-lg font-bold shadow-lg shadow-primary/20 mt-6"
                >
                  {buyAirtime.isPending ? <Loader2 className="animate-spin w-6 h-6" /> : "Buy Airtime"}
                </Button>
              </form>
            </Card>
          </TabsContent>

          <TabsContent value="data">
            <Card className="p-6 bg-card border-white/5">
              <form onSubmit={dataForm.handleSubmit(onDataSubmit)} className="space-y-4">
                {renderNetworkSelector(dataForm, true)}
                
                <div>
                  <label className="text-sm font-medium mb-1 block">Phone Number</label>
                  <Input {...dataForm.register("phone")} placeholder="080..." className="h-14 bg-black/40 text-lg rounded-xl" />
                </div>
                
                <div>
                  <label className="text-sm font-medium mb-1 block">Select Data Plan</label>
                  <div className="relative">
                    <select 
                      {...dataForm.register("planCode")}
                      className="w-full h-14 bg-black/40 border border-border rounded-xl px-4 appearance-none focus:outline-none focus:border-primary text-foreground"
                      onChange={(e) => {
                        const plan = dataPlans.find(p => p.code === e.target.value);
                        if (plan) dataForm.setValue("amount", plan.amount);
                      }}
                    >
                      <option value="">Choose a plan...</option>
                      {loadingPlans ? (
                        <option disabled>Loading plans...</option>
                      ) : (
                        dataPlans.map(plan => (
                          <option key={plan.code} value={plan.code}>
                            {plan.name} - ₦{plan.amount}
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                </div>

                {dataForm.watch("amount") > 0 && (
                  <div className="bg-primary/10 border border-primary/20 rounded-xl p-4 mt-4 flex items-start gap-3">
                    <TrendingUp className="w-5 h-5 text-primary mt-0.5" />
                    <div>
                      <p className="text-sm text-primary font-semibold">You will earn shares!</p>
                      <p className="text-xs text-primary/80 mt-1">
                        ₦{(dataForm.watch("amount") * 0.01).toFixed(2)} discount will be auto-converted to AG Shares!
                      </p>
                    </div>
                  </div>
                )}

                <Button 
                  type="submit" 
                  disabled={buyData.isPending || !dataForm.watch("planCode")} 
                  className="w-full h-14 rounded-xl bg-primary hover:bg-primary/90 text-lg font-bold shadow-lg shadow-primary/20 mt-6"
                >
                  {buyData.isPending ? <Loader2 className="animate-spin w-6 h-6" /> : "Buy Data"}
                </Button>
              </form>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}
