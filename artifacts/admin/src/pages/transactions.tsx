import React, { useState } from "react";
import { useAdminGetTransactions } from "@workspace/api-client-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { ChevronLeft, ChevronRight, RefreshCw } from "lucide-react";
import { format } from "date-fns";

const TX_TYPES = [
  { value: "all", label: "All Types" },
  { value: "fund", label: "Deposit" },
  { value: "withdraw", label: "Withdraw" },
  { value: "transfer", label: "Transfer" },
  { value: "airtime", label: "Airtime" },
  { value: "data", label: "Data" },
  { value: "bill", label: "Bill" },
  { value: "share_buy", label: "Share Buy" },
  { value: "share_sell", label: "Share Sell" },
  { value: "mining", label: "Mining" },
  { value: "spin", label: "Spin" },
  { value: "referral", label: "Referral" },
];

const TX_COLORS: Record<string, string> = {
  fund: "bg-primary/10 text-primary border-primary/20",
  withdraw: "bg-red-500/10 text-red-400 border-red-500/20",
  transfer: "bg-blue-500/10 text-blue-400 border-blue-500/20",
  airtime: "bg-purple-500/10 text-purple-400 border-purple-500/20",
  data: "bg-indigo-500/10 text-indigo-400 border-indigo-500/20",
  bill: "bg-orange-500/10 text-orange-400 border-orange-500/20",
  share_buy: "bg-[#D4AF37]/10 text-[#D4AF37] border-[#D4AF37]/20",
  share_sell: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20",
  mining: "bg-cyan-500/10 text-cyan-400 border-cyan-500/20",
  spin: "bg-pink-500/10 text-pink-400 border-pink-500/20",
  referral: "bg-teal-500/10 text-teal-400 border-teal-500/20",
};

export default function Transactions() {
  const [txType, setTxType] = useState("all");
  const [page, setPage] = useState(1);

  const params = {
    type: txType !== "all" ? txType : undefined,
    page,
    limit: 50,
  };

  const { data, isLoading, refetch } = useAdminGetTransactions({ params });
  const totalPages = data ? Math.ceil(data.total / 50) : 1;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Transactions</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {data?.total ?? "—"} total transactions
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={txType} onValueChange={v => { setTxType(v); setPage(1); }}>
            <SelectTrigger className="w-40 border-border bg-input text-foreground h-9 text-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-card border-border text-foreground">
              {TX_TYPES.map(t => (
                <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" onClick={() => refetch()} className="border-border h-9">
            <RefreshCw className="w-4 h-4" />
          </Button>
        </div>
      </div>

      <Card className="bg-card border-border overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="border-border hover:bg-transparent">
                <TableHead className="text-muted-foreground text-xs font-semibold uppercase">ID</TableHead>
                <TableHead className="text-muted-foreground text-xs font-semibold uppercase">User</TableHead>
                <TableHead className="text-muted-foreground text-xs font-semibold uppercase">Type</TableHead>
                <TableHead className="text-muted-foreground text-xs font-semibold uppercase text-right">Amount (₦)</TableHead>
                <TableHead className="text-muted-foreground text-xs font-semibold uppercase">Description</TableHead>
                <TableHead className="text-muted-foreground text-xs font-semibold uppercase">Status</TableHead>
                <TableHead className="text-muted-foreground text-xs font-semibold uppercase text-right">Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading
                ? Array.from({ length: 10 }).map((_, i) => (
                    <TableRow key={i} className="border-border">
                      {Array.from({ length: 7 }).map((_, j) => (
                        <TableCell key={j}><Skeleton className="h-4 w-full" /></TableCell>
                      ))}
                    </TableRow>
                  ))
                : data?.transactions.map((tx) => (
                    <TableRow key={tx.id} className="border-border hover:bg-secondary/20 transition-colors">
                      <TableCell className="text-muted-foreground text-xs font-mono">#{tx.id}</TableCell>
                      <TableCell>
                        <div>
                          <p className="text-sm text-foreground font-medium">{tx.userName}</p>
                          <p className="text-xs text-muted-foreground font-mono">{tx.agId}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge
                          className={`text-[10px] px-1.5 h-5 rounded border font-medium ${TX_COLORS[tx.type] || "bg-muted text-muted-foreground border-border"}`}
                        >
                          {tx.type}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right font-semibold text-sm text-foreground">
                        {tx.amount.toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground max-w-[200px] truncate">
                        {tx.description}
                      </TableCell>
                      <TableCell>
                        <Badge
                          className={`text-[10px] px-1.5 h-5 rounded border ${tx.status === "success" ? "bg-primary/10 text-primary border-primary/20" : tx.status === "pending" ? "bg-yellow-500/10 text-yellow-400 border-yellow-500/20" : "bg-red-500/10 text-red-400 border-red-500/20"}`}
                        >
                          {tx.status}
                        </Badge>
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
            <p className="text-xs text-muted-foreground">
              Page {page} of {totalPages} · {data?.total} total
            </p>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                className="h-8 border-border"
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="h-8 border-border"
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
