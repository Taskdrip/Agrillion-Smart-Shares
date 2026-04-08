import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  useGetWallet,
  useGetWalletTransactions,
  useWithdrawWallet,
  useTransferWallet,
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
  AlertCircle,
} from "lucide-react";

declare global {
  interface Window {
    // Paystack inline v2 (constructor-based)
    PaystackPop: (new () => {
      newTransaction: (config: {
        key: string;
        email: string;
        amount: number;
        ref?: string;
        onSuccess?: (transaction: { reference: string; status: string }) => void;
        onCancel?: () => void;
      }) => void;
    }) & {
      // Paystack inline v1 (object-based fallback)
      setup?: (config: {
        key: string;
        email: string;
        amount: number;
        ref?: string;
        callback?: (response: { reference: string }) => void;
        onClose?: () => void;
      }) => { openIframe: () => void };
    };
    FlutterwaveCheckout?: (config: {
      public_key: string;
      tx_ref: string;
      amount: number;
      currency: string;
      payment_options?: string;
      customer: { email: string; phone_number?: string; name: string };
      customizations?: { title?: string; description?: string; logo?: string };
      callback: (data: {
        transaction_id: number;
        tx_ref: string;
        flw_ref: string;
        status: string;
        amount: number;
      }) => void;
      onclose: () => void;
    }) => void;
  }
}

const API_BASE = "/api";

