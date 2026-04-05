import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { 
  useGetSharePrice, 
  useGetShareBalance, 
  useGetShareHistory,
  useGetSharePhases,
  useConvertToShares,
  useConvertFromShares
} from "@workspace/api-client-react";
import { AppLayout } from "@/components/layout/app-layout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { Loader2, ArrowRightLeft, TrendingUp, Info, Lock } from "lucide-react";
import { format } from "date-fns";

const convertSchema = z.object({
  amount: z.coerce.number().min(100, "Minimum amount is ₦100")
});

export default function Shares() {
  const { toast } = useToast();
  const { data: priceInfo } = useGetSharePrice();
  const { data: balanceInfo, refetch: refetchBalance } = useGetShareBalance();
  const { data: historyData, refetch: refetchHistory } = useGetShareHistory();
  const { data: phasesData } = useGetSharePhases();
  
  const convertTo = useConvertToShares();
  const convertFrom = useConvertFromShares();

  const [mode, setMode] = useState<"buy" | "sell">("buy"); 

  const form = useForm<z.infer<typeof convertSchema>>({
    resolver: zodResolver(convertSchema),
    defaultValues: { amount: 0 }
  });

  const onSubmit = async (data: z.infer<typeof convertSchema>) => {
    try {
      if (mode === "buy") {
        await convertTo.mutateAsync({ data });
        toast({ title: "Conversion Successful", description: "Successfully converted Naira to AG Shares" });
      } else {
        await convertFrom.mutateAsync({ data }); 
        toast({ title: "Conversion Successful", description: "Successfully converted AG Shares to Naira" });
      }
      form.reset();
      refetchBalance();
      refetchHistory();
    } catch (err: any) {
      toast({ title: "Conversion Failed", description: err.message, variant: "destructive" });
    }
  };

  const amountWatch = form.watch("amount") || 0;
  const currentPrice = priceInfo?.currentPrice || 1;
  const estimatedAmount = mode === "buy" 
    ? (amountWatch / currentPrice * 0.95).toFixed(4)
    : (amountWatch * currentPrice * 0.95).toFixed(2);

  const phases = phasesData?.phases || [];

  return (
    <AppLayout>
      <div className="space-y-6 pb-24 md:pb-0">
        <header>
          <h1 className="text-3xl md:text-4xl font-display font-bold text-gold">AG Shares Exchange</h1>
          <p className="text-muted-foreground mt-1 text-sm">Convert Naira to AG Shares. Guaranteed price appreciation across 50 phases.</p>
        </header>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* Main Exchange Card */}
          <div className="xl:col-span-1 space-y-6">
            <Card className="p-6 bg-card border-white/5 rounded-3xl relative overflow-hidden">
              <div className="absolute -top-10 -right-10 w-40 h-40 bg-primary/10 rounded-full blur-3xl"></div>
              
              <div className="flex bg-black/50 p-1 rounded-xl mb-8 border border-white/5">
                <button 
                  onClick={() => setMode("buy")}
                  className={`flex-1 py-3 rounded-lg text-sm font-bold transition-all ${mode === "buy" ? "bg-primary text-white shadow-lg shadow-primary/20" : "text-muted-foreground hover:text-foreground"}`}
                >
                  Convert to AG Shares
                </button>
                <button 
                  onClick={() => setMode("sell")}
                  className={`flex-1 py-3 rounded-lg text-sm font-bold transition-all ${mode === "sell" ? "bg-accent text-black shadow-lg shadow-accent/20" : "text-muted-foreground hover:text-foreground"}`}
                >
                  Convert to Naira
                </button>
              </div>

              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5 relative z-10">
                <div className="bg-black/40 rounded-2xl p-4 border border-white/5">
                  <div className="flex justify-between text-xs mb-3">
                    <span className="text-muted-foreground font-medium uppercase tracking-wider">{mode === "buy" ? "Pay with Naira" : "Convert AG Shares"}</span>
                    <span className="font-bold text-gold">
                      Bal: {mode === "buy" ? "₦ Wallet" : `${balanceInfo?.shares?.toFixed(4) || 0} AG`}
                    </span>
                  </div>
                  <div className="relative flex items-center">
                    <span className="text-2xl font-bold text-muted-foreground mr-2">
                      {mode === "buy" ? "₦" : "AG"}
                    </span>
                    <Input 
                      {...form.register("amount")} 
                      type="number" 
                      step="any"
                      placeholder="0.00"
                      className="h-12 bg-transparent text-3xl font-display font-bold border-none px-0 focus-visible:ring-0 text-foreground placeholder:text-white/20" 
                    />
                  </div>
                </div>

                <div className="flex justify-center -my-3 relative z-20">
                  <div className="bg-card border border-border rounded-full p-2 text-muted-foreground">
                    <ArrowRightLeft className="w-5 h-5 rotate-90" />
                  </div>
                </div>

                <div className="bg-primary/5 rounded-2xl p-4 border border-primary/20">
                  <p className="text-xs text-primary/80 font-medium uppercase tracking-wider mb-2">You will receive approx.</p>
                  <p className="text-3xl font-display font-bold">
                    {mode === "buy" ? "" : "₦"}
                    {estimatedAmount}
                    {mode === "buy" ? " AG" : ""}
                  </p>
                  <p className="text-[10px] text-muted-foreground mt-3 flex items-center gap-1">
                    <Info className="w-3 h-3" /> Includes 5% conversion fee. Rate: 1 AG = ₦{currentPrice}
                  </p>
                </div>

                <Button 
                  type="submit" 
                  className={`w-full h-14 rounded-xl text-lg font-bold shadow-lg mt-2 ${
                    mode === "buy" ? "bg-primary hover:bg-primary/90 text-white" : "bg-accent hover:bg-accent/90 text-black"
                  }`}
                  disabled={convertTo.isPending || convertFrom.isPending || amountWatch <= 0}
                >
                  {convertTo.isPending || convertFrom.isPending 
                    ? <Loader2 className="animate-spin" /> 
                    : `Convert Now`}
                </Button>
              </form>
            </Card>

            <Card className="p-6 bg-card border-white/5 rounded-3xl">
              <h3 className="font-semibold mb-4">Your Balances</h3>
              <div className="space-y-4">
                <div className="flex justify-between items-center p-4 bg-black/40 rounded-xl border border-white/5">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-accent/20 rounded-full flex items-center justify-center">
                      <TrendingUp className="w-5 h-5 text-accent" />
                    </div>
                    <div>
                      <p className="font-bold text-sm">AG Shares</p>
                      <p className="text-xs text-muted-foreground">≈ ₦{balanceInfo?.valueInNaira?.toLocaleString() || 0}</p>
                    </div>
                  </div>
                  <p className="font-display font-bold text-lg text-gold">{balanceInfo?.shares?.toFixed(4) || 0}</p>
                </div>
              </div>
            </Card>
          </div>

          {/* Phases and History */}
          <div className="xl:col-span-2 space-y-6">
            <Card className="p-6 bg-card border-white/5 rounded-3xl">
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h3 className="font-bold text-lg">50-Phase Scarcity Engine</h3>
                  <p className="text-xs text-muted-foreground mt-1">Price automatically increases as shares are sold.</p>
                </div>
                <div className="text-right">
                  <span className="text-2xl font-display font-bold text-gold">₦{currentPrice.toFixed(2)}</span>
                  <p className="text-xs text-primary font-semibold">Current Price</p>
                </div>
              </div>

              <div className="bg-black/50 p-4 rounded-xl border border-white/5 mb-6">
                <div className="flex justify-between text-xs mb-2">
                  <span className="font-medium">Phase {priceInfo?.tier || 1} Progress</span>
                  <span className="text-accent font-bold">{((priceInfo?.totalSold || 0) / 1000000).toFixed(2)}M / 500M</span>
                </div>
                <Progress value={priceInfo?.scarcityPercentage || 0} className="h-3 bg-secondary" indicatorColor="bg-gradient-to-r from-primary to-accent" />
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 max-h-[300px] overflow-y-auto pr-2 hide-scrollbar">
                {phases.map((phase) => {
                  const isCurrent = phase.phase === (priceInfo?.tier || 1);
                  const isPast = phase.phase < (priceInfo?.tier || 1);
                  
                  return (
                    <div 
                      key={phase.phase} 
                      className={`p-3 rounded-xl border flex flex-col items-center justify-center text-center transition-all ${
                        isCurrent ? 'bg-accent/20 border-accent text-accent scale-105 shadow-[0_0_15px_rgba(212,175,55,0.2)]' : 
                        isPast ? 'bg-white/5 border-white/5 text-muted-foreground' : 
                        'bg-black/40 border-white/5 text-muted-foreground'
                      }`}
                    >
                      <span className="text-[10px] uppercase font-bold tracking-wider mb-1">Phase {phase.phase}</span>
                      <span className={`text-lg font-display font-bold ${isCurrent ? 'text-gold' : ''}`}>₦{phase.price.toFixed(2)}</span>
                      {isPast && <div className="mt-1"><Lock className="w-3 h-3 text-white/20" /></div>}
                      {isCurrent && <div className="mt-1 w-1.5 h-1.5 rounded-full bg-primary pulse-dot"></div>}
                    </div>
                  );
                })}
              </div>
            </Card>

            <Card className="p-6 bg-card border-white/5 rounded-3xl">
              <h3 className="font-semibold mb-4">Recent Conversions</h3>
              <div className="space-y-2">
                {historyData?.history && historyData.history.length > 0 ? (
                  historyData.history.slice(0, 5).map(tx => (
                    <div key={tx.id} className="flex justify-between items-center p-3 bg-black/40 rounded-xl border border-white/5">
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center ${tx.type === 'buy' || tx.type === 'earn' ? 'bg-primary/20 text-primary' : 'bg-accent/20 text-accent'}`}>
                          <ArrowRightLeft className="w-5 h-5" />
                        </div>
                        <div>
                          <p className="font-medium text-sm capitalize">
                            {tx.type === 'buy' ? 'Converted to AG' : tx.type === 'sell' ? 'Converted to Naira' : tx.type} Shares
                          </p>
                          <p className="text-[10px] text-muted-foreground">{format(new Date(tx.createdAt), 'MMM dd, yyyy HH:mm')}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className={`font-bold text-sm ${tx.type === 'buy' || tx.type === 'earn' ? 'text-primary' : ''}`}>
                          {tx.type === 'sell' ? '-' : '+'}{tx.shares.toFixed(4)} AG
                        </p>
                        <p className="text-[10px] text-gold font-semibold">@ ₦{tx.sharePrice}</p>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-8 text-muted-foreground">
                    <ArrowRightLeft className="w-8 h-8 mx-auto mb-2 opacity-20" />
                    <p className="text-sm">No conversions yet</p>
                  </div>
                )}
              </div>
            </Card>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
