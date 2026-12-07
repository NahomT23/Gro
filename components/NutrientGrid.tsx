"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { useI18n } from "./I18nProvider";
import { 
  Zap, 
  Fish, 
  Activity, 
  Dna, 
  Flame, 
  Beef
} from "lucide-react";

// Icons and colours, in the same order as `nutrients.items` in lib/i18n/*.ts.
const nutrientStyles = [
  { icon: Activity, color: "bg-red-100 text-red-600" }, // Iron
  { icon: Fish, color: "bg-blue-100 text-blue-600" }, // Omega 3
  { icon: Flame, color: "bg-orange-100 text-orange-600" }, // Energy
  { icon: Beef, color: "bg-amber-100 text-amber-600" }, // Proteins
  { icon: Dna, color: "bg-yellow-100 text-yellow-600" }, // Growth
  { icon: Zap, color: "bg-green-100 text-green-600" }, // Stomach health
];

type Nutrient = { name: string; description: string; fact: string } & (typeof nutrientStyles)[number];

const container = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
    },
  },
};

const item = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0 },
};

function NutrientCard({ n, healthFact }: { n: Nutrient; healthFact: string }) {
  const [flipped, setFlipped] = useState(false);

  return (
    <motion.div
      className="group perspective-1000 h-[320px] cursor-pointer rounded-[2.5rem] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/50"
      role="button"
      tabIndex={0}
      aria-pressed={flipped}
      aria-label={`${n.name}: ${flipped ? n.fact : n.description}`}
      animate={flipped ? "flipped" : "initial"}
      initial="initial"
      onHoverStart={() => setFlipped(true)}
      onHoverEnd={() => setFlipped(false)}
      onPointerUp={(e) => {
        // Mouse users flip on hover; touch/pen users flip on tap.
        if (e.pointerType !== "mouse") setFlipped((f) => !f);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          setFlipped((f) => !f);
        }
      }}
      onBlur={() => setFlipped(false)}
    >
      <motion.div
        variants={{
          initial: { rotateY: 0 },
          flipped: { rotateY: 180 }
        }}
        transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
        className="relative w-full h-full preserve-3d"
      >
        {/* Front Side */}
        <div aria-hidden className="absolute inset-0 backface-hidden bg-white p-8 rounded-[2.5rem] border border-border shadow-sm flex flex-col items-center text-center justify-center transition-shadow group-hover:shadow-md">
          <div className={`w-14 h-14 rounded-2xl ${n.color} flex items-center justify-center mb-6 transition-transform group-hover:scale-110`}>
            <n.icon className="w-8 h-8" />
          </div>
          <h3 className="text-2xl font-bold mb-3">{n.name}</h3>
          <p className="text-foreground/70 leading-relaxed">
            {n.description}
          </p>
        </div>

        {/* Back Side */}
        <div
          aria-hidden
          className="absolute inset-0 backface-hidden bg-accent p-8 rounded-[2.5rem] flex flex-col items-center text-center justify-center text-white"
          style={{ transform: "rotateY(180deg)" }}
        >
          <div className="bg-white/20 p-4 rounded-2xl mb-4">
            <span className="text-xs font-bold uppercase tracking-widest">{healthFact}</span>
          </div>
          <p className="text-lg font-medium leading-relaxed">
            {n.fact}
          </p>
        </div>
      </motion.div>
    </motion.div>
  );
}

export default function NutrientGrid() {
  const { t } = useI18n();
  const nutrients: Nutrient[] = t.nutrients.items.map((item, i) => ({ ...item, ...nutrientStyles[i] }));
  return (
    <section id="nutrients" className="py-24 bg-background">
      <div className="container mx-auto px-6 text-center mb-16">
        <h2 className="text-4xl md:text-5xl font-bold mb-4">{t.nutrients.titleBefore}<span className="text-accent">{t.nutrients.titleHighlight}</span></h2>
        <p className="text-xl text-foreground/60 max-w-2xl mx-auto">
          {t.nutrients.subtitle}
        </p>
      </div>

      <motion.div
        variants={container}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true }}
        className="container mx-auto px-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8"
      >
        {nutrients.map((n) => (
          <motion.div key={n.name} variants={item}>
            <NutrientCard n={n} healthFact={t.nutrients.healthFact} />
          </motion.div>
        ))}
      </motion.div>
    </section>
  );
}
