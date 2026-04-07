import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  useGetWallet,
  useGetWalletTransactions,
  useWithdrawWallet,
  useTransferWallet,
  useInitiateFlutterwavePayment,
} from "@workspace/api-client-react";
import { AppLayout } from "@/components/layout/app-layout";
import { useAuth } from "@/lib/auth-provider";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import {
  Loader2,
  ArrowDownToLine,
  ArrowUpFromLine,
  Send,
  CreditCard,
  ShieldCheck,
  ExternalLink,
} from "lucide-react";

// Extend window type for Paystack inline JS
declare global {
  interface Window {
    PaystackPop: {
      new (): {
        resumeTransaction: (
          accessCode: string,
          callbacks: {
            onSuccess?: (transaction: { reference: string }) => void;
            onCancel?: () => void;
            onLoad?: (response: any) => void;
          }
        ) => void;
      };
    };
  }
}

const API_BASE = "/api";

export default function WalletPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const { data: wallet, refetch } = useGetWallet();
  const { data: txData } = useGetWalletTransactions();
  const token = localStorage.getItem("auth_token");

  const [activeModal, setActiveModal] = useState<"fund" | "withdraw" | "transfer" | null>(null);
  const [paystackLoading, setPaystackLoading] = useState(false);
  const [flutterwaveLoading, setFlutterwaveLoading] = useState(false);

  const withdraw = useWithdrawWallet();
  const transfer = useTransferWallet();
  const initFlw = useInitiateFlutterwavePayment();

  const fundForm = useForm({ defaultValues: { amount: 5000 } });
  const withdrawForm = useForm({ defaultValues: { amount: 1000, bankAccount: "", bankCode: "" } });
  const transferForm = useForm({ defaultValues: { amount: 100, recipientPhone: "" } });

  // ── Paystack ─────────────────────────────────────────────────────────────
  const onPayWithPaystack = async () => {
    const amount = Number(fundForm.getValues("amount"));
    if (!amount || amount < 100) {
      toast({ title: "Invalid amount", description: "Minimum deposit is ₦100", variant: "destructive" });
      return;
    }

    setPaystackLoading(true);
    try {
      const res = await fetch(`${API_BASE}/payments/paystack/initiate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ amount, email: user?.email || `user${user?.id}@agsmartshares.ng` }),
      });
      const data = await res.json();

      if (!res.ok || !data.accessCode) {
        throw new Error(data.error || "Could not initiate payment");
      }

      const { accessCode, reference } = data;

      if (!window.PaystackPop) {
        toast({ title: "Paystack not loaded", description: "Please refresh and try again.", variant: "destructive" });
        return;
      }

      const popup = new window.PaystackPop();
      popup.resumeTransaction(accessCode, {
        onSuccess: async (transaction) => {
          // Verify and credit immediately
          try {
            const verifyRes = await fetch(`${API_BASE}/payments/paystack/verify`, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
              },
              body: JSON.stringify({ reference: transaction.reference || reference }),
            });
            const verifyData = await verifyRes.json();
            if (verifyRes.ok) {
              toast({
                title: "Wallet Funded! 🎉",
                description: `₦${Number(verifyData.amount || amount).toLocaleString()} has been added to your wallet.`,
              });
              setActiveModal(null);
              fundForm.reset();
              refetch();
            } else {
              throw new Error(verifyData.error);
            }
          } catch (e: any) {
            toast({
              title: "Payment received — verifying",
              description: "Your payment is being verified. Balance will update shortly.",
            });
            setActiveModal(null);
            refetch();
          }
        },
        onCancel: () => {
          toast({ title: "Payment cancelled", description: "No charge was made.", variant: "destructive" });
        },
      });
    } catch (e: any) {
      toast({ title: "Payment failed", description: e.message, variant: "destructive" });
    } finally {
      setPaystackLoading(false);
    }
  };

  // ── Flutterwave (secondary) ───────────────────────────────────────────────
  const onPayWithFlutterwave = async () => {
    const amount = Number(fundForm.getValues("amount"));
    if (!amount || amount < 100) {
      toast({ title: "Invalid amount", description: "Minimum deposit is ₦100", variant: "destructive" });
      return;
    }

    setFlutterwaveLoading(true);
    try {
      const data = await initFlw.mutateAsync({
        data: { amount, email: user?.email || "" },
      });
      const paymentLink = (data as any).paymentLink;
      if (paymentLink) {
        window.open(paymentLink, "_blank");
        toast({
          title: "Flutterwave opened",
          description: "Complete your payment in the new tab. Your wallet will update automatically.",
        });
        setActiveModal(null);
      } else {
        throw new Error("No payment link received");
      }
    } catch (e: any) {
      toast({ title: "Flutterwave failed", description: e.message, variant: "destructive" });
    } finally {
      setFlutterwaveLoading(false);
    }
  };

  // ── Withdraw ──────────────────────────────────────────────────────────────
  const onWithdraw = async (data: any) => {
    try {
      await withdraw.mutateAsync({
        data: { amount: Number(data.amount), bankAccount: data.bankAccount, bankCode: data.bankCode },
      });
      toast({ title: "Withdrawal Initiated", description: "Funds are on the way to your bank." });
      setActiveModal(null);
      refetch();
    } catch (e: any) {
      toast({ title: "Failed", description: e.message, variant: "destructive" });
    }
  };

  // ── Transfer ──────────────────────────────────────────────────────────────
  const onTransfer = async (data: any) => {
    try {
      await transfer.mutateAsync({
        data: { amount: Number(data.amount), recipientPhone: data.recipientPhone },
      });
      toast({ title: "Transfer Successful", description: "Funds sent to recipient." });
      setActiveModal(null);
      refetch();
    } catch (e: any) {
      toast({ title: "Failed", description: e.message, variant: "destructive" });
    }
  };

  return (
    <AppLayout>
      <div className="space-y-8 pb-24 md:pb-0">
        <header>
          <h1 className="text-3xl md:text-4xl font-display font-bold">Naira Wallet</h1>
          <p className="text-muted-foreground mt-1">Manage your funds, deposits, and withdrawals.</p>
        </header>

        {/* Balance Card */}
        <Card className="p-8 bg-gradient-to-br from-primary/20 to-muted/50 border-primary/20 relative overflow-hidden">
          <div className="absolute top-0 right-0 p-8 opacity-10">
            <CreditCard className="w-32 h-32 text-primary" />
          </div>
          <p className="text-primary/80 font-semibold mb-2">Available Balance</p>
          <h2 className="text-5xl font-display font-bold text-foreground mb-8">
            ₦{(wallet?.balance || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
          </h2>
          <div className="flex flex-wrap gap-4 relative z-10">
            <Button
              onClick={() => setActiveModal("fund")}
              className="bg-primary hover:bg-primary/90 text-white rounded-xl h-12 px-6"
            >
              <ArrowDownToLine className="w-4 h-4 mr-2" /> Deposit
            </Button>
            <Button
              onClick={() => setActiveModal("withdraw")}
              variant="outline"
              className="border-border hover:bg-muted rounded-xl h-12 px-6"
            >
              <ArrowUpFromLine className="w-4 h-4 mr-2" /> Withdraw
            </Button>
            <Button
              onClick={() => setActiveModal("transfer")}
              variant="outline"
              className="border-border hover:bg-muted rounded-xl h-12 px-6"
            >
              <Send className="w-4 h-4 mr-2" /> Send
            </Button>
          </div>
        </Card>

        {/* Transactions */}
        <Card className="p-6 bg-card border-border">
          <h3 className="font-semibold text-lg mb-6">Transaction History</h3>
          <div className="space-y-2">
            {txData?.transactions && txData.transactions.length > 0 ? (
              txData.transactions.map((tx) => (
                <div
                  key={tx.id}
                  className="flex justify-between items-center p-4 bg-muted/50 rounded-xl border border-border"
                >
                  <div>
                    <p className="font-medium text-foreground">{tx.description}</p>
                    <p className="text-xs text-muted-foreground">
                      {format(new Date(tx.createdAt), "MMM dd, yyyy h:mm a")}
                    </p>
                  </div>
                  <div className="text-right">
                    <p
                      className={`font-bold ${
                        ["fund", "cashback", "share_sell"].includes(tx.type)
                          ? "text-primary"
                          : "text-foreground"
                      }`}
                    >
                      {["fund", "cashback", "share_sell"].includes(tx.type) ? "+" : "-"}₦
                      {Number(tx.amount).toLocaleString()}
                    </p>
                    <p className="text-xs text-muted-foreground capitalize">{tx.status}</p>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-center text-muted-foreground py-8">No transactions yet.</p>
            )}
          </div>
        </Card>
      </div>

      {/* ── Deposit Modal ──────────────────────────────────────────────────── */}
      <Dialog open={activeModal === "fund"} onOpenChange={(open) => !open && setActiveModal(null)}>
        <DialogContent className="bg-card border-border rounded-3xl max-w-md">
          <DialogHeader>
            <DialogTitle className="text-2xl font-display text-foreground">Fund Wallet</DialogTitle>
          </DialogHeader>

          <div className="pt-4 space-y-6">
            {/* Amount input */}
            <div>
              <label className="text-sm text-muted-foreground">Amount (₦)</label>
              <div className="relative mt-1">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-lg font-bold text-muted-foreground">
                  ₦
                </span>
                <Input
                  {...fundForm.register("amount")}
                  type="number"
                  min={100}
                  className="h-14 pl-8 text-lg bg-input border-border rounded-xl font-bold"
                />
              </div>
              {/* Quick amounts */}
              <div className="flex gap-2 mt-2">
                {[1000, 2000, 5000, 10000].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => fundForm.setValue("amount", amt)}
                    className="flex-1 text-xs py-1.5 rounded-lg bg-muted hover:bg-primary/10 hover:text-primary border border-border transition-colors font-medium"
                  >
                    ₦{amt.toLocaleString()}
                  </button>
                ))}
              </div>
            </div>

            {/* Paystack — Primary */}
            <div className="space-y-3">
              <Button
                type="button"
                onClick={onPayWithPaystack}
                disabled={paystackLoading}
                className="w-full h-14 bg-primary hover:bg-primary/90 text-white text-base font-bold rounded-xl shadow-[0_0_20px_rgba(0,135,81,0.3)] flex items-center gap-3"
              >
                {paystackLoading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <>
                    <ShieldCheck className="w-5 h-5" />
                    Pay with Paystack
                    <Badge className="ml-auto bg-white/20 text-white text-[10px] font-bold px-2 py-0.5 border-0">
                      RECOMMENDED
                    </Badge>
                  </>
                )}
              </Button>

              <p className="text-[11px] text-center text-muted-foreground">
                Card · Bank Transfer · USSD · QR — Secured by Paystack
              </p>
            </div>

            {/* Divider */}
            <div className="flex items-center gap-3">
              <div className="flex-1 border-t border-border" />
              <span className="text-xs text-muted-foreground font-medium">or use</span>
              <div className="flex-1 border-t border-border" />
            </div>

            {/* Flutterwave — Secondary */}
            <Button
              type="button"
              onClick={onPayWithFlutterwave}
              disabled={flutterwaveLoading}
              variant="outline"
              className="w-full h-12 border-border hover:bg-muted rounded-xl flex items-center gap-2"
            >
              {flutterwaveLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <ExternalLink className="w-4 h-4" />
                  Pay with Flutterwave
                </>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Withdraw Modal ─────────────────────────────────────────────────── */}
      <Dialog open={activeModal === "withdraw"} onOpenChange={(open) => !open && setActiveModal(null)}>
        <DialogContent className="bg-card border-border rounded-3xl">
          <DialogHeader>
            <DialogTitle className="text-2xl font-display text-foreground">Withdraw Funds</DialogTitle>
          </DialogHeader>
          <form onSubmit={withdrawForm.handleSubmit(onWithdraw)} className="space-y-4 pt-4">
            <div>
              <label className="text-sm text-muted-foreground">Amount (₦)</label>
              <Input
                {...withdrawForm.register("amount")}
                type="number"
                className="h-14 mt-1 text-lg bg-input border-border rounded-xl"
              />
            </div>
            <div>
              <label className="text-sm text-muted-foreground">Account Number</label>
              <Input
                {...withdrawForm.register("bankAccount")}
                className="h-14 mt-1 text-lg bg-input border-border rounded-xl"
              />
            </div>
            <div>
              <label className="text-sm text-muted-foreground">Bank Code</label>
              <Input
                {...withdrawForm.register("bankCode")}
                placeholder="e.g. 058 for GTB"
                className="h-14 mt-1 text-lg bg-input border-border rounded-xl"
              />
            </div>
            <Button
              type="submit"
              disabled={withdraw.isPending}
              className="w-full h-14 text-lg font-bold rounded-xl mt-2"
            >
              {withdraw.isPending ? <Loader2 className="animate-spin" /> : "Withdraw"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* ── Transfer Modal ─────────────────────────────────────────────────── */}
      <Dialog open={activeModal === "transfer"} onOpenChange={(open) => !open && setActiveModal(null)}>
        <DialogContent className="bg-card border-border rounded-3xl">
          <DialogHeader>
            <DialogTitle className="text-2xl font-display text-foreground">Send to Friend</DialogTitle>
          </DialogHeader>
          <form onSubmit={transferForm.handleSubmit(onTransfer)} className="space-y-4 pt-4">
            <div>
              <label className="text-sm text-muted-foreground">Amount (₦)</label>
              <Input
                {...transferForm.register("amount")}
                type="number"
                className="h-14 mt-1 text-lg bg-input border-border rounded-xl"
              />
            </div>
            <div>
              <label className="text-sm text-muted-foreground">Recipient Phone Number</label>
              <Input
                {...transferForm.register("recipientPhone")}
                className="h-14 mt-1 text-lg bg-input border-border rounded-xl"
              />
            </div>
            <Button
              type="submit"
              disabled={transfer.isPending}
              className="w-full h-14 bg-primary text-lg font-bold rounded-xl mt-2"
            >
              {transfer.isPending ? <Loader2 className="animate-spin" /> : "Send Funds"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
