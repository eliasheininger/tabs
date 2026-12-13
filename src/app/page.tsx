import CTA from "@/components/landing/CTA";
import Demo from "@/components/landing/Demo";
import Features from "@/components/landing/Features";
import Footer from "@/components/landing/Footer";
import Hero, { Header } from "@/components/landing/Hero";
import Intro from "@/components/landing/Intro";
import Problem from "@/components/landing/Problem";

export default function Home() {
  return (
    <Intro>
      <Header />
      <Hero />
      <Demo />
      <Problem />
      <Features />
      <CTA />
      <Footer />
    </Intro>
  );
}
