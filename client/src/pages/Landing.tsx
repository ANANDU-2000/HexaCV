import { useEffect, useState } from "react";
import FAQSection from "@/components/landing/FAQSection";
import FeaturesBento from "@/components/landing/FeaturesBento";
import FinalCTA from "@/components/landing/FinalCTA";
import HeroSection from "@/components/landing/HeroSection";
import HowItWorks from "@/components/landing/HowItWorks";
import PricingSection from "@/components/landing/PricingSection";
import ProductShowcase from "@/components/landing/ProductShowcase";
import TrustSection from "@/components/landing/TrustSection";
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
      <SiteHeader variant="scroll-blur" theme={theme} />
      <main id="main">
        <HeroSection />
        <HowItWorks />
        <FeaturesBento />
        <TrustSection />
        <ProductShowcase />
        <PricingSection />
        <FAQSection />
        <FinalCTA />
      </main>
      <SiteFooter />
    </div>
  );
}
