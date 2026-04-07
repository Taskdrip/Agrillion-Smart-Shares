import React from "react";
import { useAdminGetStats, useAdminGetUsers } from "@workspace/api-client-react";
import { AppLayout } from "@/components/layout/app-layout";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Users, DollarSign, Activity, Settings2, Droplets } from "lucide-react";
import { format } from "date-fns";
import { useAuth } from "@/lib/auth-provider";
import { useLocation } from "wouter";

export default function Admin() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();

  // Protect route
  React.useEffect(() => {
    if (user && !user.isAdmin) {
      setLocation("/dashboard");
    }
  }, [user, setLocation]);

  const { data: stats } = useAdminGetStats();
  const { data: usersData } = useAdminGetUsers();

  if (!user?.isAdmin) return null;

  return (
    <AppLayout>
      <div className="space-y-8">
        <header className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-display font-bold text-foreground flex items-center gap-2">
              <Settings2 className="w-8 h-8 text-primary" /> Admin Command Center
            </h1>
            <p className="text-muted-foreground mt-1">Platform overview and management.</p>
          </div>
        </header>

        {stats && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard title="Total Users" value={stats.totalUsers} icon={Users} color="text-blue-500" />
            <StatCard title="Total Revenue (₦)" value={`₦${stats.totalRevenue.toLocaleString()}`} icon={DollarSign} color="text-primary" />
            <StatCard title="Shares Sold" value={`${(stats.totalSharesSold / 1000000).toFixed(2)}M`} icon={Activity} color="text-gold" />
            <StatCard title="Liquidity Pool" value={`₦${stats.liquidityPool.toLocaleString()}`} icon={Droplets} color="text-cyan-500" />
          </div>
        )}

        <Card className="p-0 border-border bg-card overflow-hidden">
          <div className="p-6 border-b border-border">
            <h2 className="text-xl font-bold">User Management</h2>
          </div>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow className="border-border hover:bg-transparent">
                  <TableHead>User</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead className="text-right">Wallet Bal (₦)</TableHead>
                  <TableHead className="text-right">Shares (AG)</TableHead>
                  <TableHead className="text-right">Joined</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {usersData?.users.map((u) => (
                  <TableRow key={u.id} className="border-border border-b hover:bg-secondary/30">
                    <TableCell className="font-medium text-foreground">
                      {u.name} {u.isAdmin && <span className="ml-2 text-[10px] bg-primary/20 text-primary px-2 py-0.5 rounded">ADMIN</span>}
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">{u.email || u.phone}</TableCell>
                    <TableCell className="text-right font-semibold">{u.walletBalance.toLocaleString()}</TableCell>
                    <TableCell className="text-right font-semibold text-gold">{u.shareBalance.toLocaleString()}</TableCell>
                    <TableCell className="text-right text-xs text-muted-foreground">{format(new Date(u.createdAt), 'MMM dd, yyyy')}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </Card>
      </div>
    </AppLayout>
  );
}

function StatCard({ title, value, icon: Icon, color }: { title: string, value: string | number, icon: any, color: string }) {
  return (
    <Card className="p-6 bg-card border-border relative overflow-hidden group">
      <div className={`absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity ${color}`}>
        <Icon className="w-16 h-16" />
      </div>
      <p className="text-sm font-medium text-muted-foreground mb-1">{title}</p>
      <h3 className="text-3xl font-display font-bold text-foreground">{value}</h3>
    </Card>
  );
}
