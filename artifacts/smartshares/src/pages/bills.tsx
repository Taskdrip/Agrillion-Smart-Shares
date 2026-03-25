import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { usePayElectricity, usePayTv } from "@workspace/api-client-react";
import { AppLayout } from "@/components/layout/app-layout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, Zap, Tv, TrendingUp } from "lucide-react";

export default function Bills() {
  const { toast } = useToast();
  const payPower = usePayElectricity();
  const payTv = usePayTv();

  const powerForm = useForm({
    defaultValues: { disco: "ikeja", meterNumber: "", amount: 1000, meterType: "prepaid" }
  });

  const tvForm = useForm({
    defaultValues: { provider: "dstv", smartcard: "", planCode: "dstv-yanga", amount: 3500 }
  });

  const onPowerSubmit = async (data: any) => {
    try {
      const res = await payPower.mutateAsync({ data: { ...data, amount: Number(data.amount) } });
      toast({ title: "Bill Paid", description: `Token: ${res.token || 'Generated'}. Earned ${res.sharesEarned.toFixed(4)} Shares!` });
      powerForm.reset();
    } catch (e: any) {
      toast({ title: "Failed", description: e.message, variant: "destructive" });
    }
  };

  const onTvSubmit = async (data: any) => {
    try {
      const res = await payTv.mutateAsync({ data: { ...data, amount: Number(data.amount) } });
      toast({ title: "Subscription Active", description: `Earned ${res.sharesEarned.toFixed(4)} Shares!` });
      tvForm.reset();
    } catch (e: any) {
      toast({ title: "Failed", description: e.message, variant: "destructive" });
    }
  };

  return (
    <AppLayout>
      <div className="max-w-2xl mx-auto space-y-8">
        <div>
          <h1 className="text-3xl font-display font-bold">Pay Bills</h1>
          <p className="text-muted-foreground mt-1">Pay electricity and TV bills to earn AG Shares instantly.</p>
        </div>

        <Tabs defaultValue="power" className="w-full">
          <TabsList className="w-full bg-card p-1 rounded-xl border border-white/5 mb-6 h-14">
            <TabsTrigger value="power" className="w-1/2 rounded-lg data-[state=active]:bg-secondary text-base">
              <Zap className="w-4 h-4 mr-2 text-yellow-400" /> Electricity
            </TabsTrigger>
            <TabsTrigger value="tv" className="w-1/2 rounded-lg data-[state=active]:bg-secondary text-base">
              <Tv className="w-4 h-4 mr-2 text-blue-400" /> TV Subs
            </TabsTrigger>
          </TabsList>

          <TabsContent value="power">
            <Card className="p-6 bg-card border-white/5">
              <form onSubmit={powerForm.handleSubmit(onPowerSubmit)} className="space-y-4">
                <div>
                  <label className="text-sm font-medium mb-1 block text-muted-foreground">Select Provider</label>
                  <select {...powerForm.register("disco")} className="w-full h-14 bg-black/40 border border-white/10 rounded-xl px-4 text-white">
                    <option value="ikeja">Ikeja Electric (IKEDC)</option>
                    <option value="eko">Eko Electric (EKEDC)</option>
                    <option value="abuja">Abuja Electric (AEDC)</option>
                  </select>
                </div>
                
                <div>
                  <label className="text-sm font-medium mb-1 block text-muted-foreground">Meter Number</label>
                  <Input {...powerForm.register("meterNumber")} className="h-14 bg-black/40 text-lg rounded-xl" />
                </div>

                <div className="flex gap-4">
                  <label className="flex items-center gap-2">
                    <input type="radio" {...powerForm.register("meterType")} value="prepaid" /> Prepaid
                  </label>
                  <label className="flex items-center gap-2">
                    <input type="radio" {...powerForm.register("meterType")} value="postpaid" /> Postpaid
                  </label>
                </div>
                
                <div>
                  <label className="text-sm font-medium mb-1 block text-muted-foreground">Amount (₦)</label>
                  <Input {...powerForm.register("amount")} type="number" className="h-14 bg-black/40 text-lg rounded-xl font-bold text-primary" />
                </div>

                {powerForm.watch("amount") > 0 && (
                  <div className="bg-primary/10 border border-primary/20 rounded-xl p-4 mt-4 flex items-start gap-3">
                    <TrendingUp className="w-5 h-5 text-primary mt-0.5" />
                    <div>
                      <p className="text-sm text-primary font-semibold">You will earn shares!</p>
                      <p className="text-xs text-primary/80 mt-1">1% discount auto-converted to AG Shares.</p>
                    </div>
                  </div>
                )}

                <Button type="submit" disabled={payPower.isPending} className="w-full h-14 rounded-xl bg-primary text-lg font-bold mt-6">
                  {payPower.isPending ? <Loader2 className="animate-spin w-6 h-6" /> : "Pay Electricity"}
                </Button>
              </form>
            </Card>
          </TabsContent>

          <TabsContent value="tv">
             <Card className="p-6 bg-card border-white/5">
              <form onSubmit={tvForm.handleSubmit(onTvSubmit)} className="space-y-4">
                <div>
                  <label className="text-sm font-medium mb-1 block text-muted-foreground">Provider</label>
                  <select {...tvForm.register("provider")} className="w-full h-14 bg-black/40 border border-white/10 rounded-xl px-4 text-white">
                    <option value="dstv">DStv</option>
                    <option value="gotv">GOtv</option>
                    <option value="startimes">StarTimes</option>
                  </select>
                </div>
                
                <div>
                  <label className="text-sm font-medium mb-1 block text-muted-foreground">Smartcard / IUC Number</label>
                  <Input {...tvForm.register("smartcard")} className="h-14 bg-black/40 text-lg rounded-xl" />
                </div>

                <div>
                  <label className="text-sm font-medium mb-1 block text-muted-foreground">Package Amount (₦)</label>
                  <Input {...tvForm.register("amount")} type="number" className="h-14 bg-black/40 text-lg rounded-xl font-bold text-primary" />
                </div>

                <Button type="submit" disabled={payTv.isPending} className="w-full h-14 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-lg font-bold mt-6">
                  {payTv.isPending ? <Loader2 className="animate-spin w-6 h-6" /> : "Pay TV Subscription"}
                </Button>
              </form>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}
