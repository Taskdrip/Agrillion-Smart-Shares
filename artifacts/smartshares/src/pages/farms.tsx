import React, { useState } from "react";
import { useGetFarms } from "@workspace/api-client-react";
import { AppLayout } from "@/components/layout/app-layout";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sprout, MapPin, TrendingUp, Calendar, Beef, Fish, Wheat, Filter } from "lucide-react";
import { format } from "date-fns";

const LIVESTOCK_TYPES = ["Poultry Farming", "Catfish Aquaculture", "Cattle Ranching", "Goat Farming", "Pig Farming"];
const CROP_TYPES = ["Cassava", "Maize", "Rice", "Yam", "Soybeans", "Tomato", "Groundnut", "Sorghum", "Millet", "Okra"];

function isLivestock(crop: string) {
  return LIVESTOCK_TYPES.some(l => crop.toLowerCase().includes(l.toLowerCase().split(" ")[0]));
}

function getCropEmoji(crop: string): string {
  const map: Record<string, string> = {
    "Poultry": "🐔", "Catfish": "🐟", "Cattle": "🐄", "Goat": "🐐", "Pig": "🐷",
    "Cassava": "🌿", "Maize": "🌽", "Rice": "🌾", "Yam": "🥔", "Soybeans": "🫘",
    "Tomato": "🍅", "Groundnut": "🥜", "Sorghum": "🌾", "Millet": "🌾", "Okra": "🌱",
  };
  for (const [key, emoji] of Object.entries(map)) {
    if (crop.includes(key)) return emoji;
  }
  return "🌱";
}

type FilterType = "all" | "crops" | "livestock";

