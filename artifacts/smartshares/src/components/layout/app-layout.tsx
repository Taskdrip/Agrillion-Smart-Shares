import React, { useState } from "react";
import { Link, useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { useTheme } from "next-themes";
import { useAuth } from "@/lib/auth-provider";
import { 
  LayoutDashboard, 
  Wallet, 
  Smartphone, 
  Receipt, 
  TrendingUp, 
  Gift, 
  Sprout, 
  Settings,
  LogOut,
  Menu,
  X,
  Trophy,
  MessageCircle,
  Sun,
  Moon
} from "lucide-react";
import { Button } from "@/components/ui/button";

interface AppLayoutProps {
  children: React.ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
  const { user, logout } = useAuth();
  const [location] = useLocation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { theme, setTheme } = useTheme();
  const isDark = theme === "dark";

  const toggleTheme = () => setTheme(isDark ? "light" : "dark");

  const navItems = [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/shares", label: "AG Shares", icon: TrendingUp },
    { href: "/wallet", label: "Wallet", icon: Wallet },
    { href: "/telecom", label: "Airtime & Data", icon: Smartphone },
    { href: "/bills", label: "Pay Bills", icon: Receipt },
    { href: "/earn", label: "Earn Rewards", icon: Gift },
    { href: "/farms", label: "Agriculture", icon: Sprout },
    { href: "/leaderboard", label: "Leaderboard", icon: Trophy },
    { href: "/contact", label: "Contact Us", icon: MessageCircle },
    ...(user?.isAdmin ? [{ href: "/admin", label: "Admin Panel", icon: Settings }] : []),
  ];

  const toggleMenu = () => setIsMobileMenuOpen(!isMobileMenuOpen);
  const closeMenu = () => setIsMobileMenuOpen(false);

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex flex-col w-64 fixed inset-y-0 left-0 bg-card/50 backdrop-blur-xl border-r border-border z-40">
        <div className="p-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src="/logo.png" alt="AG Smart Shares" className="w-10 h-10 rounded-lg shadow-md" onError={(e) => (e.currentTarget.style.display = 'none')} />
            <div className="flex flex-col">
              <span className="font-display font-bold text-lg text-gold leading-tight">AG Smart Shares</span>
              <span className="text-[9px] text-muted-foreground uppercase tracking-widest font-semibold">Agrillion Global</span>
            </div>
          </div>
          <button
            onClick={toggleTheme}
            className="p-2 rounded-xl border border-border text-muted-foreground hover:text-foreground hover:bg-muted transition-all"
            title={isDark ? "Switch to light mode" : "Switch to dark mode"}
          >
            {isDark ? <Sun className="w-4 h-4 text-gold" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
        
        <nav className="flex-1 px-4 py-6 space-y-2 overflow-y-auto hide-scrollbar">
          {navItems.map((item) => {
            const isActive = location === item.href;
            return (
              <Link key={item.href} href={item.href} onClick={closeMenu}>
                <span className={`
                  flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 cursor-pointer
                  ${isActive 
                    ? "bg-accent/10 text-accent font-semibold shadow-inner border border-accent/20" 
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"}
                `}>
                  <item.icon className={`w-5 h-5 ${isActive ? "text-accent" : ""}`} />
                  {item.label}
                </span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-border bg-muted/30">
          <div className="flex items-center gap-3 px-4 py-3">
            <div className="w-10 h-10 rounded-full bg-accent/20 flex items-center justify-center font-bold text-accent border border-accent/30">
              {user?.name?.charAt(0) || "U"}
            </div>
            <div className="flex-1 overflow-hidden">
              <p className="text-sm font-semibold truncate">{user?.name}</p>
              <p className="text-xs text-muted-foreground truncate">{user?.email || user?.phone}</p>
              <p className="text-[10px] font-mono font-bold text-gold/80 tracking-widest mt-0.5">
                {user?.agId || (user?.id ? `AG-${String(user.id).padStart(6, '0')}` : "")}
              </p>
            </div>
          </div>
          <Button variant="ghost" className="w-full justify-start text-destructive hover:bg-destructive/10 hover:text-destructive mt-2 rounded-xl" onClick={logout}>
            <LogOut className="w-5 h-5 mr-3" />
            Sign Out
          </Button>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="md:hidden sticky top-0 z-50 bg-background/80 backdrop-blur-2xl border-b border-border px-4 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <img src="/logo.png" alt="AG Smart Shares" className="w-8 h-8 rounded-lg" onError={(e) => (e.currentTarget.style.display = 'none')} />
          <span className="font-display font-bold text-lg text-gold">AG Smart Shares</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={toggleTheme}
            className="p-2 rounded-xl border border-border text-muted-foreground hover:text-foreground transition-all"
          >
            {isDark ? <Sun className="w-4 h-4 text-gold" /> : <Moon className="w-4 h-4" />}
          </button>
          <button onClick={toggleMenu} className="p-2 text-foreground">
            {isMobileMenuOpen ? <X /> : <Menu />}
          </button>
        </div>
      </header>

      {/* Mobile Menu Overlay */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="md:hidden fixed inset-0 z-40 bg-background pt-20 px-4 pb-24 overflow-y-auto"
          >
            <nav className="space-y-2">
              {navItems.map((item) => {
                const isActive = location === item.href;
                return (
                  <Link key={item.href} href={item.href} onClick={closeMenu}>
                    <span className={`
                      flex items-center gap-4 px-4 py-4 rounded-xl text-lg transition-all
                      ${isActive ? "bg-accent/10 text-accent font-bold border border-accent/20" : "text-muted-foreground"}
                    `}>
                      <item.icon className={`w-6 h-6 ${isActive ? "text-accent" : ""}`} />
                      {item.label}
                    </span>
                  </Link>
                );
              })}
            </nav>
            <Button variant="outline" className="w-full mt-8 border-destructive text-destructive h-14 rounded-xl" onClick={() => { logout(); closeMenu(); }}>
              <LogOut className="w-5 h-5 mr-2" /> Sign Out
            </Button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <main className="flex-1 md:ml-64 p-4 md:p-8 pb-24 md:pb-8 min-h-screen relative">
        <div className="absolute top-0 left-0 w-full h-96 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-primary/10 via-transparent to-transparent opacity-30 pointer-events-none -z-10"></div>
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="max-w-6xl mx-auto z-10 relative"
        >
          {children}
        </motion.div>
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="md:hidden fixed bottom-0 left-0 w-full bg-background/90 backdrop-blur-2xl border-t border-border flex items-center justify-around py-3 px-2 pb-safe z-30">
        {[
          { href: "/dashboard", icon: LayoutDashboard, label: "Home" },
          { href: "/wallet", icon: Wallet, label: "Wallet" },
          { href: "/shares", icon: TrendingUp, label: "Exchange" },
          { href: "/earn", icon: Gift, label: "Earn" },
        ].map((item) => {
          const isActive = location === item.href;
          return (
            <Link key={item.href} href={item.href}>
              <span className={`flex flex-col items-center gap-1 cursor-pointer ${isActive ? "text-accent" : "text-muted-foreground"}`}>
                <div className={`p-2 rounded-xl transition-all ${isActive ? "bg-accent/20" : "hover:bg-muted"}`}>
                  <item.icon className="w-5 h-5" />
                </div>
                <span className="text-[10px] font-medium">{item.label}</span>
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
