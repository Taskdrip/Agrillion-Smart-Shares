import React from "react";
import { useGetLeaderboard } from "@workspace/api-client-react";
import { AppLayout } from "@/components/layout/app-layout";
import { Card } from "@/components/ui/card";
import { Trophy, Medal, Star } from "lucide-react";

export default function Leaderboard() {
  const { data: boardData, isLoading } = useGetLeaderboard();

  return (
    <AppLayout>
      <div className="max-w-3xl mx-auto space-y-8">
        <header className="text-center py-8">
          <div className="w-20 h-20 bg-accent/20 rounded-full flex items-center justify-center mx-auto mb-4 border border-accent/30 shadow-[0_0_30px_rgba(212,175,55,0.2)]">
            <Trophy className="w-10 h-10 text-accent" />
          </div>
          <h1 className="text-4xl font-display font-bold text-foreground">Top Shareholders</h1>
          <p className="text-muted-foreground mt-2">The most successful investors in the SmartShares ecosystem.</p>
        </header>

        <Card className="overflow-hidden bg-card border-border">
          {isLoading ? (
            <div className="p-8 text-center text-muted-foreground animate-pulse">Loading rankings...</div>
          ) : (
            <div className="divide-y divide-border">
              {boardData?.leaderboard.map((user, idx) => (
                <div key={idx} className={`flex items-center p-4 transition-colors hover:bg-secondary/30 ${idx < 3 ? 'bg-accent/5' : ''}`}>
                  <div className="w-12 text-center font-display font-bold text-2xl">
                    {user.rank === 1 ? <Trophy className="w-6 h-6 text-yellow-400 mx-auto" /> : 
                     user.rank === 2 ? <Medal className="w-6 h-6 text-gray-300 mx-auto" /> : 
                     user.rank === 3 ? <Medal className="w-6 h-6 text-amber-700 mx-auto" /> : 
                     <span className="text-muted-foreground">#{user.rank}</span>}
                  </div>
                  
                  <div className="w-12 h-12 rounded-full bg-secondary ml-2 flex items-center justify-center font-bold text-lg border border-border">
                    {user.name.charAt(0)}
                  </div>
                  
                  <div className="ml-4 flex-1">
                    <p className="font-bold text-foreground flex items-center gap-2">
                      {user.name}
                      {user.badge && <span className="text-[10px] bg-primary/20 text-primary px-2 py-0.5 rounded-full">{user.badge}</span>}
                    </p>
                    <p className="text-xs text-muted-foreground">{user.totalTransactions} transactions</p>
                  </div>
                  
                  <div className="text-right">
                    <p className="font-display font-bold text-gold text-lg">{user.shares.toLocaleString()} AG</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </AppLayout>
  );
}
