import { useEffect, useState } from 'react';
import { AboutSection } from './components/AboutSection';
import { BankingSection } from './components/BankingSection';
import { ContactSection } from './components/ContactSection';
import { DocumentBatchViewer } from './components/DocumentBatchViewer';
import { DocumentChecklist } from './components/DocumentChecklist';
import { FeaturedNoticesSection } from './components/FeaturedNoticesSection';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { LogoSplash } from './components/LogoSplash';
import { ServicesDirectory } from './components/ServicesDirectory';
import { CategoryId, Language, SERVICES } from './data/servicesData';

const CHECKLIST_STORAGE_KEY = 'dhanya_csc_checklist_v1';
const LANG_STORAGE_KEY = 'dhanya_csc_lang_v1';
const BATCH_ROUTE_RE = /^\/d\/([A-Za-z0-9_-]{16,64})\/?$/;

function readBatchIdFromPath(): string | null {
  if (typeof window === 'undefined') return null;
  const match = BATCH_ROUTE_RE.exec(window.location.pathname);
  return match ? match[1] : null;
}

export default function App() {
  const [lang, setLang] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      return saved === 'en' ? 'en' : 'kn';
    } catch {
      return 'kn';
    }
  });

  const [viewerBatchId, setViewerBatchId] = useState<string | null>(() =>
    readBatchIdFromPath()
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<CategoryId>('all');
  const [checklistServiceId, setChecklistServiceId] = useState<string>(SERVICES[0].id);
  const [formServiceId, setFormServiceId] = useState<string>(SERVICES[0].id);

  const [checkedDocs, setCheckedDocs] = useState<Record<string, boolean[]>>(() => {
    try {
      const raw = localStorage.getItem(CHECKLIST_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as Record<string, boolean[]>) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    const onPopState = () => setViewerBatchId(readBatchIdFromPath());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // ignore storage errors
    }
  }, [lang]);

  useEffect(() => {
    try {
      localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(checkedDocs));
    } catch {
      // ignore storage errors
    }
  }, [checkedDocs]);

  const handleToggleDoc = (serviceId: string, index: number, total: number) => {
    setCheckedDocs((prev) => {
      const current = prev[serviceId]
        ? [...prev[serviceId]]
        : Array<boolean>(total).fill(false);
      while (current.length < total) current.push(false);
      current[index] = !current[index];
      return { ...prev, [serviceId]: current };
    });
  };

  const handleResetServiceChecklist = (serviceId: string) => {
    setCheckedDocs((prev) => {
      const next = { ...prev };
      delete next[serviceId];
      return next;
    });
  };

  const scrollToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleSelectChecklistFromCard = (serviceId: string) => {
    setChecklistServiceId(serviceId);
    scrollToSection('checklist');
  };

  const handleRequestService = (serviceId: string) => {
    setFormServiceId(serviceId);
    scrollToSection('contact');
  };

  const handleSelectCategoryFromOverview = (cat: CategoryId) => {
    setActiveCategory(cat);
    scrollToSection('services');
  };

  const handleBackHome = () => {
    window.history.pushState({}, '', '/');
    setViewerBatchId(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F3F6FA] text-slate-900">
      {!viewerBatchId && <LogoSplash lang={lang} />}
      <Header lang={lang} isSubPage={Boolean(viewerBatchId)} />
      <main className="flex-1">
        {viewerBatchId ? (
          <DocumentBatchViewer
            batchId={viewerBatchId}
            lang={lang}
            onToggleLang={setLang}
            onBackHome={handleBackHome}
          />
        ) : (
          <>
            <HeroSection lang={lang} onToggleLang={setLang} />
            <FeaturedNoticesSection
              lang={lang}
              onRequestService={handleRequestService}
            />
            <ServicesDirectory
              lang={lang}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              activeCategory={activeCategory}
              onCategoryChange={setActiveCategory}
              onSelectChecklist={handleSelectChecklistFromCard}
              onRequestService={handleRequestService}
            />
            <DocumentChecklist
              lang={lang}
              selectedServiceId={checklistServiceId}
              onSelectService={setChecklistServiceId}
              checkedDocs={checkedDocs}
              onToggleDoc={handleToggleDoc}
              onResetService={handleResetServiceChecklist}
              onPrefillForm={handleRequestService}
            />
            <BankingSection
              lang={lang}
              onSelectCategory={handleSelectCategoryFromOverview}
            />
            <AboutSection lang={lang} />
            <ContactSection
              lang={lang}
              selectedServiceId={formServiceId}
              onSelectServiceId={setFormServiceId}
            />
          </>
        )}
      </main>
      <Footer lang={lang} />
    </div>
  );
}
