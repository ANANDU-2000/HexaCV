import { useEffect, useState } from "react";
import CareerGrowthSection from "@/components/landing/CareerGrowthSection";
import FAQSection from "@/components/landing/FAQSection";
import FeatureSection from "@/components/landing/FeatureSection";
import FinalCTA from "@/components/landing/FinalCTA";
import HeroSection from "@/components/landing/HeroSection";
import HowItWorks from "@/components/landing/HowItWorks";
import PricingSection from "@/components/landing/PricingSection";
import ProductShowcase from "@/components/landing/ProductShowcase";
import ResumeStart from "@/components/landing/ResumeStart";
import TrustSection from "@/components/landing/TrustSection";
import { block, h2, lead } from "@/components/landing/styles";
import { HOME_META } from "@/lib/marketing";
import SiteFooter from "@/shared/layout/SiteFooter";
import SiteHeader from "@/shared/layout/SiteHeader";

const THEME_KEY = "hexacv-public-theme";

/** Light or dark for this page only; signed-in screens stay light. */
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
    // The page is drawn after load, so a link to a section has to scroll itself.
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, []);

  return (
    <div className={`${theme.dark ? "dark" : ""} bg-background font-sans text-foreground`}>
      <SiteHeader variant="scroll-blur" theme={theme} />
      <main id="main">
        <HeroSection />
        <TrustSection />
        <FeatureSection />
        <ProductShowcase />
        <HowItWorks />
        <CareerGrowthSection />
        <PricingSection />
        <section aria-labelledby="start-title" className={`${block} grid gap-8 border-t border-border md:grid-cols-2 md:gap-14`}>
          <div>
            <h2 id="start-title" className={h2}>Already have a CV?</h2>
            <p className={lead}>Start with it. HexaCV arranges it into sections you can edit, tailor and export.</p>
          </div>
          <ResumeStart />
        </section>
        <FAQSection />
        <FinalCTA />
      </main>
      <SiteFooter />
    </div>
  );
}
