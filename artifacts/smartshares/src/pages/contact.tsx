import React from "react";
import { AppLayout } from "@/components/layout/app-layout";
import { Card } from "@/components/ui/card";
import { Mail, Phone, MessageCircle, Building2, HeadphonesIcon, Clock } from "lucide-react";

export default function Contact() {
  return (
    <AppLayout>
      <div className="space-y-8 pb-24 md:pb-0 max-w-4xl">
        <header>
          <div className="flex items-center gap-3 mb-2">
            <MessageCircle className="w-8 h-8 text-gold" />
            <h1 className="text-3xl md:text-4xl font-display font-bold text-foreground">Contact Us</h1>
          </div>
          <p className="text-muted-foreground">
            We're here to help. Reach out to us via any of the channels below.
          </p>
        </header>

        {/* Brand hero card */}
        <Card className="p-8 bg-gradient-to-br from-primary/20 via-card to-muted/40 border-primary/20 rounded-3xl relative overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,_var(--tw-gradient-stops))] from-primary/10 via-transparent to-transparent" />
          <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center gap-6">
            <img
              src="/logo.png"
              alt="AG Smart Shares"
              className="w-20 h-20 rounded-2xl shadow-lg border border-border"
              onError={(e) => (e.currentTarget.style.display = "none")}
            />
            <div>
              <h2 className="text-2xl font-display font-bold text-gold">Agrillion Smart Shares</h2>
              <p className="text-muted-foreground text-sm mt-1">A product of <span className="text-foreground font-semibold">Agrillion Global LLC</span></p>
              <p className="text-muted-foreground text-xs mt-2">
                1501 South Greeley Hwy, Suite C #1234, Cheyenne, WY 82007, USA
              </p>
            </div>
          </div>
        </Card>

        {/* Contact cards grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">

          {/* General Enquiries */}
          <Card className="p-6 bg-card border-border rounded-3xl hover:border-gold/30 transition-colors group">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 bg-gold/10 rounded-2xl flex items-center justify-center border border-gold/20 group-hover:border-gold/40 transition-colors">
                <Mail className="w-6 h-6 text-gold" />
              </div>
              <h3 className="font-display font-bold text-lg text-foreground">General Enquiries</h3>
            </div>
            <p className="text-sm text-muted-foreground mb-4">For business partnerships, investment information, and general questions:</p>
            <a
              href="mailto:agrillionsmartshares@agrillionglobal.com"
              className="text-gold font-semibold hover:text-gold/80 transition-colors text-sm break-all"
            >
              agrillionsmartshares@agrillionglobal.com
            </a>
          </Card>

          {/* Customer Support */}
          <Card className="p-6 bg-card border-border rounded-3xl hover:border-primary/30 transition-colors group">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 bg-primary/10 rounded-2xl flex items-center justify-center border border-primary/20 group-hover:border-primary/40 transition-colors">
                <HeadphonesIcon className="w-6 h-6 text-primary" />
              </div>
              <h3 className="font-display font-bold text-lg text-foreground">Customer Support</h3>
            </div>
            <p className="text-sm text-muted-foreground mb-4">Having trouble with your account, transactions, or shares? Our team is ready to help:</p>
            <a
              href="mailto:Support@agrillionglobal.com"
              className="text-primary font-semibold hover:text-primary/80 transition-colors text-sm"
            >
              Support@agrillionglobal.com
            </a>
          </Card>

          {/* Nigeria Phone */}
          <Card className="p-6 bg-card border-border rounded-3xl hover:border-primary/20 transition-colors group">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 bg-muted rounded-2xl flex items-center justify-center border border-border group-hover:border-primary/30 transition-colors">
                <Phone className="w-6 h-6 text-foreground" />
              </div>
              <h3 className="font-display font-bold text-lg text-foreground">Nigeria Office</h3>
            </div>
            <p className="text-sm text-muted-foreground mb-4">Call or WhatsApp us during business hours (WAT):</p>
            <a
              href="tel:+2347056445844"
              className="text-foreground font-bold hover:text-gold transition-colors text-xl font-display"
            >
              +234 705 644 5844
            </a>
          </Card>

          {/* US Phone */}
          <Card className="p-6 bg-card border-border rounded-3xl hover:border-primary/20 transition-colors group">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 bg-muted rounded-2xl flex items-center justify-center border border-border group-hover:border-primary/30 transition-colors">
                <Building2 className="w-6 h-6 text-foreground" />
              </div>
              <h3 className="font-display font-bold text-lg text-foreground">US Headquarters</h3>
            </div>
            <p className="text-sm text-muted-foreground mb-3">
              1501 South Greeley Hwy, Suite C #1234<br />
              Cheyenne, WY 82007, USA
            </p>
            <a
              href="tel:+13072434047"
              className="text-foreground font-bold hover:text-gold transition-colors text-lg font-display"
            >
              +1 307 243 4047
            </a>
          </Card>
        </div>

        {/* Office Hours */}
        <Card className="p-6 bg-card border-border rounded-3xl">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 bg-accent/10 rounded-2xl flex items-center justify-center border border-accent/20">
              <Clock className="w-6 h-6 text-gold" />
            </div>
            <div>
              <h3 className="font-display font-bold text-lg text-foreground">Office Hours</h3>
              <p className="text-xs text-muted-foreground mt-0.5">All times are local to each office</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Nigeria */}
            <div className="bg-muted/40 rounded-2xl p-5 border border-border">
              <div className="flex items-center gap-2 mb-4">
                <span className="text-lg">🇳🇬</span>
                <h4 className="font-bold text-foreground">Nigeria Office (WAT — UTC+1)</h4>
              </div>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between items-center py-2 border-b border-border">
                  <span className="text-muted-foreground">Monday – Friday</span>
                  <span className="font-semibold text-foreground">8:00 AM – 6:00 PM</span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-border">
                  <span className="text-muted-foreground">Saturday</span>
                  <span className="font-semibold text-foreground">9:00 AM – 2:00 PM</span>
                </div>
                <div className="flex justify-between items-center py-2">
                  <span className="text-muted-foreground">Sunday</span>
                  <span className="font-semibold text-destructive">Closed</span>
                </div>
              </div>
            </div>

            {/* US */}
            <div className="bg-muted/40 rounded-2xl p-5 border border-border">
              <div className="flex items-center gap-2 mb-4">
                <span className="text-lg">🇺🇸</span>
                <h4 className="font-bold text-foreground">US Headquarters (MST — UTC−7)</h4>
              </div>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between items-center py-2 border-b border-border">
                  <span className="text-muted-foreground">Monday – Friday</span>
                  <span className="font-semibold text-foreground">9:00 AM – 5:00 PM</span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-border">
                  <span className="text-muted-foreground">Saturday</span>
                  <span className="font-semibold text-destructive">Closed</span>
                </div>
                <div className="flex justify-between items-center py-2">
                  <span className="text-muted-foreground">Sunday</span>
                  <span className="font-semibold text-destructive">Closed</span>
                </div>
              </div>
            </div>
          </div>

          <p className="text-xs text-muted-foreground mt-4 text-center">
            Outside office hours? Email us anytime — we respond within 24 hours on business days.
          </p>
        </Card>

        {/* Footer brand note */}
        <div className="text-center py-8 border-t border-border">
          <div className="flex items-center justify-center gap-3 mb-3">
            <img
              src="/logo.png"
              alt="AG Smart Shares"
              className="w-10 h-10 rounded-xl"
              onError={(e) => (e.currentTarget.style.display = "none")}
            />
            <span className="font-display font-bold text-gold text-lg">AG Smart Shares</span>
          </div>
          <p className="text-xs text-muted-foreground">
            A product of <span className="text-foreground">Agrillion Global LLC</span>
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mt-4 text-xs text-muted-foreground">
            <a href="mailto:agrillionsmartshares@agrillionglobal.com" className="hover:text-gold transition-colors">
              agrillionsmartshares@agrillionglobal.com
            </a>
            <span className="hidden sm:block text-border">·</span>
            <a href="mailto:Support@agrillionglobal.com" className="hover:text-primary transition-colors">
              Support@agrillionglobal.com
            </a>
            <span className="hidden sm:block text-border">·</span>
            <a href="tel:+2347056445844" className="hover:text-foreground transition-colors">+234 705 644 5844</a>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