export default function Farms() {
  const { data: farmData, isLoading } = useGetFarms();
  const [filter, setFilter] = useState<FilterType>("all");

  const farms = farmData?.farms ?? [];
  const filtered = farms.filter(f => {
    if (filter === "crops") return !isLivestock(f.crop);
    if (filter === "livestock") return isLivestock(f.crop);
    return true;
  });

  const totalStates = new Set(farms.map(f => {
    const parts = f.location.split(",");
    return parts[parts.length - 1].trim();
  })).size;

  return (
    <AppLayout>
      <div className="space-y-8 pb-24 md:pb-0">
        {/* Header */}
        <header>
          <div className="flex items-center gap-3 mb-2">
            <Sprout className="w-8 h-8 text-primary" />
            <h1 className="text-3xl md:text-4xl font-display font-bold text-foreground">Agricshare Ventures</h1>
          </div>
          <p className="text-muted-foreground max-w-2xl">
            Real-world agricultural projects backing the AG Smart Shares economy. 
            Active farms spanning {totalStates}+ Nigerian states, generating the revenue that stabilizes share value.
          </p>
        </header>

        {/* Stats Row */}
        {farmData && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card className="p-5 bg-gradient-to-br from-primary/20 to-card border-primary/20 rounded-2xl">
              <p className="text-xs text-primary font-semibold uppercase tracking-wider mb-1">Total Capital</p>
              <p className="text-2xl font-display font-bold text-foreground">
                ₦{(farmData.totalInvestment / 1_000_000_000).toFixed(1)}B
              </p>
              <p className="text-xs text-muted-foreground mt-1">₦{Number(farmData.totalInvestment).toLocaleString()}</p>
            </Card>
            <Card className="p-5 bg-gradient-to-br from-accent/20 to-card border-accent/20 rounded-2xl">
              <p className="text-xs text-accent font-semibold uppercase tracking-wider mb-1">Projected Revenue</p>
              <p className="text-2xl font-display font-bold text-gold">
                ₦{(farmData.totalProjectedRevenue / 1_000_000_000).toFixed(2)}B
              </p>
              <p className="text-xs text-muted-foreground mt-1">Est. 25–30% ROI</p>
            </Card>
            <Card className="p-5 bg-card border-border rounded-2xl">
              <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wider mb-1">Active Projects</p>
              <p className="text-2xl font-display font-bold text-foreground">{farms.length}</p>
              <p className="text-xs text-muted-foreground mt-1">Farms nationwide</p>
            </Card>
            <Card className="p-5 bg-card border-border rounded-2xl">
              <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wider mb-1">States Covered</p>
              <p className="text-2xl font-display font-bold text-foreground">{totalStates}+</p>
              <p className="text-xs text-muted-foreground mt-1">Nigerian states</p>
            </Card>
          </div>
        )}

        {/* Category Breakdown */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card className="p-5 bg-card border-border rounded-2xl">
            <div className="flex items-center gap-2 mb-3">
              <Wheat className="w-5 h-5 text-primary" />
              <h3 className="font-bold text-foreground">10 Crops</h3>
            </div>
            <div className="flex flex-wrap gap-2">
              {CROP_TYPES.map(c => (
                <Badge key={c} className="bg-primary/10 text-primary border-primary/20 text-xs">
                  {getCropEmoji(c)} {c}
                </Badge>
              ))}
            </div>
          </Card>
          <Card className="p-5 bg-card border-border rounded-2xl">
            <div className="flex items-center gap-2 mb-3">
              <Beef className="w-5 h-5 text-gold" />
              <h3 className="font-bold text-foreground">5 Livestock</h3>
            </div>
            <div className="flex flex-wrap gap-2">
              {LIVESTOCK_TYPES.map(l => (
                <Badge key={l} className="bg-accent/10 text-accent border-accent/20 text-xs">
                  {getCropEmoji(l)} {l}
                </Badge>
              ))}
            </div>
          </Card>
        </div>

        {/* Filter Row */}
        <div className="flex items-center gap-3">
          <Filter className="w-4 h-4 text-muted-foreground" />
          <div className="flex gap-2">
            {(["all", "crops", "livestock"] as FilterType[]).map(f => (
              <Button
                key={f}
                variant={filter === f ? "default" : "outline"}
                size="sm"
                onClick={() => setFilter(f)}
                className={filter === f 
                  ? "bg-primary text-white border-none" 
                  : "border-border text-muted-foreground hover:text-foreground hover:border-primary/30"}
              >
                {f === "all" ? "All Farms" : f === "crops" ? "🌾 Crops" : "🐄 Livestock"}
              </Button>
            ))}
          </div>
          <span className="text-xs text-muted-foreground ml-2">{filtered.length} shown</span>
        </div>

        {/* Farms Grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1,2,3,4,5,6].map(i => <div key={i} className="h-64 bg-card animate-pulse rounded-2xl" />)}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((farm) => {
              const livestock = isLivestock(farm.crop);
              const roi = farm.projectedRevenue > 0 
                ? (((farm.projectedRevenue - farm.investmentAmount) / farm.investmentAmount) * 100).toFixed(0) 
                : "0";
              return (
                <Card
                  key={farm.id}
                  className={`overflow-hidden border-border bg-card hover:border-primary/40 transition-all group rounded-2xl ${livestock ? "hover:border-accent/40" : ""}`}
                >
                  {/* Top color strip */}
                  <div className={`h-2 w-full ${livestock ? "bg-gradient-to-r from-accent/60 to-accent/20" : "bg-gradient-to-r from-primary/60 to-primary/20"}`} />
                  
                  <div className="p-5">
                    {/* Header */}
                    <div className="flex items-start justify-between mb-3">
                      <div className="text-3xl">{getCropEmoji(farm.crop)}</div>
                      <Badge className={livestock 
                        ? "bg-accent/10 text-accent border-accent/20 text-xs" 
                        : "bg-primary/10 text-primary border-primary/20 text-xs"
                      }>
                        {livestock ? "Livestock" : "Crop"}
                      </Badge>
                    </div>

                    <h3 className="text-base font-bold mb-1 text-foreground leading-tight">{farm.name}</h3>
                    <p className="text-xs text-muted-foreground flex items-center gap-1 mb-4">
                      <MapPin className="w-3 h-3 shrink-0" /> {farm.location}
                    </p>
                    
                    <div className="space-y-2.5">
                      <div className="flex justify-between text-sm border-b border-border pb-2">
                        <span className="text-muted-foreground">{livestock ? "Livestock Type" : "Crop Type"}</span>
                        <span className="font-semibold text-foreground text-xs">{farm.crop}</span>
                      </div>
                      <div className="flex justify-between text-sm border-b border-border pb-2">
                        <span className="text-muted-foreground">Invested</span>
                        <span className="font-bold text-foreground text-xs">₦{Number(farm.investmentAmount).toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between text-sm border-b border-border pb-2">
                        <span className="text-muted-foreground flex items-center gap-1"><TrendingUp className="w-3 h-3"/> Projected</span>
                        <span className="font-bold text-gold text-xs">₦{Number(farm.projectedRevenue).toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between text-xs pt-1">
                        <span className="text-muted-foreground flex items-center gap-1">
                          <Calendar className="w-3 h-3"/> Harvest Est.
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="text-green-400 font-bold text-xs">+{roi}% ROI</span>
                          <span className="text-muted-foreground">{format(new Date(farm.endDate), 'MMM yyyy')}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
