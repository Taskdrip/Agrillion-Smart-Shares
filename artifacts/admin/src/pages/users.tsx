import React, { useState } from "react";
import {
  useAdminGetUsers,
  useAdminUpdateUser,
  useAdminFundUser,
  useAdminDeleteUser,
} from "@workspace/api-client-react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Label } from "@/components/ui/label";
import {
  Search, UserCheck, UserX, Wallet, Trash2, ChevronLeft, ChevronRight, RefreshCw,
} from "lucide-react";
import { format } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";
import type { AdminUser } from "@workspace/api-client-react";

export default function Users() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);

  const [fundUser, setFundUser] = useState<AdminUser | null>(null);
  const [fundAmount, setFundAmount] = useState("");
  const [fundNote, setFundNote] = useState("");

  const [deleteUser, setDeleteUser] = useState<AdminUser | null>(null);

  const searchTimer = React.useRef<any>(null);
  function handleSearch(v: string) {
    setSearch(v);
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => {
      setDebouncedSearch(v);
      setPage(1);
    }, 400);
  }

  const params = {
    search: debouncedSearch || undefined,
    page,
    limit: 50,
  };

  const { data, isLoading, refetch } = useAdminGetUsers({ params });
  const updateMut = useAdminUpdateUser();
  const fundMut = useAdminFundUser();
  const deleteMut = useAdminDeleteUser();

  function toggleAdmin(user: AdminUser) {
    updateMut.mutate(
      { id: user.id, data: { isAdmin: !user.isAdmin } },
      {
        onSuccess: () => {
          refetch();
        },
      }
    );
  }

  function handleFund() {
    if (!fundUser || !fundAmount) return;
    fundMut.mutate(
      { id: fundUser.id, data: { amount: parseFloat(fundAmount), note: fundNote || undefined } },
      {
        onSuccess: () => {
          setFundUser(null);
          setFundAmount("");
          setFundNote("");
          refetch();
        },
      }
    );
  }

  function handleDelete() {
    if (!deleteUser) return;
    deleteMut.mutate(
      { id: deleteUser.id },
      {
        onSuccess: () => {
          setDeleteUser(null);
          refetch();
        },
      }
    );
  }

  const totalPages = data ? Math.ceil(data.total / 50) : 1;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Users</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {data?.total ?? "—"} total registered users
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => refetch()}
          className="border-border"
        >
          <RefreshCw className="w-4 h-4 mr-2" />
          Refresh
        </Button>
      </div>

      <Card className="bg-card border-border overflow-hidden">
        <div className="p-4 border-b border-border">
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search name, email, phone…"
              value={search}
              onChange={e => handleSearch(e.target.value)}
              className="pl-9 bg-input border-border text-foreground"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="border-border hover:bg-transparent">
                <TableHead className="text-muted-foreground text-xs font-semibold uppercase">User</TableHead>
                <TableHead className="text-muted-foreground text-xs font-semibold uppercase">AG ID</TableHead>
                <TableHead className="text-muted-foreground text-xs font-semibold uppercase">Contact</TableHead>
                <TableHead className="text-muted-foreground text-xs font-semibold uppercase text-right">Wallet (₦)</TableHead>
                <TableHead className="text-muted-foreground text-xs font-semibold uppercase text-right">Shares (AG)</TableHead>
                <TableHead className="text-muted-foreground text-xs font-semibold uppercase text-right">Txns</TableHead>
                <TableHead className="text-muted-foreground text-xs font-semibold uppercase text-right">Joined</TableHead>
                <TableHead className="text-muted-foreground text-xs font-semibold uppercase text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading
                ? Array.from({ length: 8 }).map((_, i) => (
                    <TableRow key={i} className="border-border">
                      {Array.from({ length: 8 }).map((_, j) => (
                        <TableCell key={j}><Skeleton className="h-4 w-full" /></TableCell>
                      ))}
                    </TableRow>
                  ))
                : data?.users.map((u) => (
                    <TableRow key={u.id} className="border-border hover:bg-secondary/20 transition-colors">
                      <TableCell className="font-medium text-foreground">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-xs font-bold text-primary flex-shrink-0">
                            {u.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="text-sm font-medium text-foreground">{u.name}</p>
                            {u.isAdmin && (
                              <Badge className="text-[9px] bg-[#D4AF37]/10 text-[#D4AF37] border-[#D4AF37]/20 px-1.5 h-4 rounded">
                                ADMIN
                              </Badge>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-muted-foreground text-sm font-mono">{u.agId}</TableCell>
                      <TableCell className="text-muted-foreground text-sm">{u.email || u.phone || "—"}</TableCell>
                      <TableCell className="text-right font-semibold text-sm text-foreground">
                        {u.walletBalance.toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </TableCell>
                      <TableCell className="text-right font-semibold text-sm text-[#D4AF37]">
                        {u.shareBalance.toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 4 })}
                      </TableCell>
                      <TableCell className="text-right text-sm text-muted-foreground">{u.totalTransactions}</TableCell>
                      <TableCell className="text-right text-xs text-muted-foreground">
                        {format(new Date(u.createdAt), "MMM d, yyyy")}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setFundUser(u)}
                            className="h-7 w-7 p-0 text-primary hover:bg-primary/10"
                            title="Fund wallet"
                          >
                            <Wallet className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => toggleAdmin(u)}
                            className={`h-7 w-7 p-0 ${u.isAdmin ? "text-[#D4AF37] hover:bg-[#D4AF37]/10" : "text-muted-foreground hover:bg-muted"}`}
                            title={u.isAdmin ? "Remove admin" : "Grant admin"}
                          >
                            {u.isAdmin ? <UserCheck className="w-3.5 h-3.5" /> : <UserX className="w-3.5 h-3.5" />}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setDeleteUser(u)}
                            className="h-7 w-7 p-0 text-destructive hover:bg-destructive/10"
                            title="Delete user"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
            </TableBody>
          </Table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between p-4 border-t border-border">
            <p className="text-xs text-muted-foreground">
              Page {page} of {totalPages}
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

      {/* Fund wallet dialog */}
      <Dialog open={!!fundUser} onOpenChange={() => setFundUser(null)}>
        <DialogContent className="bg-card border-border text-foreground">
          <DialogHeader>
            <DialogTitle>Fund Wallet — {fundUser?.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">
              Current balance: ₦{fundUser?.walletBalance.toLocaleString("en-NG", { minimumFractionDigits: 2 }) ?? "—"}
            </p>
            <div className="space-y-2">
              <Label>Amount (₦)</Label>
              <Input
                type="number"
                value={fundAmount}
                onChange={e => setFundAmount(e.target.value)}
                placeholder="e.g. 5000"
                className="bg-input border-border"
              />
            </div>
            <div className="space-y-2">
              <Label>Note (optional)</Label>
              <Input
                value={fundNote}
                onChange={e => setFundNote(e.target.value)}
                placeholder="Admin credit"
                className="bg-input border-border"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFundUser(null)} className="border-border">
              Cancel
            </Button>
            <Button
              onClick={handleFund}
              disabled={!fundAmount || fundMut.isPending}
              className="bg-primary text-primary-foreground"
            >
              {fundMut.isPending ? "Processing…" : "Fund Wallet"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation dialog */}
      <Dialog open={!!deleteUser} onOpenChange={() => setDeleteUser(null)}>
        <DialogContent className="bg-card border-border text-foreground">
          <DialogHeader>
            <DialogTitle>Delete User</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground py-2">
            Are you sure you want to permanently delete <strong className="text-foreground">{deleteUser?.name}</strong>?
            This will erase all their data including wallet and shares. This action cannot be undone.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteUser(null)} className="border-border">
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={deleteMut.isPending}
            >
              {deleteMut.isPending ? "Deleting…" : "Delete Permanently"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
