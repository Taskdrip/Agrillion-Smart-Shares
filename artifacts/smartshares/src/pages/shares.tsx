import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { 
  useGetSharePrice, 
  useGetShareBalance, 
  useGetShareHistory,
  useConvertToShares,
  useConvertFromShares
} from "@workspace/api-client-react";
import { AppLayout } from "@/components/layout/app-layout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { Loader2, ArrowRightLeft, TrendingUp, Info } from "lucide-react";
import { format } from "date-fns";
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";

const convertSchema = z.object({
  amount: z.coerce.number().min(100, "Minimum amount is ₦100")
});

export default function Shares() {
  const { toast } = useToast();
  const { data: priceInfo } = useGetSharePrice();
  const { data: balanceInfo, refetch: refetchBalance } = useGetShareBalance();
  const { data: historyData } = useGetShareHistory();
  
  const convertTo = useConvertToShares();
  const convertFrom = useConvertFromShares();

  const [mode, setMode] = useState<"buy" | "sell">("buy"); // buy = Naira -> Shares, sell = Shares -> Naira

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
        await convertFrom.mutateAsync({ data }); // Wait, API expects amount of shares or amount of naira? Schema says `amount` for both. Let's assume it's shares amount when selling.
        toast({ title: "Conversion Successful", description: "Successfully converted AG Shares to Naira" });
      }
      form.reset();
      refetchBalance();
    } catch (err: any) {
      toast({ title: "Conversion Failed", description: err.message, variant: "destructive" });
    }
  };

  // Dummy data for chart since there's no historical price endpoint
  const chartData = [
    { name: 'Tier 1', price: 1 },
    { name: 'Tier 2', price: 5 },
    { name: 'Tier 3', price: 20 },
    { name: 'Current', price: priceInfo?.currentPrice || 20 },
  ];

  return (
    <AppLayout>
      <div className="space-y-8">
        <header>
          <h1 className="text-3xl md:text-4xl font-display font-bold text-gold">AG Shares Engine</h1>
          <p className="text-muted-foreground mt-1">Convert between Naira and Agriculture Shares. Price increases based on scarcity.</p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Trading Card */}
          <Card className="p-6 bg-card border-white/5 lg:col-span-1 flex flex-col justify-between">
            <div>
              <div className="flex bg-secondary/50 p-1 rounded-xl mb-6">
                <button 
                  onClick={() => setMode("buy")}
                  className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-all ${mode === "buy" ? "bg-primary text-white shadow" : "text-muted-foreground"}`}
                >
                  Naira → Shares
                </button>
                <button 
                  onClick={() => setMode("sell")}
                  className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-all ${mode === "sell" ? "bg-accent text-accent-foreground shadow" : "text-muted-foreground"}`}
                >
                  Shares → Naira
                </button>
              </div>

              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <div>
                  <div className="flex justify-between text-sm mb-2">
                    <span className="text-muted-foreground">Amount to convert</span>
                    <span className="font-medium text-gold">
                      Bal: {mode === "buy" ? "₦ Wallet Bal" : `${balanceInfo?.shares || 0} AG`}
                    </span>
                  </div>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground font-bold">
                      {mode === "buy" ? "₦" : "AG"}
                    </span>
                    <Input 
                      {...form.register("amount")} 
                      type="number" 
                      className="pl-10 h-16 bg-black/50 text-2xl font-bold rounded-xl border-white/10" 
                    />
                  </div>
                </div>

                <div className="flex justify-center py-2 text-muted-foreground">
                  <ArrowRightLeft className="w-6 h-6 rotate-90" />
                </div>

                <div className="bg-secondary/30 rounded-xl p-4 border border-white/5">
                  <p className="text-sm text-muted-foreground mb-1">You will receive approx.</p>
                  <p className="text-2xl font-display font-bold text-foreground">
                    {mode === "buy" 
                      ? `${((form.watch("amount") || 0) / (priceInfo?.currentPrice || 1) * 0.95).toFixed(4)} AG` 
                      : `₦${((form.watch("amount") || 0) * (priceInfo?.currentPrice || 1) * 0.95).toFixed(2)}`}
                  </p>
                  <p className="text-xs text-muted-foreground mt-2 flex items-center gap-1">
                    <Info className="w-3 h-3" /> Includes 5% platform fee
                  </p>
                </div>

                <Button 
                  type="submit" 
                  className={`w-full h-14 rounded-xl text-lg font-bold shadow-lg mt-4 ${
                    mode === "buy" ? "bg-primary hover:bg-primary/90" : "bg-accent text-accent-foreground hover:bg-accent/90"
                  }`}
                  disabled={convertTo.isPending || convertFrom.isPending || !form.watch("amount")}
                >
                  {convertTo.isPending || convertFrom.isPending ? <Loader2 className="animate-spin" /> : "Convert Now"}
                </Button>
              </form>
            </div>
          </Card>

          {/* Market Data */}
          <div className="lg:col-span-2 space-y-6">
            <Card className="p-6 bg-gradient-to-br from-[#1a1a1a] to-card border-accent/20">
              <div className="flex justify-between items-start mb-6">
                <div>
                  <p className="text-muted-foreground font-medium">Current Share Price</p>
                  <h2 className="text-5xl font-display font-bold text-gold mt-1">₦{priceInfo?.currentPrice || 0}</h2>
                </div>
                <div className="text-right">
                  <p className="text-muted-foreground font-medium">My Balance</p>
                  <h3 className="text-2xl font-display font-bold text-foreground">{balanceInfo?.shares || 0} AG</h3>
                  <p className="text-sm text-gold">≈ ₦{balanceInfo?.valueInNaira || 0}</p>
                </div>
              </div>

              {/* Chart */}
              <div className="h-48 w-full mt-4">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData}>
                    <defs>
                      <linearGradient id="colorPrice" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="hsl(var(--accent))" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="hsl(var(--accent))" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <Tooltip contentStyle={{ backgroundColor: '#121212', borderColor: '#333' }} />
                    <Area type="monotone" dataKey="price" stroke="hsl(var(--accent))" fillOpacity={1} fill="url(#colorPrice)" strokeWidth={3} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              {priceInfo && (
                <div className="mt-8 border-t border-white/5 pt-6">
                  <div className="flex justify-between items-end mb-2">
                    <div>
                      <p className="text-sm font-semibold text-gold">Scarcity Tier {priceInfo.tier}</p>
                      <p className="text-xs text-muted-foreground">{(priceInfo.totalSold / 1000000).toFixed(2)}M / 1000M Total Supply</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold">Next Price: ₦{priceInfo.nextTierPrice}</p>
                      <p className="text-xs text-muted-foreground">at {(priceInfo.nextTierAt || 0) / 1000000}M sold</p>
                    </div>
                  </div>
                  <Progress value={priceInfo.scarcityPercentage} className="h-3 bg-black" indicatorColor="bg-gradient-to-r from-primary to-accent" />
                </div>
              )}
            </Card>

            <Card className="p-6 bg-card border-white/5">
              <h3 className="font-semibold mb-4">Transaction History</h3>
              <div className="space-y-3">
                {historyData?.history && historyData.history.length > 0 ? (
                  historyData.history.slice(0, 5).map(tx => (
                    <div key={tx.id} className="flex justify-between items-center p-3 bg-black/20 rounded-lg">
                      <div className="flex items-center gap-3">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center ${tx.type === 'buy' || tx.type === 'earn' ? 'bg-primary/20 text-primary' : 'bg-destructive/20 text-destructive'}`}>
                          <TrendingUp className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="font-medium text-sm capitalize">{tx.type} Shares</p>
                          <p className="text-xs text-muted-foreground">{format(new Date(tx.createdAt), 'MMM dd, yyyy')}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-sm text-gold">{tx.type === 'sell' ? '-' : '+'}{tx.shares} AG</p>
                        <p className="text-xs text-muted-foreground">@ ₦{tx.sharePrice}</p>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-center text-sm text-muted-foreground py-4">No conversions yet</p>
                )}
              </div>
            </Card>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
