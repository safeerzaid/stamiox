'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '../../context/AuthContext';
import { useExportQuota } from '../../lib/export-quota';
import { warmRoutes } from '../common/NavProgress';
import { ThemeToggle } from '../common/ThemeToggle';
import { HelpTourButton } from '../tour/HelpTourButton';
import { useTour } from '../tour/TourProvider';
import {
  ChevronDown,
  ChevronRight,
  Layers,
  Plus,
  Download,
  LogOut,
  Clock,
  ShieldCheck,
  Menu,
  X,
  Sliders,
  LayoutGrid,
  Maximize2,
  Sparkle,
  FileCheck2,
  Building2,
  Scale,
  Stethoscope,
  Mail,
  Printer,
  BookOpen,
  Cpu,
  CheckCircle2,
  HelpCircle,
  Shapes,
  Compass,
  Award,
  Square,
  UserCircle2,
} from 'lucide-react';

const TEMPLATE_DROPDOWN_ITEMS = [
  {
    title: 'Round & Circular Seals',
    desc: 'Notary, Company & Official Seals (10mm to 48mm)',
    href: '/templates?shape=ROUND',
    icon: Compass,
  },
  {
    title: 'Rectangular & Pocket Stamps',
    desc: 'Address, Signature & Signatory Stamps (36x12 to 70x34mm)',
    href: '/templates?shape=RECTANGULAR',
    icon: Layers,
  },
  {
    title: 'Oval & Badge Stamps',
    desc: 'Decorative and badge-style stamps (50x30mm)',
    href: '/templates?shape=OVAL',
    icon: Shapes,
  },
  {
    title: 'Square & QR Code Stamps',
    desc: 'Square, QR code & initials stamps (20x20 to 45x45mm)',
    href: '/templates?shape=SQUARE',
    icon: Square,
  },
  {
    title: 'Notary & Legal Advocate Seals',
    desc: 'Lawyer, notary and court stamps',
    href: '/templates?category=notary',
    icon: Scale,
  },
  {
    title: 'Doctor & Medical Stamps',
    desc: 'Doctor name and registration number stamps',
    href: '/templates?category=medical',
    icon: Stethoscope,
  },
  {
    title: 'Banking, CA & Office Stamps',
    desc: 'Accountant, cashier and office stamps',
    href: '/templates?category=office',
    icon: Building2,
  },
  {
    title: 'See All Ready Designs',
    desc: 'Every ready-made stamp design in one place',
    href: '/templates',
    icon: LayoutGrid,
  },
];

const RESOURCE_ITEMS = [
  {
    title: 'Which Stamp Size Do I Need?',
    href: '/resources/mount-matrix',
    icon: LayoutGrid,
  },
  {
    title: 'Laser Machine Settings (White-on-Black & Flip)',
    href: '/resources/laser-specs',
    icon: Cpu,
  },
  {
    title: 'Download File Types (SVG, PDF, PNG)',
    href: '/resources/export-formats',
    icon: CheckCircle2,
  },
  {
    title: 'How to Design a Stamp',
    href: '/resources/studio-guide',
    icon: BookOpen,
  },
  {
    title: 'Help Center & Support',
    href: '/resources/help-center',
    icon: HelpCircle,
  },
];

