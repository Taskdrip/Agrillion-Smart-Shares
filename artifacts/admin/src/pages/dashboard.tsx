import React from "react";
import { useAdminGetStats, useAdminGetShareState } from "@workspace/api-client-react";
import { Card } from "@/components/ui/card";
import {
  Users, DollarSign, TrendingUp, Activity, Droplets,
  Zap, BarChart3, Phone, Tv, Bolt, UserCheck, Vault,
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

interface StatCardProps {
  title: string;
  value: string | number;
  sub?: string;
  icon: React.ElementType;
  color: string;
  bgColor: string;
}

function StatCard({ title, value, sub, icon: Icon, color, bgColor }: StatCardProps) {
  return (
    <Card className="p-5 bg-card border-border relative overflow-hidden">
      <div className={`absolute right-4 top-4 w-10 h-10 rounded-lg flex items-center justify-center ${bgColor}`}>
        <Icon className={`w-5 h-5 ${color}`} />
      </div>
      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2 pr-12">{title}</p>
      <p className="text-2xl font-bold text-foreground">{value}</p>
      {sub && <p className="text-xs text-muted-foreground mt-1">{sub}</p>}
    </Card>
  );
}

function PhaseBar({ progress, phase }: { progress: number; phase: number }) {
  return (
    <div>
      <div className="flex justify-between text-xs text-muted-foreground mb-1">
        <span>Phase {phase}/50</span>
        <span>{progress}%</span>
      </div>
      <div className="h-2 bg-secondary rounded-full overflow-hidden">
        <div
          className="h-full bg-primary rounded-full transition-all"
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { data: stats, isLoading: statsLoading } = useAdminGetStats();
  const { data: shareState, isLoading: shareLoading } = useAdminGetShareState();

  if (statsLoading) {
    return (
      <div className="space-y-6">
        <div>
          <Skeleton className="h-8 w-64 mb-2" />
          <Skeleton className="h-4 w-48" />
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  const fmt = (n: number, decimals = 0) =>
    n?.toLocaleString("en-NG", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Dashboard</h1>
        <p className="text-sm text-muted-foreground mt-1">Platform overview — live data</p>
      </div>

      {/* General Pool — prominent */}
      <Card className="p-5 bg-primary/5 border-primary/30 relative overflow-hidden">
        <div className="absolute right-5 top-5 w-12 h-12 rounded-xl flex items-center justify-center bg-primary/15">
          <Vault className="w-6 h-6 text-primary" />
        </div>
        <p className="text-xs font-semibold text-primary uppercase tracking-widest mb-1">General Admin Pool</p>
        <p className="text-3xl font-extrabold text-foreground pr-14">
          ₦{fmt(stats?.generalPool ?? 0, 2)}
        </p>
        <p className="text-xs text-muted-foreground mt-1">
          Utility discount profits + 5% share conversion fee + 10% next-of-kin legacy fee. Operates independently of user wallets.
        </p>
      </Card>

      {/* Primary stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Users"
          value={fmt(stats?.totalUsers ?? 0)}
          sub={`+${stats?.recentNewUsers ?? 0} this week`}
          icon={Users}
          color="text-blue-400"
          bgColor="bg-blue-500/10"
        />
        <StatCard
          title="Total Revenue"
          value={`₦${fmt(stats?.totalRevenue ?? 0)}`}
          sub="All-time deposits"
          icon={DollarSign}
          color="text-primary"
          bgColor="bg-primary/10"
        />
        <StatCard
          title="Transactions"
          value={fmt(stats?.totalTransactions ?? 0)}
          sub={`+${stats?.recentTransactions ?? 0} this week`}
          icon={Activity}
          color="text-purple-400"
          bgColor="bg-purple-500/10"
        />
        <StatCard
          title="Wallet Pool"
          value={`₦${fmt(stats?.totalWalletBalance ?? 0)}`}
          sub="Total user balances"
          icon={Droplets}
          color="text-cyan-400"
          bgColor="bg-cyan-500/10"
        />
      </div>

      {/* Share market stats */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="p-5 bg-card border-border col-span-1 lg:col-span-2">
          <h3 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#D4AF37]" />
            AG Share Market
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-5">
            <div>
              <p className="text-xs text-muted-foreground">Current Price</p>
              <p className="text-xl font-bold text-[#D4AF37]">
                ₦{shareState?.currentPrice?.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 }) ?? "—"}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Phase</p>
              <p className="text-xl font-bold text-foreground">{shareState?.currentPhase ?? "—"}/50</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Shares Sold</p>
              <p className="text-xl font-bold text-foreground">
                {shareState ? (shareState.totalSold / 1_000_000).toFixed(2) : "—"}M
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Liquidity Pool</p>
              <p className="text-xl font-bold text-primary">
                ₦{fmt(shareState?.liquidityPool ?? 0)}
              </p>
            </div>
          </div>
          {shareState && (
            <PhaseBar progress={shareState.phaseProgress} phase={shareState.currentPhase} />
          )}
        </Card>

        <Card className="p-5 bg-card border-border">
          <h3 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
            <Zap className="w-4 h-4 text-[#D4AF37]" />
            VTU & Bills
          </h3>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Phone className="w-4 h-4" />
                Airtime
              </div>
              <span className="font-semibold text-foreground text-sm">
                ₦{fmt(stats?.totalAirtimeSold ?? 0)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <BarChart3 className="w-4 h-4" />
                Data
              </div>
              <span className="font-semibold text-foreground text-sm">
                ₦{fmt(stats?.totalDataSold ?? 0)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Bolt className="w-4 h-4" />
                Bills
              </div>
              <span className="font-semibold text-foreground text-sm">
                ₦{fmt(stats?.totalBillsPaid ?? 0)}
              </span>
            </div>
            <div className="flex items-center justify-between border-t border-border pt-3">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <UserCheck className="w-4 h-4" />
                Admins
              </div>
              <span className="font-semibold text-[#D4AF37] text-sm">
                {stats?.adminCount ?? 0}
              </span>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
