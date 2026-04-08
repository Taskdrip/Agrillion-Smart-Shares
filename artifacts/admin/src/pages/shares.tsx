import React, { useState } from "react";
import {
  useAdminGetShareState,
  useAdminGetShareTransactions,
  useGetSharePhases,
} from "@workspace/api-client-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { ChevronLeft, ChevronRight, TrendingUp, TrendingDown, RefreshCw } from "lucide-react";
import { format } from "date-fns";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";

export default function Shares() {
  const [page, setPage] = useState(1);

  const { data: shareState, isLoading: stateLoading, refetch: refetchState } = useAdminGetShareState();
  const { data: txsData, isLoading: txsLoading, refetch: refetchTxs } = useAdminGetShareTransactions({ params: { page, limit: 50 } });
  const { data: phases } = useGetSharePhases();

  const totalPages = txsData ? Math.ceil(txsData.total / 50) : 1;

  const chartData = phases?.phases?.slice(0, (shareState?.currentPhase ?? 1) + 5).map((p: any) => ({
    phase: `P${p.phase}`,
    price: p.price,
  })) ?? [];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Share Market</h1>
          <p className="text-sm text-muted-foreground mt-1">AG Share state and transaction history</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => { refetchState(); refetchTxs(); }}
          className="border-border"
        >
          <RefreshCw className="w-4 h-4 mr-2" />
          Refresh
        </Button>
      </div>

      {/* Share State Cards */}
      {stateLoading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-lg" />
          ))}
        </div>
      ) : shareState && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="p-5 bg-card border-border">
              <p className="text-xs text-muted-foreground uppercase tracking-wider mb-2">Current Price</p>
              <p className="text-2xl font-bold text-[#D4AF37]">
                ₦{shareState.currentPrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 })}
              </p>
              <p className="text-xs text-muted-foreground mt-1">per AG Share</p>
            </Card>
            <Card className="p-5 bg-card border-border">
              <p className="text-xs text-muted-foreground uppercase tracking-wider mb-2">Phase</p>
              <p className="text-2xl font-bold text-foreground">{shareState.currentPhase}/50</p>
              <div className="mt-2">
                <div className="flex justify-between text-xs text-muted-foreground mb-1">
                  <span>Phase fill</span>
                  <span>{shareState.phaseProgress}%</span>
                </div>
                <div className="h-1.5 bg-secondary rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary rounded-full"
                    style={{ width: `${shareState.phaseProgress}%` }}
                  />
                </div>
              </div>
            </Card>
            <Card className="p-5 bg-card border-border">
              <p className="text-xs text-muted-foreground uppercase tracking-wider mb-2">Total Sold</p>
              <p className="text-2xl font-bold text-foreground">
                {(shareState.totalSold / 1_000_000).toFixed(3)}M
              </p>
              <p className="text-xs text-muted-foreground mt-1">AG Shares</p>
            </Card>
            <Card className="p-5 bg-card border-border">
              <p className="text-xs text-muted-foreground uppercase tracking-wider mb-2">Liquidity Pool</p>
              <p className="text-2xl font-bold text-primary">
                ₦{shareState.liquidityPool.toLocaleString(undefined, { minimumFractionDigits: 0 })}
              </p>
              <p className="text-xs text-muted-foreground mt-1">reserve fund</p>
            </Card>
          </div>

          {/* Price chart */}
          {chartData.length > 1 && (
            <Card className="p-5 bg-card border-border">
              <h3 className="text-sm font-semibold text-foreground mb-4">Price Across Phases</h3>
              <ResponsiveContainer width="100%" height={200}>
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="goldGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#D4AF37" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#D4AF37" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(0 0% 14%)" />
                  <XAxis dataKey="phase" tick={{ fill: "hsl(0 0% 55%)", fontSize: 10 }} />
                  <YAxis tick={{ fill: "hsl(0 0% 55%)", fontSize: 10 }} tickFormatter={v => `₦${v}`} />
                  <Tooltip
                    contentStyle={{ background: "hsl(0 0% 9%)", border: "1px solid hsl(0 0% 14%)", borderRadius: 8 }}
                    labelStyle={{ color: "hsl(0 0% 95%)" }}
                    itemStyle={{ color: "#D4AF37" }}
                    formatter={(v: any) => [`₦${v}`, "Price"]}
                  />
                  <Area
                    type="monotone"
                    dataKey="price"
                    stroke="#D4AF37"
                    strokeWidth={2}
                    fill="url(#goldGrad)"
                    dot={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </Card>
          )}
        </>
      )}

      {/* Share Transactions */}
      <Card className="bg-card border-border overflow-hidden">
        <div className="p-4 border-b border-border">
          <h2 className="text-sm font-semibold text-foreground">Share Transactions</h2>
          <p className="text-xs text-muted-foreground mt-0.5">{txsData?.total ?? "—"} total share transactions</p>
        </div>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="border-border hover:bg-transparent">
                <TableHead className="text-muted-foreground text-xs font-semibold uppercase">User</TableHead>
                <TableHead className="text-muted-foreground text-xs font-semibold uppercase">Type</TableHead>
                <TableHead className="text-muted-foreground text-xs font-semibold uppercase text-right">Shares (AG)</TableHead>
                <TableHead className="text-muted-foreground text-xs font-semibold uppercase text-right">Amount (₦)</TableHead>
                <TableHead className="text-muted-foreground text-xs font-semibold uppercase text-right">Price/AG</TableHead>
                <TableHead className="text-muted-foreground text-xs font-semibold uppercase text-right">Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {txsLoading
                ? Array.from({ length: 8 }).map((_, i) => (
                    <TableRow key={i} className="border-border">
                      {Array.from({ length: 6 }).map((_, j) => (
                        <TableCell key={j}><Skeleton className="h-4 w-full" /></TableCell>
                      ))}
                    </TableRow>
                  ))
                : txsData?.transactions.map((tx) => (
                    <TableRow key={tx.id} className="border-border hover:bg-secondary/20 transition-colors">
                      <TableCell>
                        <div>
                          <p className="text-sm text-foreground font-medium">{tx.userName}</p>
                          <p className="text-xs text-muted-foreground font-mono">{tx.agId}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge className={`text-[10px] px-2 h-5 rounded border ${tx.type === "buy" ? "bg-primary/10 text-primary border-primary/20" : "bg-red-500/10 text-red-400 border-red-500/20"}`}>
                          {tx.type === "buy" ? (
                            <span className="flex items-center gap-1">
                              <TrendingUp className="w-2.5 h-2.5" /> BUY
                            </span>
                          ) : (
                            <span className="flex items-center gap-1">
                              <TrendingDown className="w-2.5 h-2.5" /> SELL
                            </span>
                          )}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right font-semibold text-sm text-[#D4AF37]">
                        {tx.shares.toLocaleString(undefined, { minimumFractionDigits: 4 })}
                      </TableCell>
                      <TableCell className="text-right font-semibold text-sm text-foreground">
                        ₦{tx.nairaAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </TableCell>
                      <TableCell className="text-right text-sm text-muted-foreground font-mono">
                        ₦{tx.sharePrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 })}
                      </TableCell>
                      <TableCell className="text-right text-xs text-muted-foreground">
                        {format(new Date(tx.createdAt), "MMM d, HH:mm")}
                      </TableCell>
                    </TableRow>
                  ))}
            </TableBody>
          </Table>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between p-4 border-t border-border">
            <p className="text-xs text-muted-foreground">Page {page} of {totalPages}</p>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="outline" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="h-8 border-border">
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <Button size="sm" variant="outline" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages} className="h-8 border-border">
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