async function loadPaymentConfig(token: string | null): Promise<{ paystackPublicKey: string; flutterwavePublicKey: string }> {
  const res = await fetch(`${API_BASE}/payments/config`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json();
  return {
    paystackPublicKey: data.paystackPublicKey || "",
    flutterwavePublicKey: data.flutterwavePublicKey || "",
  };
}

// ── Nigerian banks ────────────────────────────────────────────────────────────
const NIGERIAN_BANKS = [
  { name: "Access Bank", code: "044" },
  { name: "Citibank Nigeria", code: "023" },
  { name: "Ecobank Nigeria", code: "050" },
  { name: "Fidelity Bank", code: "070" },
  { name: "First Bank of Nigeria", code: "011" },
  { name: "First City Monument Bank (FCMB)", code: "214" },
  { name: "Globus Bank", code: "00103" },
  { name: "Guaranty Trust Bank (GTB)", code: "058" },
  { name: "Heritage Bank", code: "030" },
  { name: "Keystone Bank", code: "082" },
  { name: "Kuda Bank", code: "50211" },
  { name: "Moniepoint MFB", code: "50515" },
  { name: "OPay Digital Services", code: "100004" },
  { name: "Palmpay", code: "100033" },
  { name: "Polaris Bank", code: "076" },
  { name: "Providus Bank", code: "101" },
  { name: "Stanbic IBTC Bank", code: "221" },
  { name: "Standard Chartered Bank", code: "068" },
  { name: "Sterling Bank", code: "232" },
  { name: "Titan Trust Bank", code: "102" },
  { name: "Union Bank of Nigeria", code: "032" },
  { name: "United Bank for Africa (UBA)", code: "033" },
  { name: "Unity Bank", code: "215" },
  { name: "VFD Microfinance Bank", code: "566" },
  { name: "Wema Bank", code: "035" },
  { name: "Zenith Bank", code: "057" },
];

// ── Validation schemas ────────────────────────────────────────────────────────
const withdrawSchema = z.object({
  amount: z.coerce.number().min(100, "Minimum withdrawal is ₦100"),
  bankCode: z.string().min(1, "Please select a bank"),
  bankAccount: z
    .string()
    .min(10, "Account number must be 10 digits")
    .max(10, "Account number must be 10 digits")
    .regex(/^\d+$/, "Account number must contain only digits"),
});

const transferSchema = z.object({
  amount: z.coerce.number().min(100, "Minimum transfer is ₦100"),
  recipientPhone: z
    .string()
    .min(10, "Enter a valid phone number")
    .max(14, "Enter a valid phone number")
    .regex(/^(\+?234|0)\d{9,10}$/, "Enter a valid Nigerian phone number"),
});

type WithdrawForm = z.infer<typeof withdrawSchema>;
type TransferForm = z.infer<typeof transferSchema>;

// ── Field error helper ────────────────────────────────────────────────────────
function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="mt-1.5 text-xs text-destructive flex items-center gap-1">
      <AlertCircle className="w-3 h-3 flex-shrink-0" /> {message}
    </p>
  );
}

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

  const fundForm = useForm({ defaultValues: { amount: 5000 } });

  const withdrawForm = useForm<WithdrawForm>({
    resolver: zodResolver(withdrawSchema),
    defaultValues: { amount: 1000, bankCode: "", bankAccount: "" },
  });

  const transferForm = useForm<TransferForm>({
    resolver: zodResolver(transferSchema),
    defaultValues: { amount: 500, recipientPhone: "" },
  });

  const walletBalance = wallet?.balance || 0;

  // ── Shared: verify Paystack reference after popup or redirect-back ────────
  const verifyPaystack = React.useCallback(async (reference: string, paidAmount?: number) => {
    const currentToken = localStorage.getItem("auth_token");
    try {
      const verifyRes = await fetch(`${API_BASE}/payments/paystack/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${currentToken}` },
        body: JSON.stringify({ reference }),
      });
      const verifyData = await verifyRes.json();
      if (verifyRes.ok && !verifyData.error) {
        toast({
          title: "Wallet Funded!",
          description: `₦${Number(verifyData.amount || paidAmount || 0).toLocaleString()} added to your wallet.`,
        });
        setActiveModal(null);
        fundForm.reset();
        refetch();
      } else {
        throw new Error(verifyData.error || "Verification failed");
      }
    } catch {
      toast({ title: "Payment received", description: "Your balance will update shortly." });
      setActiveModal(null);
      setTimeout(() => refetch(), 3000);
    }
  }, [toast, fundForm, refetch]);

  // ── Auto-verify on redirect-back from Paystack hosted checkout ─────────────
  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const paystackVerify = params.get("paystack_verify");
    const reference = params.get("trxref") || params.get("reference");
    if (!paystackVerify || !reference) return;
    // Strip query params immediately to prevent re-trigger on refresh
    window.history.replaceState({}, "", window.location.pathname);
    verifyPaystack(reference);
  }, [verifyPaystack]);

  // ── Paystack: popup (v2/v1) with hosted-checkout fallback ─────────────────
  const onPayWithPaystack = async () => {
    const amount = Number(fundForm.getValues("amount"));
    if (!amount || amount < 100) {
      toast({ title: "Invalid amount", description: "Minimum deposit is ₦100", variant: "destructive" });
      return;
    }

    setPaystackLoading(true);
    try {
      const email = user?.email || `user${user?.id}@agsmartshares.ng`;
      // Provide a callback URL so Paystack can redirect back if the popup is used in hosted mode
      const callbackUrl = `${window.location.origin}${window.location.pathname}?paystack_verify=1`;

      const initRes = await fetch(`${API_BASE}/payments/paystack/initiate`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ amount, email, callbackUrl }),
      });
      const initData = await initRes.json();
      if (!initRes.ok) throw new Error(initData.error || "Could not initiate payment");

      const { reference, publicKey, authorizationUrl } = initData;
      const amountKobo = Math.round(amount * 100);

      // ── Try Paystack inline popup ──────────────────────────────────────────
      if (window.PaystackPop) {
        setPaystackLoading(false);
        let popupOpened = false;

        try {
          // v2: PaystackPop is a constructor
          if (typeof window.PaystackPop === "function") {
            const popup = new window.PaystackPop();
            popup.newTransaction({
              key: publicKey,
              email,
              amount: amountKobo,
              ref: reference,
              onSuccess: (txn) => verifyPaystack(txn.reference || reference, amount),
              onCancel: () =>
                toast({ title: "Payment cancelled", description: "No funds were deducted.", variant: "destructive" }),
            });
            popupOpened = true;
          }
        } catch {
          // v2 failed, try v1
        }

        if (!popupOpened && typeof window.PaystackPop.setup === "function") {
          // v1: PaystackPop.setup({...}).openIframe()
          try {
            const handler = window.PaystackPop.setup({
              key: publicKey,
              email,
              amount: amountKobo,
              ref: reference,
              callback: (response) => verifyPaystack(response.reference || reference, amount),
              onClose: () =>
                toast({ title: "Payment cancelled", description: "No funds were deducted.", variant: "destructive" }),
            });
            handler.openIframe();
            popupOpened = true;
          } catch {
            // v1 also failed
          }
        }

        if (popupOpened) return;
      }

      // ── Fallback: redirect to Paystack hosted checkout ─────────────────────
      // (also the path when PaystackPop is not available)
      toast({ title: "Redirecting to Paystack…", description: "You'll be brought back after payment." });
      setTimeout(() => {
        window.location.href = authorizationUrl;
      }, 800);
    } catch (e: any) {
      setPaystackLoading(false);
      toast({ title: "Payment failed", description: e.message, variant: "destructive" });
    }
  };

  // ── Ensure Flutterwave SDK is available (loads dynamically if CDN was slow) ─
  const ensureFlutterwaveLoaded = (): Promise<void> =>
    new Promise((resolve, reject) => {
      if (window.FlutterwaveCheckout) { resolve(); return; }
      // Script already in DOM (from index.html) but may still be loading
      const existing = document.querySelector('script[src*="flutterwave"]') as HTMLScriptElement | null;
      if (existing) {
        const onLoad = () => { resolve(); cleanup(); };
        const onError = () => { reject(new Error("Flutterwave SDK failed to load")); cleanup(); };
        const cleanup = () => { existing.removeEventListener("load", onLoad); existing.removeEventListener("error", onError); };
        existing.addEventListener("load", onLoad);
        existing.addEventListener("error", onError);
        // If it loaded between our check and the listener, resolve now
        setTimeout(() => { if (window.FlutterwaveCheckout) { resolve(); cleanup(); } }, 1000);
        return;
      }
      // Inject script as last resort
      const script = document.createElement("script");
      script.src = "https://checkout.flutterwave.com/v3.js";
      script.onload = () => resolve();
      script.onerror = () => reject(new Error("Could not load Flutterwave. Try Paystack instead."));
      document.head.appendChild(script);
    });

  // ── Flutterwave (inline popup v3 JS SDK) ──────────────────────────────────
  const onPayWithFlutterwave = async () => {
    const amount = Number(fundForm.getValues("amount"));
    if (!amount || amount < 100) {
      toast({ title: "Invalid amount", description: "Minimum deposit is ₦100", variant: "destructive" });
      return;
    }

    setFlutterwaveLoading(true);
    try {
      // Ensure SDK is loaded (handles slow CDN gracefully)
      await ensureFlutterwaveLoaded();

      const { flutterwavePublicKey } = await loadPaymentConfig(token);
      if (!flutterwavePublicKey) throw new Error("Flutterwave is not configured. Please try Paystack.");

      const txRef = `SSAG-${Date.now()}-${user?.id}`;
      const email = user?.email || `user${user?.id}@agsmartshares.ng`;
      const currentToken = localStorage.getItem("auth_token");

      setFlutterwaveLoading(false);

      // Track whether payment was completed inside the popup
      // (onclose fires for BOTH manual close AND after callback — we only want the toast on manual close)
      let paymentCompleted = false;

      window.FlutterwaveCheckout!({
        public_key: flutterwavePublicKey,
        tx_ref: txRef,
        amount,
        currency: "NGN",
        payment_options: "card, banktransfer, ussd",
        customer: { email, name: user?.name || "AG Smart Shares User" },
        customizations: {
          title: "AG Smart Shares",
          description: "Wallet Top-up",
        },
        callback: async (data) => {
          if (data.status === "successful" || data.status === "completed") {
            paymentCompleted = true;
            try {
              const verifyRes = await fetch(`${API_BASE}/payments/flutterwave/verify`, {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${currentToken}` },
                body: JSON.stringify({
                  transactionId: data.transaction_id,
                  txRef: data.tx_ref || txRef,
                  amount: data.amount || amount,
                }),
              });
              const verifyData = await verifyRes.json();
              if (verifyRes.ok && !verifyData.error) {
                toast({
                  title: "Wallet Funded!",
                  description: `₦${Number(verifyData.amount || amount).toLocaleString()} added to your wallet.`,
                });
              } else {
                toast({ title: "Payment received", description: "Your balance will update shortly." });
              }
            } catch {
              toast({ title: "Payment received", description: "Your balance will update shortly." });
            }
            setActiveModal(null);
            fundForm.reset();
            setTimeout(() => refetch(), 1500);
          }
        },
        onclose: () => {
          // Only show cancellation toast when user manually closes without paying
          if (!paymentCompleted) {
            toast({ title: "Payment cancelled", description: "No funds were deducted.", variant: "destructive" });
          }
        },
      });
    } catch (e: any) {
      setFlutterwaveLoading(false);
      toast({ title: "Flutterwave unavailable", description: e.message, variant: "destructive" });
    }
  };

  // ── Withdraw ──────────────────────────────────────────────────────────────
  const onWithdraw = async (data: WithdrawForm) => {
    if (data.amount > walletBalance) {
      withdrawForm.setError("amount", { message: `Exceeds your balance of ₦${walletBalance.toLocaleString()}` });
      return;
    }
    try {
      await withdraw.mutateAsync({
        data: { amount: data.amount, bankAccount: data.bankAccount, bankCode: data.bankCode },
      });
      toast({
        title: "Withdrawal Initiated",
        description: `₦${data.amount.toLocaleString()} is being processed to your account.`,
      });
      setActiveModal(null);
      withdrawForm.reset();
      refetch();
    } catch (e: any) {
      const msg = e?.data?.error || e?.message || "Withdrawal failed";
      toast({ title: "Withdrawal Failed", description: msg, variant: "destructive" });
    }
  };

  // ── Transfer ──────────────────────────────────────────────────────────────
  const onTransfer = async (data: TransferForm) => {
    if (data.amount > walletBalance) {
      transferForm.setError("amount", { message: `Exceeds your balance of ₦${walletBalance.toLocaleString()}` });
      return;
    }
    try {
      await transfer.mutateAsync({
        data: { amount: data.amount, recipientPhone: data.recipientPhone },
      });
      toast({
        title: "Transfer Successful",
        description: `₦${data.amount.toLocaleString()} sent to ${data.recipientPhone}.`,
      });
      setActiveModal(null);
      transferForm.reset();
      refetch();
    } catch (e: any) {
      const msg = e?.data?.error || e?.message || "Transfer failed";
      toast({ title: "Transfer Failed", description: msg, variant: "destructive" });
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
            ₦{walletBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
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
            <div>
              <label className="text-sm text-muted-foreground">Amount (₦)</label>
              <div className="relative mt-1">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-lg font-bold text-muted-foreground">₦</span>
                <Input
                  {...fundForm.register("amount")}
                  type="number"
                  min={100}
                  className="h-14 pl-8 text-lg bg-input border-border rounded-xl font-bold"
                />
              </div>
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
            <div className="flex items-center gap-3">
              <div className="flex-1 border-t border-border" />
              <span className="text-xs text-muted-foreground font-medium">or use</span>
              <div className="flex-1 border-t border-border" />
            </div>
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
      <Dialog
        open={activeModal === "withdraw"}
        onOpenChange={(open) => { if (!open) { setActiveModal(null); withdrawForm.reset(); } }}
      >
        <DialogContent className="bg-card border-border rounded-3xl max-w-md">
          <DialogHeader>
            <DialogTitle className="text-2xl font-display text-foreground">Withdraw Funds</DialogTitle>
          </DialogHeader>
          <form onSubmit={withdrawForm.handleSubmit(onWithdraw)} className="space-y-5 pt-4">
            {/* Amount */}
            <div>
              <label className="text-sm font-medium text-muted-foreground">Amount (₦)</label>
              <div className="relative mt-1">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 font-bold text-muted-foreground">₦</span>
                <Input
                  {...withdrawForm.register("amount")}
                  type="number"
                  min={100}
                  max={walletBalance}
                  className="h-14 pl-8 text-lg bg-input border-border rounded-xl font-bold"
                />
              </div>
              <FieldError message={withdrawForm.formState.errors.amount?.message} />
              {/* Quick amounts */}
              <div className="flex gap-2 mt-2">
                {[1000, 5000, 10000, 20000].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    disabled={amt > walletBalance}
                    onClick={() => withdrawForm.setValue("amount", amt, { shouldValidate: true })}
                    className="flex-1 text-xs py-1.5 rounded-lg bg-muted hover:bg-primary/10 hover:text-primary border border-border transition-colors font-medium disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    ₦{amt.toLocaleString()}
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Available: ₦{walletBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </p>
            </div>

            {/* Bank selector */}
            <div>
              <label className="text-sm font-medium text-muted-foreground">Bank</label>
              <select
                {...withdrawForm.register("bankCode")}
                className="w-full mt-1 h-14 px-4 text-sm bg-input border border-border rounded-xl text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="">Select your bank…</option>
                {NIGERIAN_BANKS.map((b) => (
                  <option key={b.code} value={b.code}>
                    {b.name}
                  </option>
                ))}
              </select>
              <FieldError message={withdrawForm.formState.errors.bankCode?.message} />
            </div>

            {/* Account number */}
            <div>
              <label className="text-sm font-medium text-muted-foreground">Account Number</label>
              <Input
                {...withdrawForm.register("bankAccount")}
                type="text"
                inputMode="numeric"
                maxLength={10}
                placeholder="10-digit account number"
                className="h-14 mt-1 text-lg bg-input border-border rounded-xl tracking-widest"
              />
              <FieldError message={withdrawForm.formState.errors.bankAccount?.message} />
            </div>

            <Button
              type="submit"
              disabled={withdraw.isPending}
              className="w-full h-14 bg-primary hover:bg-primary/90 text-white text-lg font-bold rounded-xl"
            >
              {withdraw.isPending ? <Loader2 className="animate-spin" /> : "Withdraw Funds"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* ── Transfer Modal ─────────────────────────────────────────────────── */}
      <Dialog
        open={activeModal === "transfer"}
        onOpenChange={(open) => { if (!open) { setActiveModal(null); transferForm.reset(); } }}
      >
        <DialogContent className="bg-card border-border rounded-3xl max-w-md">
          <DialogHeader>
            <DialogTitle className="text-2xl font-display text-foreground">Send to Another User</DialogTitle>
          </DialogHeader>
          <form onSubmit={transferForm.handleSubmit(onTransfer)} className="space-y-5 pt-4">
            {/* Amount */}
            <div>
              <label className="text-sm font-medium text-muted-foreground">Amount (₦)</label>
              <div className="relative mt-1">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 font-bold text-muted-foreground">₦</span>
                <Input
                  {...transferForm.register("amount")}
                  type="number"
                  min={100}
                  max={walletBalance}
                  className="h-14 pl-8 text-lg bg-input border-border rounded-xl font-bold"
                />
              </div>
              <FieldError message={transferForm.formState.errors.amount?.message} />
              <div className="flex gap-2 mt-2">
                {[200, 500, 1000, 2000].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    disabled={amt > walletBalance}
                    onClick={() => transferForm.setValue("amount", amt, { shouldValidate: true })}
                    className="flex-1 text-xs py-1.5 rounded-lg bg-muted hover:bg-primary/10 hover:text-primary border border-border transition-colors font-medium disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    ₦{amt.toLocaleString()}
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Available: ₦{walletBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </p>
            </div>

            {/* Recipient phone */}
            <div>
              <label className="text-sm font-medium text-muted-foreground">Recipient Phone Number</label>
              <Input
                {...transferForm.register("recipientPhone")}
                type="tel"
                inputMode="tel"
                placeholder="e.g. 08012345678"
                className="h-14 mt-1 text-lg bg-input border-border rounded-xl"
              />
              <FieldError message={transferForm.formState.errors.recipientPhone?.message} />
              <p className="text-xs text-muted-foreground mt-1">
                The recipient must have an AG Smart Shares account with this phone number.
              </p>
            </div>

            <Button
              type="submit"
              disabled={transfer.isPending}
              className="w-full h-14 bg-primary hover:bg-primary/90 text-white text-lg font-bold rounded-xl"
            >
              {transfer.isPending ? <Loader2 className="animate-spin" /> : "Send Funds"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
