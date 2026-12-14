import { motion, useScroll, useSpring } from "framer-motion";
import Nav from "../components/Nav.jsx";
import Hero from "../components/Hero.jsx";
import Layers from "../components/Layers.jsx";
import Agents from "../components/Agents.jsx";
import Workflow from "../components/Workflow.jsx";
import Guardrails from "../components/Guardrails.jsx";
import Roles from "../components/Roles.jsx";
import Integrations from "../components/Integrations.jsx";
import Roadmap from "../components/Roadmap.jsx";
import { CTA, Footer } from "../components/CTA.jsx";

export default function Landing() {
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 140, damping: 28, restDelta: 0.001 });

  return (
    <div className="relative min-h-screen">
      <motion.div
        className="fixed inset-x-0 top-0 z-[70] h-[2px] origin-left bg-gradient-to-r from-mint-dim via-mint to-azure"
        style={{ scaleX: progress }}
      />
      <Nav />
      <main>
        <Hero />
        <div className="hairline mx-auto max-w-[1200px]" />
        <Layers />
        <Agents />
        <Workflow />
        <Guardrails />
        <Roles />
        <Integrations />
        <Roadmap />
        <CTA />
      </main>
      <Footer />
    </div>
  );
}
