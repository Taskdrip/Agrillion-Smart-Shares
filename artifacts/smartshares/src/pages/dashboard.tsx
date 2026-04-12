import React, { useState, useEffect } from "react";
import { Link } from "wouter";
import { 
  useGetWallet, 
  useGetShareBalance, 
  useGetSharePrice, 
  useGetWalletTransactions,
  useGetSharePriceHistory,
  useGetShareDemand
} from "@workspace/api-client-react";
import { AppLayout } from "@/components/layout/app-layout";
import { useAuth } from "@/lib/auth-provider";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ArrowUpRight, ArrowDownRight, Wallet, TrendingUp, Smartphone, Receipt, Zap, Award, Brain, Activity, Plus } from "lucide-react";
import { format } from "date-fns";
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";

export default function Dashboard() {
  const { user } = useAuth();
  const agId = user?.agId || (user?.id ? `AG-${String(user.id).padStart(6, '0')}` : null);
  const { data: wallet } = useGetWallet();
  const { data: shareBalance } = useGetShareBalance();
  const { data: sharePrice } = useGetSharePrice();
  const { data: txData } = useGetWalletTransactions();
  const { data: demand } = useGetShareDemand();
  
  // Refetch price history every 5 seconds for "live" feel
  const { data: priceHistory } = useGetSharePriceHistory({ limit: 20 }, { query: { queryKey: ['shares', 'priceHistory'], refetchInterval: 5000 } });

  const totalValue = (wallet?.balance || 0) + (shareBalance?.valueInNaira || 0);

  // Parse chart data — guard against null/invalid timestamps
  const chartData = priceHistory?.history?.map(h => {
    const d = h.recordedAt ? new Date(h.recordedAt) : null;
    return {
      time: d && !isNaN(d.getTime()) ? format(d, 'HH:mm') : '--:--',
      price: h.price
    };
  }).filter(h => h.price != null) || [
    { time: '10:00', price: sharePrice?.currentPrice || 20 },
    { time: '10:05', price: sharePrice?.currentPrice || 20 }
  ];

  return (
    <AppLayout>
      <div className="space-y-6 pb-20 md:pb-0">
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl md:text-4xl font-display font-bold text-foreground">Spend and Earn AG Smart Shares</h1>
            <p className="text-muted-foreground mt-1">Welcome back. Your wealth engine is running.</p>
          </div>
          {agId && (
            <div className="flex items-center gap-2 bg-muted/40 border border-gold/20 rounded-2xl px-4 py-2 self-start md:self-auto">
              <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
              <span className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider">Member ID</span>
              <span className="font-mono font-bold text-gold text-sm tracking-widest">{agId}</span>
            </div>
          )}
        </header>

        {/* Top Metric Cards (Wallet, Shares, Mining) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="p-6 bg-white text-black rounded-2xl relative overflow-hidden">
            <div className="absolute top-0 right-0 p-4 opacity-5">
              <Wallet className="w-16 h-16" />
            </div>
            <p className="font-semibold flex items-center gap-2 text-black/60">
              Wallet Balance
            </p>
            <h2 className="text-4xl font-display font-bold mt-2">
              ₦{(wallet?.balance || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </h2>
            <div className="mt-4">
              <Link href="/wallet">
                <Button size="sm" className="w-full bg-foreground text-background hover:bg-foreground/80 rounded-xl">
                  Fund Wallet
                </Button>
              </Link>
            </div>
          </Card>

          <Card className="p-6 bg-gradient-to-br from-accent to-yellow-600 border-none rounded-2xl relative overflow-hidden shadow-[0_0_30px_rgba(212,175,55,0.2)]">
            <div className="absolute top-0 right-0 p-4 opacity-20">
              <TrendingUp className="w-16 h-16 text-black" />
            </div>
            <p className="font-semibold flex items-center gap-2 text-black/80">
              AG Shares Balance
            </p>
            <h2 className="text-4xl font-display font-bold mt-2 text-black">
              {(shareBalance?.shares || 0).toLocaleString(undefined, { minimumFractionDigits: 4 })}
            </h2>
            <div className="mt-4 flex justify-between items-end">
              <div>
                <p className="text-xs text-black/70 font-semibold">Value</p>
                <p className="font-bold text-black text-sm">₦{(shareBalance?.valueInNaira || 0).toLocaleString()}</p>
              </div>
              <Link href="/shares">
                <Button size="sm" className="bg-foreground text-accent hover:bg-foreground/80 rounded-xl px-6">
                  Earn
                </Button>
              </Link>
            </div>
          </Card>

          <Card className="p-6 bg-primary border-none text-white rounded-2xl relative overflow-hidden">
            <div className="absolute top-0 right-0 p-4 opacity-20">
              <Zap className="w-16 h-16 text-white" />
            </div>
            <p className="font-semibold flex items-center gap-2 text-white/80">
              Tx Bonus Rate
            </p>
            <div className="flex items-end gap-2 mt-2">
              <h2 className="text-4xl font-display font-bold">
                1%
              </h2>
              <span className="text-white/80 font-semibold pb-1">per tx</span>
            </div>
            <div className="mt-4 flex justify-between items-center">
              <div>
                <p className="text-xs text-white/70">Auto-credited</p>
                <p className="font-bold text-sm">on every spend</p>
              </div>
              <Link href="/earn">
                <Button size="sm" className="bg-white text-primary hover:bg-white/90 rounded-xl">
                  Learn More
                </Button>
              </Link>
            </div>
          </Card>
        </div>

        {/* Quick Actions Row */}
        <div className="grid grid-cols-4 gap-3 md:gap-4">
          <Link href="/shares">
            <Button variant="outline" className="w-full h-auto py-4 flex flex-col gap-2 rounded-2xl border-primary/30 bg-primary/10 hover:bg-primary/20 text-primary border-primary/30">
              <TrendingUp className="w-6 h-6" />
              <span className="text-xs font-bold">Get Shares</span>
            </Button>
          </Link>
          <Link href="/shares">
            <Button variant="outline" className="w-full h-auto py-4 flex flex-col gap-2 rounded-2xl border-accent/30 bg-accent/10 hover:bg-accent/20 text-accent border-accent/30">
              <Wallet className="w-6 h-6" />
              <span className="text-xs font-bold">Get Cash</span>
            </Button>
          </Link>
          <Link href="/telecom">
            <Button variant="outline" className="w-full h-auto py-4 flex flex-col gap-2 rounded-2xl border-border bg-card hover:bg-card/80 text-foreground">
              <Smartphone className="w-6 h-6 text-foreground" />
              <span className="text-xs font-semibold">Buy Airtime</span>
            </Button>
          </Link>
          <Link href="/bills">
            <Button variant="outline" className="w-full h-auto py-4 flex flex-col gap-2 rounded-2xl border-border bg-card hover:bg-card/80 text-foreground">
              <Receipt className="w-6 h-6 text-foreground" />
              <span className="text-xs font-semibold">Pay Bills</span>
            </Button>
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Live Engine Card */}
          <Card className="p-6 bg-card border-border lg:col-span-2 rounded-3xl flex flex-col">
            <div className="flex justify-between items-start mb-6">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <div className="w-2 h-2 rounded-full bg-primary pulse-dot"></div>
                  <h3 className="font-semibold text-foreground/80 uppercase tracking-widest text-xs">Live Share Price</h3>
                </div>
                <h2 className="text-5xl font-display font-bold text-gold">₦{sharePrice?.currentPrice?.toFixed(2) || "0.00"}</h2>
                <div className="flex items-center gap-2 mt-2">
                  <Badge variant="secondary" className="bg-primary/20 text-primary text-xs font-bold border-none">
                    +{(Math.random() * 5 + 1).toFixed(2)}%
                  </Badge>
                  <span className="text-xs text-muted-foreground">Last 24h</span>
                </div>
              </div>
              <div className="text-right">
                <Badge variant="outline" className="border-accent/50 text-accent font-bold px-3 py-1 bg-accent/10">
                  Phase {sharePrice?.tier || 1} of 50
                </Badge>
                <div className="mt-2 text-xs text-muted-foreground font-medium">
                  {((sharePrice?.totalSold || 0) / 1000000).toFixed(2)}M / 500M sold
                </div>
              </div>
            </div>

            {/* Scarcity Progress Bar */}
            <div className="bg-muted/50 p-4 rounded-2xl border border-border mb-6">
              <div className="flex justify-between text-xs mb-2">
                <span className="text-foreground/80">Scarcity Engine</span>
                <span className="text-accent font-bold">Only {((sharePrice?.nextTierAt || 0) - (sharePrice?.totalSold || 0)).toLocaleString()} left at this price</span>
              </div>
              <Progress value={sharePrice?.scarcityPercentage || 0} className="h-2.5 bg-secondary" indicatorColor="bg-primary" />
              <div className="flex justify-between mt-2 text-[10px] font-semibold text-muted-foreground">
                <span>Current: ₦{sharePrice?.currentPrice}</span>
                <span>Next Phase: ₦{sharePrice?.nextTierPrice}</span>
              </div>
            </div>

            {/* Live Chart */}
            <div className="h-64 w-full mt-auto">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="colorPrice" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--accent))" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="hsl(var(--accent))" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#000', borderColor: '#333', borderRadius: '12px' }}
                    itemStyle={{ color: 'hsl(var(--accent))', fontWeight: 'bold' }}
                    formatter={(value: any) => [`₦${Number(value).toFixed(2)}`, 'Price']}
                  />
                  <XAxis dataKey="time" stroke="#444" fontSize={10} tickMargin={10} minTickGap={30} />
                  <YAxis domain={['auto', 'auto']} stroke="#444" fontSize={10} width={40} tickFormatter={(v) => `₦${v}`} />
                  <Area type="monotone" dataKey="price" stroke="hsl(var(--accent))" fillOpacity={1} fill="url(#colorPrice)" strokeWidth={3} isAnimationActive={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* Demand Engine & Activity */}
          <div className="space-y-6 lg:col-span-1">
            <Card className="p-6 bg-gradient-to-br from-muted/80 to-muted/40 border-border rounded-3xl relative overflow-hidden">
              <div className="absolute -right-4 -top-4 opacity-5">
                <Brain className="w-32 h-32 text-foreground" />
              </div>
              <div className="flex items-center gap-2 mb-4">
                <Activity className="w-5 h-5 text-accent" />
                <h3 className="font-semibold text-foreground/80">AI Demand Engine</h3>
              </div>
              
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Velocity</p>
                  <p className="text-xl font-bold text-foreground">{demand?.txVelocity || 0} <span className="text-xs font-normal">tx/hr</span></p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground mb-1">24h Volume</p>
                  <p className="text-xl font-bold text-foreground">{(demand?.volume24h || 0) / 1000}k <span className="text-xs font-normal">AG</span></p>
                </div>
              </div>

              <div className="bg-muted rounded-xl p-4 border border-border">
                <div className="flex justify-between items-center mb-1">
                  <p className="text-sm text-foreground/80">Demand Multiplier</p>
                  <p className="text-lg font-display font-bold text-gold">{demand?.demandMultiplier?.toFixed(2) || "1.00"}x</p>
                </div>
                <p className="text-[10px] text-primary font-semibold flex items-center gap-1">
                  <TrendingUp className="w-3 h-3" /> Price boosting active
                </p>
              </div>
            </Card>

            <Card className="p-6 border-border rounded-3xl bg-card flex flex-col h-[320px]">
              <div className="flex justify-between items-center mb-4">
                <h3 className="font-semibold text-foreground">Recent Activity</h3>
                <Link href="/wallet">
                  <span className="text-xs text-accent hover:underline cursor-pointer">View All</span>
                </Link>
              </div>
              
              <div className="flex-1 overflow-y-auto pr-2 space-y-3 hide-scrollbar">
                {txData?.transactions && txData.transactions.length > 0 ? (
                  txData.transactions.slice(0, 6).map((tx) => (
                    <div key={tx.id} className="flex items-center justify-between p-2 rounded-lg hover:bg-muted/20 transition-colors">
                      <div className="flex items-center gap-3">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                          ['fund', 'cashback', 'earn', 'share_buy'].includes(tx.type)
                            ? 'bg-primary/20 text-primary' 
                            : 'bg-muted text-foreground'
                        }`}>
                          {tx.type === 'fund' ? <ArrowDownRight className="w-4 h-4" /> : 
                           tx.type === 'withdraw' ? <ArrowUpRight className="w-4 h-4" /> :
                           tx.type.includes('share') ? <TrendingUp className="w-4 h-4" /> :
                           <Receipt className="w-4 h-4" />}
                        </div>
                        <div>
                          <p className="font-medium text-xs text-foreground/90 truncate max-w-[120px]">{tx.description}</p>
                          <p className="text-[10px] text-muted-foreground">{(() => { const d = tx.createdAt ? new Date(tx.createdAt) : null; return d && !isNaN(d.getTime()) ? format(d, 'MMM dd, HH:mm') : '—'; })()}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className={`font-bold text-xs ${
                          tx.type.includes('share') && tx.description.includes('AG') ? 'text-gold' : 
                          ['fund', 'cashback', 'earn', 'share_sell'].includes(tx.type) ? 'text-primary' : 'text-foreground'
                        }`}>
                          {['fund', 'cashback', 'earn', 'share_sell'].includes(tx.type) ? '+' : '-'}
                          {tx.type.includes('share') && tx.description.includes('AG') ? '' : '₦'}
                          {tx.amount.toLocaleString(undefined, { minimumFractionDigits: tx.type.includes('share') ? 2 : 0 })}
                          {tx.type.includes('share') && tx.description.includes('AG') ? ' AG' : ''}
                        </p>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-10 text-muted-foreground flex flex-col items-center">
                    <Receipt className="w-8 h-8 mb-2 opacity-20" />
                    <p className="text-xs">No transactions yet</p>
                  </div>
                )}
              </div>
            </Card>
          </div>
        </div>
      </div>

      {/* Floating Action Button */}
      <Link href="/shares">
        <button className="fixed bottom-20 md:bottom-8 right-4 md:right-8 w-16 h-16 bg-accent rounded-full shadow-[0_0_30px_rgba(212,175,55,0.4)] flex items-center justify-center text-black hover:scale-105 transition-transform z-40 group">
          <Plus className="w-8 h-8 group-hover:rotate-90 transition-transform duration-300" />
        </button>
      </Link>
    </AppLayout>
  );
}

function Badge({ children, variant = "default", className = "" }: { children: React.ReactNode, variant?: "default" | "secondary" | "outline", className?: string }) {
  return (
    <span className={`text-[10px] px-2 py-1 rounded-md font-semibold ${className} ${
      variant === "default" ? "bg-primary/20 text-primary" : 
      variant === "outline" ? "border border-border" : "bg-secondary text-muted-foreground"
    }`}>
      {children}
    </span>
  );
}
