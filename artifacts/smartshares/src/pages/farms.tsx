import React from "react";
import { useGetFarms } from "@workspace/api-client-react";
import { AppLayout } from "@/components/layout/app-layout";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Sprout, MapPin, TrendingUp, Calendar } from "lucide-react";
import { format } from "date-fns";

export default function Farms() {
  const { data: farmData, isLoading } = useGetFarms();

  return (
    <AppLayout>
      <div className="space-y-8">
        <header>
          <div className="flex items-center gap-3 mb-2">
            <Sprout className="w-8 h-8 text-primary" />
            <h1 className="text-3xl md:text-4xl font-display font-bold">Agricshare Ventures</h1>
          </div>
          <p className="text-muted-foreground max-w-2xl">
            See the real-world agricultural projects backing the SmartShares AG economy. 
            These active farms generate the revenue that stabilizes the token price.
          </p>
        </header>

        {farmData && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
            <Card className="p-6 bg-gradient-to-r from-primary/20 to-card border-primary/20">
              <p className="text-sm text-primary font-semibold">Total Capital Deployed</p>
              <h2 className="text-3xl font-display font-bold mt-1 text-white">₦{farmData.totalInvestment.toLocaleString()}</h2>
            </Card>
            <Card className="p-6 bg-gradient-to-r from-accent/20 to-card border-accent/20">
              <p className="text-sm text-accent font-semibold">Projected Revenue</p>
              <h2 className="text-3xl font-display font-bold mt-1 text-white">₦{farmData.totalProjectedRevenue.toLocaleString()}</h2>
            </Card>
          </div>
        )}

        <h2 className="text-xl font-bold mb-4">Active Farms Portfolio</h2>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1,2,3].map(i => <div key={i} className="h-64 bg-card animate-pulse rounded-2xl" />)}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {farmData?.farms.map((farm) => (
              <Card key={farm.id} className="overflow-hidden border-white/5 bg-card hover:border-primary/50 transition-colors group">
                <div className="h-32 bg-black/50 relative">
                  <img 
                    src={`https://source.unsplash.com/800x600/?farm,${farm.crop}`} 
                    alt={farm.crop}
                    className="w-full h-full object-cover opacity-60 group-hover:opacity-80 transition-opacity"
                    onError={(e) => (e.currentTarget.style.display = 'none')}
                  />
                  <div className="absolute top-4 right-4">
                    <Badge className={
                      farm.status === 'active' ? 'bg-primary/20 text-primary' : 
                      farm.status === 'harvesting' ? 'bg-accent/20 text-accent' : 
                      'bg-secondary text-foreground'
                    }>
                      {farm.status.toUpperCase()}
                    </Badge>
                  </div>
                </div>
                <div className="p-5">
                  <h3 className="text-lg font-bold mb-1 text-white">{farm.name}</h3>
                  <p className="text-xs text-muted-foreground flex items-center gap-1 mb-4">
                    <MapPin className="w-3 h-3" /> {farm.location}
                  </p>
                  
                  <div className="space-y-3">
                    <div className="flex justify-between text-sm border-b border-white/5 pb-2">
                      <span className="text-muted-foreground">Crop</span>
                      <span className="font-semibold capitalize">{farm.crop}</span>
                    </div>
                    <div className="flex justify-between text-sm border-b border-white/5 pb-2">
                      <span className="text-muted-foreground flex items-center gap-1"><TrendingUp className="w-3 h-3"/> Projected</span>
                      <span className="font-bold text-gold">₦{farm.projectedRevenue.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between text-xs pt-1">
                      <span className="text-muted-foreground flex items-center gap-1"><Calendar className="w-3 h-3"/> Harvest Est.</span>
                      <span>{format(new Date(farm.endDate), 'MMMM yyyy')}</span>
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
