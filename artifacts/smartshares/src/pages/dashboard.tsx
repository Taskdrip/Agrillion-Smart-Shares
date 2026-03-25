import React from "react";
import { Link } from "wouter";
import { 
  useGetWallet, 
  useGetShareBalance, 
  useGetSharePrice, 
  useGetWalletTransactions,
  useGetMiningStatus
} from "@workspace/api-client-react";
import { AppLayout } from "@/components/layout/app-layout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ArrowUpRight, ArrowDownRight, Wallet, TrendingUp, Smartphone, Receipt, Pickaxe, Award } from "lucide-react";
import { format } from "date-fns";

export default function Dashboard() {
  const { data: wallet } = useGetWallet();
  const { data: shareBalance } = useGetShareBalance();
  const { data: sharePrice } = useGetSharePrice();
  const { data: txData } = useGetWalletTransactions();
  const { data: mining } = useGetMiningStatus();

  const totalValue = (wallet?.balance || 0) + (shareBalance?.valueInNaira || 0);

  return (
    <AppLayout>
      <div className="space-y-8">
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl md:text-4xl font-display font-bold">Overview</h1>
            <p className="text-muted-foreground mt-1">Welcome back. Here's your portfolio at a glance.</p>
          </div>
          <Link href="/wallet">
            <Button className="rounded-xl bg-primary hover:bg-primary/90 shadow-lg shadow-primary/20 hidden md:flex">
              <Wallet className="w-4 h-4 mr-2" /> Fund Wallet
            </Button>
          </Link>
        </header>

        {/* Top Metric Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
          <Card className="p-6 bg-gradient-to-br from-card to-card/50 border-white/5 relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
              <Wallet className="w-16 h-16 text-white" />
            </div>
            <p className="text-muted-foreground font-medium flex items-center gap-2">
              Total Portfolio Value
            </p>
            <h2 className="text-4xl font-display font-bold mt-2 text-foreground">
              ₦{totalValue.toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </h2>
            <div className="mt-4 flex gap-4 text-sm">
              <div>
                <p className="text-muted-foreground">Wallet</p>
                <p className="font-semibold">₦{(wallet?.balance || 0).toLocaleString()}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Shares Value</p>
                <p className="font-semibold text-gold">₦{(shareBalance?.valueInNaira || 0).toLocaleString()}</p>
              </div>
            </div>
          </Card>

          <Card className="p-6 bg-gradient-to-br from-[#1a1a1a] to-[#0d0d0d] border-accent/20 relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
              <TrendingUp className="w-16 h-16 text-accent" />
            </div>
            <p className="text-accent/80 font-medium flex items-center gap-2">
              AG Shares Balance
            </p>
            <h2 className="text-4xl font-display font-bold mt-2 text-gold">
              {(shareBalance?.shares || 0).toLocaleString(undefined, { minimumFractionDigits: 4 })} AG
            </h2>
            <div className="mt-4 flex justify-between items-end">
              <div>
                <p className="text-xs text-muted-foreground">Current Price</p>
                <p className="font-semibold text-sm">₦{sharePrice?.currentPrice || 0} / AG</p>
              </div>
              <Link href="/shares">
                <Button size="sm" variant="outline" className="h-8 border-accent/50 text-accent hover:bg-accent hover:text-accent-foreground rounded-lg">
                  Trade
                </Button>
              </Link>
            </div>
          </Card>

          <Card className="p-6 bg-card border-white/5 flex flex-col justify-between">
            <div>
              <p className="text-muted-foreground font-medium flex items-center gap-2 mb-2">
                <Pickaxe className="w-4 h-4" /> Mining Status
              </p>
              <div className="flex justify-between items-center mb-1">
                <span className="text-2xl font-bold">{mining?.pendingReward || 0} AG</span>
                <Badge variant={mining?.canClaim ? "default" : "secondary"}>
                  {mining?.canClaim ? "Ready" : "Mining"}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">Rate: {mining?.dailyRate || 0} AG / day</p>
            </div>
            <Link href="/earn">
              <Button variant="secondary" className="w-full mt-4 rounded-xl bg-secondary/50 hover:bg-secondary">
                Go to Mining
              </Button>
            </Link>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Quick Actions & Scarcity */}
          <div className="space-y-8 lg:col-span-1">
            <Card className="p-6 border-white/5 bg-card">
              <h3 className="font-semibold mb-4">Quick Actions</h3>
              <div className="grid grid-cols-2 gap-3">
                <ActionBtn href="/telecom" icon={Smartphone} label="Airtime" />
                <ActionBtn href="/telecom" icon={Smartphone} label="Data" />
                <ActionBtn href="/bills" icon={Receipt} label="Electricity" />
                <ActionBtn href="/earn" icon={Award} label="Refer" />
              </div>
            </Card>

            {sharePrice && (
              <Card className="p-6 border-accent/10 bg-gradient-to-b from-card to-card/50">
                <h3 className="font-semibold mb-2 flex items-center justify-between">
                  Share Scarcity <span className="text-gold text-sm">Tier {sharePrice.tier}</span>
                </h3>
                <p className="text-xs text-muted-foreground mb-4">
                  Price increases to ₦{sharePrice.nextTierPrice} at next tier.
                </p>
                <Progress value={sharePrice.scarcityPercentage} className="h-2 bg-secondary" indicatorColor="bg-accent" />
                <div className="flex justify-between text-[10px] mt-2 text-muted-foreground">
                  <span>{(sharePrice.totalSold / 1000000).toFixed(1)}M Sold</span>
                  <span>{sharePrice.nextTierAt ? (sharePrice.nextTierAt / 1000000).toFixed(1) + 'M' : 'Max'}</span>
                </div>
              </Card>
            )}
          </div>

          {/* Recent Transactions */}
          <Card className="p-6 border-white/5 lg:col-span-2 flex flex-col h-full bg-card">
            <div className="flex justify-between items-center mb-6">
              <h3 className="font-semibold text-lg">Recent Activity</h3>
              <Link href="/wallet">
                <Button variant="ghost" size="sm" className="text-primary hover:text-primary/80 hover:bg-transparent">
                  View All
                </Button>
              </Link>
            </div>
            
            <div className="flex-1 overflow-y-auto pr-2 space-y-4 hide-scrollbar">
              {txData?.transactions && txData.transactions.length > 0 ? (
                txData.transactions.slice(0, 6).map((tx) => (
                  <div key={tx.id} className="flex items-center justify-between p-3 rounded-xl hover:bg-secondary/30 transition-colors">
                    <div className="flex items-center gap-4">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                        tx.type === 'fund' || tx.type === 'cashback' || tx.type === 'mining' 
                          ? 'bg-primary/20 text-primary' 
                          : tx.type === 'share_buy' ? 'bg-accent/20 text-accent'
                          : 'bg-secondary text-foreground'
                      }`}>
                        {tx.type === 'fund' ? <ArrowDownRight className="w-5 h-5" /> : 
                         tx.type === 'withdraw' ? <ArrowUpRight className="w-5 h-5" /> :
                         tx.type === 'airtime' || tx.type === 'data' ? <Smartphone className="w-5 h-5" /> :
                         <Receipt className="w-5 h-5" />}
                      </div>
                      <div>
                        <p className="font-medium text-sm">{tx.description}</p>
                        <p className="text-xs text-muted-foreground">{format(new Date(tx.createdAt), 'MMM dd, h:mm a')}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className={`font-semibold text-sm ${
                        ['fund', 'cashback', 'mining', 'share_sell'].includes(tx.type) ? 'text-primary' : ''
                      }`}>
                        {['fund', 'cashback', 'mining', 'share_sell'].includes(tx.type) ? '+' : '-'}
                        {tx.type.includes('share') && tx.description.includes('AG') ? '' : '₦'}
                        {tx.amount.toLocaleString()}
                      </p>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full ${
                        tx.status === 'success' ? 'bg-primary/20 text-primary' : 
                        tx.status === 'pending' ? 'bg-yellow-500/20 text-yellow-500' : 'bg-destructive/20 text-destructive'
                      }`}>
                        {tx.status}
                      </span>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-10 text-muted-foreground flex flex-col items-center">
                  <Receipt className="w-12 h-12 mb-3 opacity-20" />
                  <p>No transactions yet</p>
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
}

function ActionBtn({ href, icon: Icon, label }: { href: string, icon: any, label: string }) {
  return (
    <Link href={href}>
      <Button variant="outline" className="w-full h-auto py-4 flex flex-col gap-2 rounded-xl border-white/5 hover:bg-secondary/50 bg-secondary/20">
        <Icon className="w-5 h-5 text-primary" />
        <span className="text-xs font-medium">{label}</span>
      </Button>
    </Link>
  );
}

function Badge({ children, variant = "default" }: { children: React.ReactNode, variant?: "default" | "secondary" }) {
  return (
    <span className={`text-[10px] px-2 py-1 rounded-md font-semibold ${
      variant === "default" ? "bg-primary/20 text-primary" : "bg-secondary text-muted-foreground"
    }`}>
      {children}
    </span>
  );
}