export const Header: React.FC = () => {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  // StampDraw is free — the account menu shows the export allowance
  const { quota } = useExportQuota(user);

  // Active dropdown state: 'templates' | 'resources' | null
  const [activeDropdown, setActiveDropdown] = useState<'templates' | 'resources' | null>(null);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [drawerSection, setDrawerSection] = useState<'templates' | 'resources' | null>(null);
  const { replay: replayTour } = useTour();

  const headerRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  const isActive = (path: string) => pathname === path || (path !== '/' && pathname.startsWith(path));

  // While the phone menu is open the page behind it stays still (only the menu scrolls);
  // it is released when the menu closes, the page changes or the screen grows past the menu size
  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const root = document.documentElement;
    // (only the root: hiding the body's overflow too would break the sticky header)
    const prev = root.style.overflow;
    root.style.overflow = 'hidden';
    // touch screens ignore overflow: hidden for finger scrolling — block drags outside the menu
    const onTouchMove = (e: TouchEvent) => {
      const nav = document.getElementById('site-mobile-menu');
      if (nav && nav.contains(e.target as Node)) return;
      e.preventDefault();
    };
    document.addEventListener('touchmove', onTouchMove, { passive: false });
    const onResize = () => { if (window.innerWidth >= 1340) setIsMobileMenuOpen(false); };
    window.addEventListener('resize', onResize);
    return () => {
      root.style.overflow = prev;
      document.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('resize', onResize);
    };
  }, [isMobileMenuOpen]);

  // a new page always starts with the menu closed
  useEffect(() => { setIsMobileMenuOpen(false); }, [pathname]);

  // At the top of the page the header is blue like the hero; once scrolled it turns white
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [pathname]);
  // the header always uses the hero's blue look (every page, also when scrolled);
  // it turns white only while a dropdown or the menu panel is open, so it matches that white panel
  const onTop = !activeDropdown && !isMobileMenuOpen;

  // dev server: compile the main pages in the background so first clicks are quick
  useEffect(() => {
    warmRoutes(['/', '/templates', '/editor', '/blogs', '/enterprise', '/resources', '/interactive', '/dashboard', '/login']);
  }, []);

  // Smooth hover handlers with debounce
  const handleMouseEnter = (menu: 'templates' | 'resources') => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    setActiveDropdown(menu);
  };

  const handleMouseLeave = () => {
    timeoutRef.current = setTimeout(() => {
      setActiveDropdown(null);
    }, 120);
  };

  // Close menus on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        setActiveDropdown(null);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setIsUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Hide global header on full-screen Studio editor page
  // full-screen pages: Studio, the sign-in page and the other account pages
  const FULL_SCREEN = ['/editor', '/login', '/forgot-password', '/reset-password', '/verify-email', '/add-email', '/ar-preview'];
  if (FULL_SCREEN.includes(pathname) || pathname.startsWith('/admin')) {
    return null;
  }

  return (
    <>
    <header
      ref={headerRef}
      className="site-header sticky top-0 z-50 w-full bg-white dark:bg-slate-900 border-b border-slate-200/80 dark:border-slate-800 transition-all duration-300 shadow-xs text-slate-900 dark:text-slate-100"
      data-top={onTop ? 'true' : 'false'}
      onMouseLeave={handleMouseLeave}
    >
      {/* Top Navbar Row with increased height and spaciousness */}
      <div className="site-header-row site-container h-[72px] flex items-center justify-between gap-2">
        {/* --- LEFT: BRAND LOGO & ENLARGED NAV LINKS --- */}
        <div className="flex items-center gap-6 2xl:gap-11 min-w-0">
          {/* StampDraw Brand Logo */}
          <Link href="/" className="flex items-center gap-3 group shrink-0 select-none">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/stamiox-logo.png"
              alt="StampDraw"
              width={173}
              height={48}
              className="h-6 min-[360px]:h-7 min-[480px]:h-10 sm:h-12 w-auto group-hover:scale-[1.03] transition-transform duration-200 dark:brightness-0 dark:invert"
            />
          </Link>

          {/* Desktop Navigation Links (Increased Size to 16px / text-base) */}
          <nav aria-label="Main" className="hidden min-[1340px]:flex items-center gap-1 2xl:gap-3 text-[17px] font-medium text-[#2d3135]">
            {/* Interactive Features */}
            <Link
              href="/interactive"
              onMouseEnter={() => setActiveDropdown(null)}
              className={`flex items-center gap-1.5 min-h-[48px] whitespace-nowrap px-3.5 py-2 rounded-full transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-102 active:scale-95 active:duration-100 ${
                isActive('/interactive')
                  ? 'text-emerald-600 font-semibold bg-emerald-50/80 dark:bg-emerald-950/50'
                  : 'text-[#2d3135] hover:text-emerald-600 hover:bg-slate-50'
              }`}
            >
              <span>Interactive</span>
            </Link>

            {/* 1. Templates ⌵ Dropdown */}
            <div
              onMouseEnter={() => handleMouseEnter('templates')}
              className="relative"
            >
              <button
                type="button"
                onClick={() => setActiveDropdown(activeDropdown === 'templates' ? null : 'templates')}
                className={`flex items-center gap-1.5 min-h-[48px] whitespace-nowrap px-4 py-2 rounded-full transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-102 active:scale-95 active:duration-100 cursor-pointer select-none click-pulse ${
                  activeDropdown === 'templates' || isActive('/templates')
                    ? 'bg-[#eaf0ff] text-[#1a47b0] font-semibold'
                    : 'text-[#2d3135] hover:text-[#111827] hover:bg-slate-50'
                }`}
              >
                <span>Designs</span>
                <ChevronDown
                  className={`w-4 h-4 text-[#5f6368] transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                    activeDropdown === 'templates' ? 'rotate-180 text-[#111827]' : ''
                  }`}
                  strokeWidth={2.2}
                />
              </button>
            </div>

            {/* 4. Enterprise */}
            <Link
              href="/enterprise"
              onMouseEnter={() => setActiveDropdown(null)}
              className={`inline-flex items-center min-h-[48px] whitespace-nowrap px-4 py-2 rounded-full transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-102 active:scale-95 active:duration-100 ${
                isActive('/enterprise') ? 'text-[#1a47b0] font-semibold bg-[#eaf0ff]' : 'text-[#2d3135] hover:text-[#111827] hover:bg-slate-50'
              }`}
            >
              Enterprise
            </Link>

            {/* 5. Resources ⌵ */}
            <div
              onMouseEnter={() => handleMouseEnter('resources')}
              className="relative"
            >
              <button
                type="button"
                onClick={() => setActiveDropdown(activeDropdown === 'resources' ? null : 'resources')}
                className={`flex items-center gap-1.5 min-h-[48px] whitespace-nowrap px-4 py-2 rounded-full transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-102 active:scale-95 active:duration-100 cursor-pointer select-none click-pulse ${
                  activeDropdown === 'resources'
                    ? 'bg-[#eaf0ff] text-[#1a47b0] font-semibold'
                    : 'text-[#2d3135] hover:text-[#111827] hover:bg-slate-50'
                }`}
              >
                <span>Resources</span>
                <ChevronDown
                  className={`w-4 h-4 text-[#5f6368] transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                    activeDropdown === 'resources' ? 'rotate-180 text-[#111827]' : ''
                  }`}
                  strokeWidth={2.2}
                />
              </button>
            </div>
            <Link href="/blogs" className={`inline-flex items-center min-h-[48px] whitespace-nowrap px-4 py-2 rounded-full transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-102 active:scale-95 active:duration-100 ${isActive('/blogs') ? 'text-[#1a47b0] font-semibold bg-[#eaf0ff]' : 'text-[#2d3135] hover:text-[#111827] hover:bg-slate-50'}`}>Blogs</Link>
          </nav>
        </div>

        {/* --- RIGHT: ENLARGED USER ACTIONS & GET STARTED --- */}
        <div className="flex items-center gap-1.5 min-[400px]:gap-2 sm:gap-3 shrink-0">
          <span className="hidden md:inline-flex"><ThemeToggle size="sm" className="relative before:absolute before:-inset-2 before:content-['']" /></span>
          {user ? (
            /* Logged in: one-click "Start Designing" + profile menu */
            <div className="flex items-center gap-1.5 min-[400px]:gap-2 sm:gap-3">
            <Link
              href="/editor"
              className="inline-flex items-center gap-1.5 h-11 !min-h-[44px] px-3 min-[360px]:px-4 sm:px-5 rounded-full bg-[#1a47b0] hover:bg-[#2563eb] text-white text-[16px] whitespace-nowrap font-semibold transition-all duration-200 hover:scale-[1.02] shadow-sm hover:shadow"
            >
              <Plus className="hidden sm:block w-4 h-4" strokeWidth={2.4} aria-hidden />
              Start Designing
            </Link>
            <div className="relative hidden min-[880px]:block" ref={userMenuRef}>
              <button
                onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                aria-label="Account menu"
                aria-expanded={isUserMenuOpen}
                className="flex items-center gap-2 h-11 !min-h-[44px] py-0 pl-3.5 pr-2 rounded-full border border-slate-200/90 bg-white hover:bg-slate-50 hover:border-slate-300 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-102 active:scale-95 active:duration-100 text-sm font-semibold text-slate-800 shadow-2xs cursor-pointer select-none click-pulse"
              >
                <span className="hidden sm:inline max-w-[110px] truncate text-[16px] font-semibold text-slate-700">
                  {user.name?.split(' ')[0]}
                </span>
                <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-slate-900 to-slate-700 text-white flex items-center justify-center text-xs font-bold shadow-xs">
                  {user.name?.[0]?.toUpperCase() || 'U'}
                </div>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                    isUserMenuOpen ? 'rotate-180 text-slate-700' : ''
                  }`}
                  strokeWidth={2.2}
                />
              </button>

              {isUserMenuOpen && (
                <div className="fx-menu absolute right-0 mt-2.5 w-64 bg-white/95 backdrop-blur-2xl rounded-2xl border border-slate-200/90 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.18)] p-2 z-50 space-y-1.5 select-none ring-1 ring-slate-900/5">
                  {/* Inset User Profile Header Stage */}
                  <div className="bg-gradient-to-br from-slate-50/90 via-slate-50/50 to-blue-50/30 rounded-xl p-3 border border-slate-200/60 space-y-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-slate-900 to-blue-900 text-white flex items-center justify-center text-sm font-bold shadow-xs shrink-0">
                        {user.name?.[0]?.toUpperCase() || 'U'}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-slate-900 text-[16px] truncate leading-tight">{user.name}</p>
                        {/* accounts made with a mobile number get a placeholder email — show the number instead */}
                        <p className="text-slate-600 text-[16px] truncate font-medium mt-0.5 tabular-nums">
                          {user.email && !user.email.endsWith('@users.stamiox.local') ? user.email : (user as any).mobile || ''}
                        </p>
                      </div>
                    </div>

                    <div className="pt-1">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#eaf0ff] text-[#1a47b0] text-[16px] font-bold border border-[#c9d8ff]">
                        <Download className="w-3.5 h-3.5" />
                        <span>{quota ? `${quota.remaining} of ${quota.limit} free exports left` : 'Free account'}</span>
                      </span>
                    </div>
                  </div>

                  {/* Menu Items */}
                  <div className="space-y-0.5 pt-1">
                    <Link
                      href="/dashboard"
                      onClick={() => setIsUserMenuOpen(false)}
                      className="fx-item flex items-center justify-between min-h-[48px] px-3 py-2 rounded-xl text-slate-700 hover:text-slate-900 font-semibold text-[16px] group"
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-colors shrink-0">
                          <Layers className="w-3.5 h-3.5" />
                        </div>
                        <span className="text-[16px]">My Stamp Designs</span>
                      </div>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-slate-600 group-hover:translate-x-0.5 transition-all" />
                    </Link>
                    <Link
                      href="/account"
                      onClick={() => setIsUserMenuOpen(false)}
                      className="fx-item flex items-center justify-between min-h-[48px] px-3 py-2 rounded-xl text-slate-700 hover:text-slate-900 font-semibold text-[16px] group"
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-colors shrink-0">
                          <UserCircle2 className="w-3.5 h-3.5" />
                        </div>
                        <span className="text-[16px]">My account</span>
                      </div>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-slate-600 group-hover:translate-x-0.5 transition-all" />
                    </Link>
                  </div>

                  <div className="border-t border-slate-100 my-1"></div>

                  <button
                    onClick={() => {
                      setIsUserMenuOpen(false);
                      logout();
                    }}
                    className="fx-item fx-danger w-full flex items-center gap-2.5 min-h-[48px] px-3 py-2 rounded-xl text-rose-600 font-semibold text-[16px] text-left group cursor-pointer"
                  >
                    <div className="w-7 h-7 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center group-hover:bg-rose-600 group-hover:text-white transition-colors shrink-0">
                      <LogOut className="w-3.5 h-3.5" />
                    </div>
                    <span className="text-[16px]">Sign Out</span>
                  </button>
                </div>
              )}
            </div>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 min-[400px]:gap-2 sm:gap-3.5">
              <Link
                href="/login"
                className="site-header-signin hidden sm:inline-flex items-center min-h-[48px] text-[16px] font-semibold text-slate-800 hover:text-black transition-colors px-3 whitespace-nowrap"
              >
                Sign In
              </Link>
              <Link
                href="/editor"
                className="inline-flex items-center h-9 !min-h-[36px] px-3 min-[360px]:px-4 sm:px-5 rounded-full bg-[#1a47b0] hover:bg-[#2563eb] text-white text-[16px] font-semibold whitespace-nowrap transition-colors shadow-sm hover:shadow"
              >
                Start Designing
              </Link>
            </div>
          )}

          {/* Help: replays this page's guide (always visible) */}
          <HelpTourButton variant="site" />

          {/* Mobile Menu Button */}
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="site-header-icon min-[1340px]:hidden shrink-0 w-12 h-12 flex items-center justify-center text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
            title={isMobileMenuOpen ? 'Close menu' : 'Menu'}
            aria-label={isMobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={isMobileMenuOpen}
            aria-controls="site-mobile-menu"
          >
            {isMobileMenuOpen ? <X key="x" className="menu-icon-in w-7 h-7" aria-hidden /> : <Menu key="m" className="menu-icon-in w-7 h-7" aria-hidden />}
          </button>
        </div>
      </div>

      {/* --- CLEAN 2-COLUMN MEGA DROPDOWN (WITH 1-BY-1 STAGGERED ANIMATION) --- */}
      {activeDropdown && (
        <div
          onMouseEnter={() => {
            if (timeoutRef.current) clearTimeout(timeoutRef.current);
          }}
          onMouseLeave={handleMouseLeave}
          className="fx-panel absolute top-full left-0 right-0 w-full bg-white border-b border-slate-200/90 shadow-2xl z-40"
        >
          <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12 py-10">
            {/* 1. TEMPLATES DROPDOWN */}
            {activeDropdown === 'templates' && (
              <div className="grid grid-cols-12 gap-12 items-start">
                {/* Left Column: Heading & Action Button */}
                <div className="col-span-12 md:col-span-4 space-y-5 animate-in fade-in slide-in-from-left-2 duration-300">
                  <h3 className="text-[28px] font-bold text-[#202124] tracking-tight leading-[1.25]">
                    See 35+ Ready-Made <br />
                    Rubber Stamp Designs
                  </h3>
                  <p className="text-slate-600 text-[16px] leading-relaxed">
                    Pick a round, rectangle, oval, notary, doctor, accountant or initials design, then change the words to your own.
                  </p>
                  <div>
                    <Link
                      href="/templates"
                      onClick={() => setActiveDropdown(null)}
                      className="inline-flex items-center min-h-[48px] px-5 rounded-full bg-[#f1f3f4] hover:bg-[#e8eaed] text-[#202124] text-[16px] font-semibold transition-colors"
                    >
                      See Ready Designs
                    </Link>
                  </div>
                </div>

                {/* Right Column: 2-column grid of stamp types */}
                <div className="col-span-12 md:col-span-8 md:pl-6">
                  <p className="font-semibold text-[#5f6368] mb-4 tracking-wide uppercase text-[16px]">
                    Stamp types and shapes
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
                    {TEMPLATE_DROPDOWN_ITEMS.map((item, index) => {
                      const IconComponent = item.icon;
                      return (
                        <Link
                          key={item.title}
                          href={item.href}
                          onClick={() => setActiveDropdown(null)}
                          style={{ animationDelay: `${index * 40}ms` }}
                          className="fx-item animate-dropdown-item flex items-start gap-3 min-h-[48px] p-2.5 rounded-2xl text-[#202124] group"
                        >
                          <div className="p-2 rounded-xl bg-slate-100 text-slate-700 group-hover:bg-slate-900 group-hover:text-white transition-all shrink-0">
                            <IconComponent className="w-4 h-4" strokeWidth={2} />
                          </div>
                          <div>
                            <span className="text-[16px] font-semibold block group-hover:text-blue-600 transition-colors leading-tight">
                              {item.title}
                            </span>
                            <span className="text-[16px] text-slate-600 font-normal line-clamp-1 mt-0.5">
                              {item.desc}
                            </span>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* 2. RESOURCES DROPDOWN */}
            {activeDropdown === 'resources' && (
              <div className="grid grid-cols-12 gap-12 items-start">
                <div className="col-span-12 md:col-span-4 space-y-5 animate-in fade-in slide-in-from-left-2 duration-300">
                  <h3 className="text-[28px] font-bold text-[#202124] tracking-tight leading-[1.25]">
                    Guides, help <br />
                    and printing tips
                  </h3>
                  <div>
                    <Link
                      href="/resources"
                      onClick={() => setActiveDropdown(null)}
                      className="inline-flex items-center min-h-[48px] px-5 rounded-full bg-[#f1f3f4] hover:bg-[#e8eaed] text-[#202124] text-[16px] font-semibold transition-colors"
                    >
                      See all guides
                    </Link>
                  </div>
                </div>

                <div className="col-span-12 md:col-span-8 md:pl-6">
                  <p className="font-semibold text-[#5f6368] mb-4 tracking-wide uppercase text-[16px]">
                    Resources
                  </p>

                  <div className="space-y-4 max-w-lg">
                    {RESOURCE_ITEMS.map((item, index) => {
                      const IconComponent = item.icon;
                      return (
                        <Link
                          key={item.title}
                          href={item.href}
                          onClick={() => setActiveDropdown(null)}
                          style={{ animationDelay: `${index * 60}ms` }}
                          className="fx-item animate-dropdown-item flex items-center gap-4 min-h-[48px] py-1.5 px-2.5 -mx-2.5 rounded-xl text-[#202124] hover:text-blue-600 group"
                        >
                          <IconComponent className="w-5 h-5 text-slate-700 group-hover:text-blue-600 group-hover:scale-115 transition-all duration-200 shrink-0" strokeWidth={1.8} />
                          <span className="text-[16px] font-medium">{item.title}</span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Menu panel (below 1240px): same links as the desktop menu, dropdowns as expandable sections */}
      {isMobileMenuOpen && (
        <nav id="site-mobile-menu" aria-label="Main" className="mobile-menu-in overscroll-contain absolute inset-x-0 top-full min-[1340px]:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 sm:px-6 py-3 text-[18px] max-h-[calc(100svh-72px)] overflow-y-auto">
          <ul className="mobile-menu-items max-w-3xl mx-auto divide-y divide-slate-100 dark:divide-slate-800">
            <li>
              <Link href="/interactive" onClick={() => setIsMobileMenuOpen(false)} className="flex items-center justify-between w-full min-h-[56px] font-semibold text-slate-900 dark:text-white hover:text-[#1a47b0] dark:hover:text-blue-300">
                Interactive
                <ChevronRight className="w-5 h-5 text-slate-500" aria-hidden />
              </Link>
            </li>
            {([
              { id: 'templates', label: 'Designs', items: TEMPLATE_DROPDOWN_ITEMS.map((t) => ({ title: t.title, desc: t.desc, href: t.href, icon: t.icon })) },
              { id: 'resources', label: 'Resources', items: [{ title: 'All resources & guides', desc: '', href: '/resources', icon: BookOpen }, ...RESOURCE_ITEMS.map((r) => ({ title: r.title, desc: '', href: r.href, icon: r.icon }))] },
            ] as const).map((sec) => {
              const open = drawerSection === sec.id;
              return (
                <li key={sec.id}>
                  <button
                    type="button"
                    onClick={() => setDrawerSection(open ? null : sec.id)}
                    aria-expanded={open}
                    aria-controls={`drawer-${sec.id}`}
                    className="flex items-center justify-between w-full min-h-[56px] font-semibold text-slate-900 dark:text-white hover:text-[#1a47b0] dark:hover:text-blue-300 cursor-pointer"
                  >
                    {sec.label}
                    <ChevronDown className={`w-5 h-5 text-slate-500 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
                  </button>
                  {open && (
                    <ul id={`drawer-${sec.id}`} className="pb-3 space-y-0.5">
                      {sec.items.map((item) => {
                        const Icon = item.icon;
                        return (
                          <li key={item.href + item.title}>
                            <Link href={item.href} onClick={() => setIsMobileMenuOpen(false)} className="flex items-start gap-3 min-h-[52px] py-2.5 pl-2 pr-1 rounded-xl text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800">
                              <Icon className="w-5 h-5 mt-0.5 shrink-0 text-[#1a47b0] dark:text-blue-300" aria-hidden />
                              <span className="min-w-0">
                                <span className="block text-[17px] font-semibold leading-snug">{item.title}</span>
                                {item.desc && <span className="block text-[16px] text-slate-600 dark:text-slate-400 leading-snug">{item.desc}</span>}
                              </span>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </li>
              );
            })}
            {[
              { href: '/enterprise', label: 'Enterprise' },
              { href: '/blogs', label: 'Blogs' },
            ].map((l) => (
              <li key={l.href}>
                <Link href={l.href} onClick={() => setIsMobileMenuOpen(false)} className="flex items-center justify-between w-full min-h-[56px] font-semibold text-slate-900 dark:text-white hover:text-[#1a47b0] dark:hover:text-blue-300">
                  {l.label}
                  <ChevronRight className="w-5 h-5 text-slate-500" aria-hidden />
                </Link>
              </li>
            ))}
            {/* on phones the account items live here */}
            {user && (
              <>
                <li className="min-[880px]:hidden">
                  <Link href="/dashboard" onClick={() => setIsMobileMenuOpen(false)} className="flex items-center justify-between w-full min-h-[56px] font-semibold text-slate-900 dark:text-white hover:text-[#1a47b0] dark:hover:text-blue-300">
                    My Stamp Designs
                    <ChevronRight className="w-5 h-5 text-slate-500" aria-hidden />
                  </Link>
                </li>
                <li className="min-[880px]:hidden">
                  <Link href="/account" onClick={() => setIsMobileMenuOpen(false)} className="flex items-center justify-between w-full min-h-[56px] font-semibold text-slate-900 dark:text-white hover:text-[#1a47b0] dark:hover:text-blue-300">
                    My account
                    <ChevronRight className="w-5 h-5 text-slate-500" aria-hidden />
                  </Link>
                </li>
                <li className="min-[880px]:hidden">
                  <button
                    type="button"
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      logout();
                    }}
                    className="flex items-center w-full min-h-[56px] font-semibold text-rose-700 dark:text-rose-300 cursor-pointer"
                  >
                    Sign Out
                  </button>
                </li>
              </>
            )}
          </ul>
          <div className="max-w-3xl mx-auto pt-3 pb-1 flex flex-col gap-3 md:hidden">
            {!user && (
              <Link
                href="/login"
                onClick={() => setIsMobileMenuOpen(false)}
                className="sm:hidden w-full min-h-[52px] flex items-center justify-center rounded-full border-2 border-slate-300 dark:border-slate-600 text-slate-900 dark:text-white font-semibold whitespace-nowrap"
              >
                Sign In
              </Link>
            )}
            {/* Help + dark mode: icons only */}
            <div className="flex items-center justify-end min-h-[52px]">
              <div className="flex items-center gap-2">
                {/* Help: icon only, next to the theme switch */}
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    replayTour();
                  }}
                  aria-label="Help: show the guide for this page"
                  title="Help: show the guide for this page"
                  className="w-8 h-8 rounded-full flex items-center justify-center border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[#1a47b0] dark:text-blue-300 shadow-2xs hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                >
                  <HelpCircle className="w-4 h-4" aria-hidden />
                </button>
                <ThemeToggle size="sm" className="relative before:absolute before:-inset-2 before:content-['']" />
              </div>
            </div>
          </div>
        </nav>
      )}
    </header>
    {/* behind the open phone menu: the page is dimmed and blurred; tapping it closes the menu */}
    {isMobileMenuOpen && (
      <div
        aria-hidden
        onClick={() => setIsMobileMenuOpen(false)}
        className="menu-backdrop fixed inset-0 z-40 min-[1340px]:hidden bg-slate-900/30 backdrop-blur-sm touch-none"
      />
    )}
    </>
  );
};
