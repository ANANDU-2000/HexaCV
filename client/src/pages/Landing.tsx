import { useEffect, useState } from "react";
import Compare from "@/components/landing/Compare";
import FAQSection from "@/components/landing/FAQSection";
import FinalCTA from "@/components/landing/FinalCTA";
import HeroSection from "@/components/landing/HeroSection";
import LiveJobs from "@/components/landing/LiveJobs";
import PricingSection from "@/components/landing/PricingSection";
import Reviews from "@/components/landing/Reviews";
import TwoWays from "@/components/landing/TwoWays";
import { HOME_META } from "@/lib/marketing";
import SiteFooter from "@/shared/layout/SiteFooter";
import SiteHeader from "@/shared/layout/SiteHeader";

const THEME_KEY = "hexacv-public-theme";

/** Light by default; toggleable on the public landing page only. */
function useLandingTheme() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    setDark(localStorage.getItem(THEME_KEY) === "dark");
  }, []);
  const toggle = () => {
    localStorage.setItem(THEME_KEY, dark ? "light" : "dark");
    setDark(!dark);
  };
  return { dark, toggle };
}

export default function Landing() {
  const theme = useLandingTheme();
  useEffect(() => {
    document.title = HOME_META.title;
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, []);

  return (
    <div className={`${theme.dark ? "dark" : ""} min-h-screen bg-background font-sans text-foreground`}>
      <SiteHeader theme={theme} loud />
      <main id="main">
        <HeroSection />
        <Compare />
        <TwoWays />
        <LiveJobs />
        <Reviews />
        <PricingSection />
        <FAQSection />
        <FinalCTA />
      </main>
      <SiteFooter />
    </div>
  );
}
