"use client";

import { Suspense, useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Menu, X, Leaf } from "lucide-react";
import Link from "next/link";
import { useI18n } from "./I18nProvider";
import LanguageSwitcher from "./LanguageSwitcher";

export default function Navbar() {
  const { t, href } = useI18n();
  const navLinks = [
    { name: t.nav.ourStory, href: href("/#story") },
    { name: t.nav.nutrients, href: href("/#nutrients") },
    { name: t.nav.contact, href: href("/#contact") },
  ];
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 50);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <nav
      className={`fixed top-0 w-full z-50 transition-all duration-300 ${
        scrolled
          ? "bg-background/80 backdrop-blur-md py-4 shadow-sm"
          : "bg-transparent py-6"
      }`}
    >
      <div className="container mx-auto px-6 flex justify-between items-center">
        <Link href={href("/")} className="flex items-center gap-2 group">
          <div className={`bg-accent p-1.5 rounded-lg group-hover:rotate-12 transition-all duration-300 `}>
            <Leaf className="w-6 h-6 text-white" />
          </div>
          <span className={`text-2xl font-bold text-foreground transition-all duration-300 `}>
            Gro <span className="text-accent">Bulla</span>
          </span>
        </Link>

        {/* Desktop Nav */}
        <div className="hidden md:flex items-center gap-8">
          {navLinks.map((link) => (
            <Link
              key={link.name}
              href={link.href}
              className="text-foreground/80 hover:text-accent font-medium transition-colors"
            >
              {link.name}
            </Link>
          ))}
          <Suspense fallback={null}>
            <LanguageSwitcher />
          </Suspense>
          <Link href={href("/order")} className="bg-primary hover:bg-primary/90 text-primary-foreground px-6 py-2.5 rounded-full font-semibold transition-all shadow-md hover:shadow-lg active:scale-95">
            {t.nav.orderNow}
          </Link>
        </div>

        {/* Mobile Menu Toggle */}
        <button
          className="md:hidden text-foreground p-2 blur-none"
          onClick={() => setIsOpen(!isOpen)}
          aria-label={t.nav.toggleMenu}
        >
          {isOpen ? <X className="w-8 h-8" /> : <Menu className="w-8 h-8" />}
        </button>
      </div>

      {/* Mobile Nav Overlay */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="absolute top-full left-0 w-full bg-background border-t border-border shadow-xl md:hidden overflow-hidden"
          >
            <div className="flex flex-col p-6 gap-6">
              {navLinks.map((link) => (
                <Link
                  key={link.name}
                  href={link.href}
                  className="text-xl font-medium text-foreground/80 hover:text-accent"
                  onClick={() => setIsOpen(false)}
                >
                  {link.name}
                </Link>
              ))}
              <Suspense fallback={null}>
                <LanguageSwitcher className="self-start" onSwitch={() => setIsOpen(false)} />
              </Suspense>
              <Link
                href={href("/order")}
                onClick={() => setIsOpen(false)}
                className="bg-primary text-primary-foreground py-4 rounded-2xl font-bold shadow-lg text-center"
              >
                {t.nav.orderNow}
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
}
