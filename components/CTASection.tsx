"use client";

import Link from "next/link";
import { Leaf, Heart, Instagram, Linkedin, Facebook, Mail } from "lucide-react";
import { useI18n } from "./I18nProvider";

export default function CTASection() {
  const { t, href } = useI18n();
  const f = t.footer;
  return (
    <footer id="contact" className="bg-accent text-white py-16 md:py-20 relative overflow-hidden">
      {/* Decorative background shapes */}
      <div className="absolute top-0 right-0 w-96 h-96 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl" />
      <div className="absolute bottom-0 left-0 w-96 h-96 bg-white/5 rounded-full translate-y-1/2 -translate-x-1/2 blur-3xl" />

      <div className="container mx-auto px-6 relative z-10">
        <div className="max-w-6xl mx-auto">
          {/* Main Footer Content */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-10 md:gap-12 text-left pb-10 md:pb-12">
            <div>
              <div className="flex items-center gap-2 mb-4 md:mb-6">
                <Leaf className="w-6 h-6" />
                <span className="text-2xl font-bold">Gro Bulla</span>
              </div>
              <p className="text-white/60 leading-relaxed mb-6">
                {f.tagline}
              </p>
              
              {/* Social Media Icons */}
              <div className="flex items-center gap-4">
                <a 
                  href="https://instagram.com" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="w-10 h-10 bg-white/10 hover:bg-white/20 rounded-full flex items-center justify-center transition-all hover:scale-110 group"
                  aria-label="Instagram"
                >
                  <Instagram className="w-5 h-5 group-hover:text-white/90" />
                </a>
                <a 
                  href="https://linkedin.com" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="w-10 h-10 bg-white/10 hover:bg-white/20 rounded-full flex items-center justify-center transition-all hover:scale-110 group"
                  aria-label="LinkedIn"
                >
                  <Linkedin className="w-5 h-5 group-hover:text-white/90" />
                </a>
                <a 
                  href="https://facebook.com" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="w-10 h-10 bg-white/10 hover:bg-white/20 rounded-full flex items-center justify-center transition-all hover:scale-110 group"
                  aria-label="Facebook"
                >
                  <Facebook className="w-5 h-5 group-hover:text-white/90" />
                </a>
                <a 
                  href="mailto:hello@grobulla.com"
                  className="w-10 h-10 bg-white/10 hover:bg-white/20 rounded-full flex items-center justify-center transition-all hover:scale-110 group"
                  aria-label={f.email}
                >
                  <Mail className="w-5 h-5 group-hover:text-white/90" />
                </a>
              </div>
            </div>
            
            <div>
              <h4 className="font-bold mb-4 md:mb-6 text-lg uppercase tracking-wider">{f.quickLinks}</h4>
              <ul className="space-y-3 md:space-y-4 text-white/70">
                <li><Link href={href("/#story")} className="hover:text-white transition-colors">{f.ourStory}</Link></li>
                <li><Link href={href("/#nutrients")} className="hover:text-white transition-colors">{f.nutrientScience}</Link></li>
                <li><a href="#" className="hover:text-white transition-colors">{f.safety}</a></li>
                <li><a href="#" className="hover:text-white transition-colors">{f.retail}</a></li>
              </ul>
            </div>

            <div>
              <h4 className="font-bold mb-4 md:mb-6 text-lg uppercase tracking-wider">{f.contactUs}</h4>
              <ul className="space-y-3 md:space-y-4 text-white/70">
                <li>
                  <a href="mailto:hello@grobulla.com" className="hover:text-white transition-colors">
                    hello@grobulla.com
                  </a>
                </li>
                <li>
                  <a href="tel:+251900000000" className="hover:text-white transition-colors">
                    +251 900 000 000
                  </a>
                </li>
                <li>{f.address}</li>
              </ul>
            </div>
          </div>

          {/* Bottom Footer */}
          <div className="pt-8 border-t border-white/10 flex flex-col md:flex-row justify-between items-center gap-4 text-white/40 text-sm">
            <p className="text-center md:text-left">{f.rights}</p>
            <div className="flex items-center gap-2">
              {f.madeWithBefore} <Heart className="w-4 h-4 text-red-400 fill-red-400" aria-hidden /> {f.madeWithAfter}
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
