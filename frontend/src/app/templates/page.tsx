'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { STAMP_TEMPLATES } from '../../../../backend/src/data/templates';
import { StampTemplate } from '../../types/stamp';
import { playOpenTransition, playPreviewTransition } from '../../lib/open-transition';
import { generateStampSvg } from '../../lib/svg-generator';
import { FEATURED_TEMPLATE_IDS as FEATURED_IDS, designScore, newestFirst } from '../../lib/template-ranking';
import { TemplateCard } from '../../components/templates/TemplateCard';
import { useFavouriteTemplates } from '../../lib/favourite-templates';
import { useTemplateCatalog, trackTemplateUse } from '../../lib/template-catalog';
import { StampSeal } from '../../components/common/StampSeal';
import { QuickCustomizerModal } from '../../components/templates/QuickCustomizerModal';
import { TemplateFullscreenModal } from '../../components/templates/TemplateFullscreenModal';
import { useEditor } from '../../context/EditorContext';
import { useAuth } from '../../context/AuthContext';
import { goToLogin } from '../../components/common/RequireLogin';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  LayoutGrid,
  Search,
  Building,
  Scale,
  Stethoscope,
  Mail,
  Calendar,
  Award,
  Sparkles,
  Star,
} from 'lucide-react';


const PAGE_SIZE = 24;
const FEATURED_SHOWN = 8;

function TemplatesContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { favouriteIds, isFavourite, toggleFavourite } = useFavouriteTemplates();
  const { loadTemplate } = useEditor();

  // the catalog as curated in the admin dashboard (falls back to the bundled templates)
  const { templates, featuredIds, order, categories: catalogCategories } = useTemplateCatalog<StampTemplate>(STAMP_TEMPLATES as any);
  const [selectedCategory, setSelectedCategory] = useState<string>(
    () => searchParams.get('category')?.toLowerCase() || 'all'
  );
  const [selectedShape, setSelectedShape] = useState<string>(
    () => searchParams.get('shape')?.toUpperCase() || 'all'
  );
  const [searchQuery, setSearchQuery] = useState<string>(
    () => searchParams.get('q') || ''
  );

  // Modals state
  const [activeTemplate, setActiveTemplate] = useState<StampTemplate | null>(null);
  const [isQuickCustomizerOpen, setIsQuickCustomizerOpen] = useState<boolean>(false);
  const [previewTemplate, setPreviewTemplate] = useState<StampTemplate | null>(null);
  const [isFullscreenPreviewOpen, setIsFullscreenPreviewOpen] = useState<boolean>(false);

  // Sync state from URL query parameters (from Header Dropdown or direct links)
  useEffect(() => {
    const catParam = searchParams.get('category');
    const shapeParam = searchParams.get('shape');
    const qParam = searchParams.get('q');

    if (catParam) {
      setSelectedCategory(catParam.toLowerCase());
    } else {
      setSelectedCategory('all');
    }

    if (shapeParam) {
      setSelectedShape(shapeParam.toUpperCase());
    } else {
      setSelectedShape('all');
    }

    if (qParam) {
      setSearchQuery(qParam);
    }
  }, [searchParams]);

  const defaultCategories = [
    { id: 'all', label: 'All Templates' },
    { id: 'company', label: 'Company & Brand' },
    { id: 'notary', label: 'Notary & Legal' },
    { id: 'medical', label: 'Medical & Doctor' },
    { id: 'office', label: 'Office & Banking' },
    { id: 'engineering', label: 'Engineer & Architect' },
    { id: 'monogram', label: 'Monogram & Wedding' },
    { id: 'date', label: 'Date & Received' },
    { id: 'address', label: 'Address & Shipping' },
  ];

  const categories = catalogCategories ? [{ id: 'all', label: 'All Templates' }, ...catalogCategories] : defaultCategories;

  const shapes = ['all', 'ROUND', 'RECTANGULAR', 'OVAL', 'SQUARE'];

  const handleCategoryChange = (catId: string) => {
    setSelectedCategory(catId);
    const params = new URLSearchParams(searchParams.toString());
    if (catId === 'all') {
      params.delete('category');
    } else {
      params.set('category', catId);
    }
    router.replace(`/templates?${params.toString()}`);
  };

  const handleShapeChange = (shape: string) => {
    setSelectedShape(shape);
    const params = new URLSearchParams(searchParams.toString());
    if (shape === 'all') {
      params.delete('shape');
    } else {
      params.set('shape', shape);
    }
    router.replace(`/templates?${params.toString()}`);
  };

  const filteredTemplates = templates.filter((t) => {
    const matchesCat =
      selectedCategory === 'all' ||
      (selectedCategory === 'favourites' && isFavourite(t.id)) ||
      t.category.toLowerCase() === selectedCategory.toLowerCase();
    const matchesShape =
      selectedShape === 'all' ||
      t.shape.toUpperCase() === selectedShape.toUpperCase();
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      t.title.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q) ||
      t.tags.some((tag) => tag.toLowerCase().includes(q));

    return matchesCat && matchesShape && matchesSearch;
  });

  // Finished, eye-catching designs first; blank size templates last.
  // Newly added templates always on top (newest first), then finished designs, blanks last.
  // positions set in the admin dashboard come first (lowest number first)
  const pos = (t: StampTemplate) => (order[t.id] ?? Number.POSITIVE_INFINITY);
  const sortedTemplates = newestFirst([...filteredTemplates].sort((a, b) => designScore(b) - designScore(a))).sort((a, b) => (pos(a) === pos(b) ? 0 : pos(a) < pos(b) ? -1 : 1));
  // featured in the dashboard first, then the built-in picks
  const featuredPool = [...featuredIds, ...FEATURED_IDS.filter((id) => !featuredIds.includes(id))];

  const isDefaultView = selectedCategory === 'all' && selectedShape === 'all' && !searchQuery.trim();
  // newly added templates lead the very first row, above the featured designs
  const newIds = sortedTemplates.filter((t) => (t as any).addedAt).map((t) => t.id);
  const featuredTemplates = [...newIds, ...featuredPool.filter((id) => !newIds.includes(id))]
    .map((id) => templates.find((t) => t.id === id))
    .filter(Boolean)
    .slice(0, FEATURED_SHOWN) as StampTemplate[];
  // everything not in the top row stays in the full list below
  const gridTemplates = isDefaultView
    ? sortedTemplates.filter((t) => !featuredTemplates.some((f) => f.id === t.id))
    : sortedTemplates;

  // Stamp drawings are large, so the grid is drawn a page at a time. A new search or filter
  // starts again from the first page.
  const filterKey = `${selectedCategory}|${selectedShape}|${searchQuery}`;
  const [more, setMore] = useState({ key: filterKey, count: PAGE_SIZE });
  const visibleCount = more.key === filterKey ? more.count : PAGE_SIZE;
  const hiddenCount = Math.max(0, gridTemplates.length - visibleCount);

  const handlePreviewTemplate = (template: StampTemplate) => {
    // the stamp lifts out of its card and glides to the centre, then the window unfolds
    playPreviewTransition({
      templateId: template.id,
      svg: generateStampSvg({
        widthMm: template.widthMm,
        heightMm: template.heightMm,
        inkColor: template.defaultData.inkColor || '#1e3a8a',
        elements: template.defaultData.elements || [],
        shape: template.shape,
      }),
      onOpen: () => {
        setPreviewTemplate(template);
        setIsFullscreenPreviewOpen(true);
      },
    });
  };

  // Quick Edit and the Studio are design tools: guests log in first (and come back to this page)
  const { user } = useAuth();
  const handleQuickCustomize = (template: StampTemplate) => {
    if (!user) return goToLogin();
    trackTemplateUse(template.id, 'customize');
    setActiveTemplate(template);
    setIsQuickCustomizerOpen(true);
  };

  const handleOpenInStudio = (template: StampTemplate) => {
    if (!user) return goToLogin();
    trackTemplateUse(template.id, 'open');
    // the preview zooms out of its card, then the editor opens
    playOpenTransition({
      templateId: template.id,
      title: template.title,
      svg: generateStampSvg({
        widthMm: template.widthMm,
        heightMm: template.heightMm,
        inkColor: template.defaultData.inkColor || '#1e3a8a',
        elements: template.defaultData.elements || [],
        shape: template.shape,
      }),
      onOpen: () => {
        loadTemplate(template);
        router.push('/editor');
      },
    });
  };

  return (
    <div className="flex-1 bg-slate-50/70 dark:bg-[#0b0f19] min-h-screen py-10 text-slate-900 dark:text-slate-100">
      <div className="site-container space-y-7">
        {/* Page Header */}
        <div className="site-stamp-card relative overflow-hidden rounded-[28px] px-6 sm:px-10 py-9 sm:py-11 flex flex-col lg:flex-row lg:items-end justify-between gap-6 shadow-[0_30px_60px_-30px_rgba(5,14,45,.6)]">
          <div className="absolute inset-0 opacity-[0.07] bg-[radial-gradient(#fff_1.2px,transparent_1.2px)] [background-size:24px_24px] pointer-events-none" />
          <StampSeal top="★ STAMPDRAW ★" bottom="DESIGNS" className="absolute -top-20 right-[30%] w-[260px] h-[260px] text-white/[0.08] rotate-12 pointer-events-none" />
          <div className="hidden xl:block absolute -bottom-14 right-[384px] w-[150px] h-[150px] rounded-full bg-[radial-gradient(circle_at_30%_30%,#5d8dff,#163c9a)] p-3 shadow-[0_20px_40px_-12px_rgba(5,14,45,.6)] -rotate-12 pointer-events-none">
            <StampSeal top="READY · TO · STAMP ·" className="w-full h-full text-white/80" />
          </div>
          <div className="relative">
            <h1 className="text-3xl sm:text-[42px] font-bold tracking-[-0.03em] !text-white">
              Rubber Stamp Templates
            </h1>
            <p className="!text-[#d5e0ff] text-xs sm:text-sm mt-2 max-w-xl">
              Select any pre-designed template for live fullscreen interactive preview or open in the Full Vector Studio.
            </p>
          </div>

          {/* Search Bar */}
          <div className="relative w-full lg:w-80 z-10">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              data-tour="search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search ${templates.length} templates — notary, doctor, wedding…`}
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 text-xs placeholder:text-slate-400 outline-none focus:border-[#0d99ff] dark:focus:border-[#0d99ff] shadow-2xs transition-all font-medium"
            />
          </div>
        </div>

        {/* Categories + shapes (one wrapper so the guide can point at both) */}
        <div data-tour="filters" className="space-y-7">
        {/* Category Pills Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          <button
            onClick={() => handleCategoryChange('favourites')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold leading-tight text-center transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
              selectedCategory === 'favourites'
                ? 'bg-amber-500 text-white shadow-xs'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-amber-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 shadow-2xs'
            }`}
          >
            <Star className={`w-3.5 h-3.5 ${selectedCategory === 'favourites' ? 'fill-white' : 'text-amber-500 fill-amber-400'}`} />
            <span>Favourites</span>
            {favouriteIds.length > 0 && <span className="tabular-nums opacity-70">{favouriteIds.length}</span>}
          </button>
          {categories.map((cat) => {
            const isSelected = selectedCategory === cat.id;

            return (
              <button
                key={cat.id}
                onClick={() => handleCategoryChange(cat.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold leading-tight text-center transition-all cursor-pointer flex items-center justify-center ${
                  isSelected
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-xs'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 shadow-2xs'
                }`}
              >
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>

        {/* Shape Filter Pills */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300 pt-1">
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2">
            <span className="font-semibold text-slate-400 text-[11px] uppercase tracking-wider">Mount Shape:</span>
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-1.5 [&>button:first-child]:col-span-2">
              {shapes.map((s) => (
                <button
                  key={s}
                  onClick={() => handleShapeChange(s)}
                  className={`px-2.5 py-1 rounded-lg font-semibold uppercase text-[10px] transition-all cursor-pointer ${
                    selectedShape === s
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-2xs font-bold'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <span className="text-slate-400 font-medium text-xs">
            Showing <strong>{filteredTemplates.length}</strong> production templates
          </span>
        </div>
        </div>

        {/* Featured designs — the most eye-catching seals, shown first */}
        {isDefaultView && featuredTemplates.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-end justify-between">
              <div>
                <h2 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  Featured designs
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">Ready-to-use seals our customers love — customize in seconds.</p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {featuredTemplates.map((tpl) => (
                <TemplateCard
                  key={`featured-${tpl.id}`}
                  template={tpl}
                  isFavourite={isFavourite(tpl.id)}
                  onToggleFavourite={(t) => toggleFavourite(t.id)}
                  onPreview={handlePreviewTemplate}
                  onQuickCustomize={handleQuickCustomize}
                  onOpenInStudio={handleOpenInStudio}
                />
              ))}
            </div>
            <div className="pt-4 border-t border-slate-200">
              <h2 className="text-lg font-semibold tracking-tight text-slate-900">All templates</h2>
            </div>
          </section>
        )}

        {/* Template Cards Grid */}
        {filteredTemplates.length === 0 ? (
          <div className="py-20 text-center space-y-3 bg-white rounded-3xl border border-slate-200 shadow-2xs">
            <LayoutGrid className="w-10 h-10 text-slate-300 mx-auto" />
            {selectedCategory === 'favourites' && favouriteIds.length === 0 ? (
              <>
                <h3 className="text-base font-bold text-slate-800">No favourites yet</h3>
                <p className="text-xs text-slate-400">Tap the ☆ on any template to keep it here for quick access.</p>
              </>
            ) : (
              <>
                <h3 className="text-base font-bold text-slate-800">No matching templates found</h3>
                <p className="text-xs text-slate-400">
                  Try adjusting your search query or shape filter.
                </p>
              </>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {gridTemplates.slice(0, visibleCount).map((tpl) => (
              <TemplateCard
                key={tpl.id}
                template={tpl}
                isFavourite={isFavourite(tpl.id)}
                onToggleFavourite={(t) => toggleFavourite(t.id)}
                onPreview={handlePreviewTemplate}
                onQuickCustomize={handleQuickCustomize}
                onOpenInStudio={handleOpenInStudio}
              />
            ))}
          </div>
        )}

        {hiddenCount > 0 && (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => setMore({ key: filterKey, count: visibleCount + PAGE_SIZE })}
              className="min-h-[52px] px-8 rounded-2xl bg-slate-900 dark:bg-[#0d99ff] text-white text-base font-semibold cursor-pointer hover:bg-slate-800"
            >
              Show More Designs ({hiddenCount} more)
            </button>
          </div>
        )}

        {/* 1. Fullscreen Interactive Live Preview Modal */}
        <TemplateFullscreenModal
          template={previewTemplate}
          isOpen={isFullscreenPreviewOpen}
          onClose={() => setIsFullscreenPreviewOpen(false)}
          onOpenInStudio={handleOpenInStudio}
          onQuickCustomize={handleQuickCustomize}
        />

        {/* 2. Quick Customizer Modal */}
        <QuickCustomizerModal
          template={activeTemplate}
          isOpen={isQuickCustomizerOpen}
          onClose={() => setIsQuickCustomizerOpen(false)}
        />
      </div>
    </div>
  );
}

export default function TemplatesPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50/70 flex items-center justify-center">
          <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <TemplatesContent />
    </Suspense>
  );
}
