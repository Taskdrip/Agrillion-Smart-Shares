import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { 
  useGetWallet, 
  useGetWalletTransactions,
  useFundWallet,
  useWithdrawWallet,
  useTransferWallet,
  useInitiateFlutterwavePayment
} from "@workspace/api-client-react";
import { AppLayout } from "@/components/layout/app-layout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { Loader2, ArrowDownToLine, ArrowUpFromLine, Send, CreditCard } from "lucide-react";

export default function WalletPage() {
  const { toast } = useToast();
  const { data: wallet, refetch } = useGetWallet();
  const { data: txData } = useGetWalletTransactions();
  
  const [activeModal, setActiveModal] = useState<"fund" | "withdraw" | "transfer" | null>(null);

  // Mutations
  const initPayment = useInitiateFlutterwavePayment();
  const fundDev = useFundWallet(); // For dev/mock if Flutterwave isn't ready
  const withdraw = useWithdrawWallet();
  const transfer = useTransferWallet();

  // Forms
  const fundForm = useForm({ defaultValues: { amount: 1000 } });
  const withdrawForm = useForm({ defaultValues: { amount: 1000, bankAccount: "", bankCode: "" } });
  const transferForm = useForm({ defaultValues: { amount: 100, recipientPhone: "" } });

  const onFund = async (data: any) => {
    try {
      // In a real app, we'd use initPayment and redirect to Flutterwave.
      // Here we simulate successful funding directly for MVP UX.
      await fundDev.mutateAsync({ data: { amount: Number(data.amount) } });
      toast({ title: "Wallet Funded", description: `Added ₦${data.amount} successfully.` });
      setActiveModal(null);
      refetch();
    } catch (e: any) {
      toast({ title: "Failed", description: e.message, variant: "destructive" });
    }
  };

  const onWithdraw = async (data: any) => {
    try {
      await withdraw.mutateAsync({ data: { amount: Number(data.amount), bankAccount: data.bankAccount, bankCode: data.bankCode } });
      toast({ title: "Withdrawal Initiated", description: "Funds are on the way to your bank." });
      setActiveModal(null);
      refetch();
    } catch (e: any) {
      toast({ title: "Failed", description: e.message, variant: "destructive" });
    }
  };

  const onTransfer = async (data: any) => {
    try {
      await transfer.mutateAsync({ data: { amount: Number(data.amount), recipientPhone: data.recipientPhone } });
      toast({ title: "Transfer Successful", description: "Funds sent to recipient." });
      setActiveModal(null);
      refetch();
    } catch (e: any) {
      toast({ title: "Failed", description: e.message, variant: "destructive" });
    }
  };

  return (
    <AppLayout>
      <div className="space-y-8">
        <header>
          <h1 className="text-3xl md:text-4xl font-display font-bold">Naira Wallet</h1>
          <p className="text-muted-foreground mt-1">Manage your funds, deposits, and withdrawals.</p>
        </header>

        <Card className="p-8 bg-gradient-to-br from-primary/20 to-black border-primary/20 relative overflow-hidden">
          <div className="absolute top-0 right-0 p-8 opacity-10">
            <CreditCard className="w-32 h-32 text-primary" />
          </div>
          <p className="text-primary/80 font-semibold mb-2">Available Balance</p>
          <h2 className="text-5xl font-display font-bold text-white mb-8">
            ₦{(wallet?.balance || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
          </h2>
          
          <div className="flex flex-wrap gap-4 relative z-10">
            <Button onClick={() => setActiveModal("fund")} className="bg-primary hover:bg-primary/90 text-white rounded-xl h-12 px-6">
              <ArrowDownToLine className="w-4 h-4 mr-2" /> Deposit
            </Button>
            <Button onClick={() => setActiveModal("withdraw")} variant="outline" className="border-white/20 hover:bg-white/10 rounded-xl h-12 px-6">
              <ArrowUpFromLine className="w-4 h-4 mr-2" /> Withdraw
            </Button>
            <Button onClick={() => setActiveModal("transfer")} variant="outline" className="border-white/20 hover:bg-white/10 rounded-xl h-12 px-6">
              <Send className="w-4 h-4 mr-2" /> Send
            </Button>
          </div>
        </Card>

        <Card className="p-6 bg-card border-white/5">
          <h3 className="font-semibold text-lg mb-6">Transaction History</h3>
          <div className="space-y-2">
            {txData?.transactions.map(tx => (
              <div key={tx.id} className="flex justify-between items-center p-4 bg-black/40 rounded-xl border border-white/5">
                <div>
                  <p className="font-medium text-white">{tx.description}</p>
                  <p className="text-xs text-muted-foreground">{format(new Date(tx.createdAt), 'MMM dd, yyyy h:mm a')}</p>
                </div>
                <div className="text-right">
                  <p className={`font-bold ${['fund', 'cashback', 'share_sell'].includes(tx.type) ? 'text-primary' : 'text-white'}`}>
                    {['fund', 'cashback', 'share_sell'].includes(tx.type) ? '+' : '-'}₦{tx.amount.toLocaleString()}
                  </p>
                  <p className="text-xs text-muted-foreground capitalize">{tx.status}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Modals */}
      <Dialog open={activeModal !== null} onOpenChange={(open) => !open && setActiveModal(null)}>
        <DialogContent className="bg-card border-white/10 rounded-3xl">
          <DialogHeader>
            <DialogTitle className="text-2xl font-display text-white">
              {activeModal === 'fund' && 'Fund Wallet'}
              {activeModal === 'withdraw' && 'Withdraw Funds'}
              {activeModal === 'transfer' && 'Send to Friend'}
            </DialogTitle>
          </DialogHeader>

          {activeModal === 'fund' && (
            <form onSubmit={fundForm.handleSubmit(onFund)} className="space-y-4 pt-4">
              <div>
                <label className="text-sm text-muted-foreground">Amount (₦)</label>
                <Input {...fundForm.register("amount")} type="number" className="h-14 mt-1 text-lg bg-black/50 border-white/10 rounded-xl" />
              </div>
              <Button type="submit" disabled={fundDev.isPending} className="w-full h-14 bg-primary text-lg font-bold rounded-xl mt-4">
                {fundDev.isPending ? <Loader2 className="animate-spin" /> : "Pay via Flutterwave"}
              </Button>
            </form>
          )}

          {activeModal === 'withdraw' && (
            <form onSubmit={withdrawForm.handleSubmit(onWithdraw)} className="space-y-4 pt-4">
              <div>
                <label className="text-sm text-muted-foreground">Amount (₦)</label>
                <Input {...withdrawForm.register("amount")} type="number" className="h-14 mt-1 text-lg bg-black/50 border-white/10 rounded-xl" />
              </div>
              <div>
                <label className="text-sm text-muted-foreground">Account Number</label>
                <Input {...withdrawForm.register("bankAccount")} className="h-14 mt-1 text-lg bg-black/50 border-white/10 rounded-xl" />
              </div>
              <div>
                <label className="text-sm text-muted-foreground">Bank Code</label>
                <Input {...withdrawForm.register("bankCode")} placeholder="e.g. 058 for GTB" className="h-14 mt-1 text-lg bg-black/50 border-white/10 rounded-xl" />
              </div>
              <Button type="submit" disabled={withdraw.isPending} className="w-full h-14 bg-white text-black hover:bg-gray-200 text-lg font-bold rounded-xl mt-4">
                {withdraw.isPending ? <Loader2 className="animate-spin" /> : "Withdraw"}
              </Button>
            </form>
          )}

          {activeModal === 'transfer' && (
            <form onSubmit={transferForm.handleSubmit(onTransfer)} className="space-y-4 pt-4">
              <div>
                <label className="text-sm text-muted-foreground">Amount (₦)</label>
                <Input {...transferForm.register("amount")} type="number" className="h-14 mt-1 text-lg bg-black/50 border-white/10 rounded-xl" />
              </div>
              <div>
                <label className="text-sm text-muted-foreground">Recipient Phone Number</label>
                <Input {...transferForm.register("recipientPhone")} className="h-14 mt-1 text-lg bg-black/50 border-white/10 rounded-xl" />
              </div>
              <Button type="submit" disabled={transfer.isPending} className="w-full h-14 bg-primary text-lg font-bold rounded-xl mt-4">
                {transfer.isPending ? <Loader2 className="animate-spin" /> : "Send Funds"}
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
