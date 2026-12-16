import { useEffect, useState } from 'react';
import { AboutSection } from './components/AboutSection';
import { AdminPortal } from './components/AdminPortal';
import { BankingSection } from './components/BankingSection';
import { ClientPortal, type ClientProfile } from './components/ClientPortal';
import { ContactSection } from './components/ContactSection';
import { DocumentBatchViewer } from './components/DocumentBatchViewer';
import { DocumentChecklist } from './components/DocumentChecklist';
import { FeaturedNoticesSection } from './components/FeaturedNoticesSection';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { LegalPages } from './components/LegalPages';
import { LogoSplash } from './components/LogoSplash';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ReviewsSection } from './components/ReviewsSection';
import { ServicePostersGallery } from './components/ServicePostersGallery';
import { ServicesDirectory } from './components/ServicesDirectory';
import {
  CategoryId,
  Language,
  SERVICES,
} from './data/servicesData';

const CHECKLIST_STORAGE_KEY = 'dhanya_csc_checklist_v1';
const LANG_STORAGE_KEY = 'dhanya_csc_lang_v1';
const BATCH_ROUTE_RE = /^\/d\/([A-Za-z0-9_-]{16,64})\/?$/;
const ADMIN_ROUTE_RE = /^\/admin\/?$/;
const CLIENT_ROUTE_RE = /^\/(client|login|register)\/?$/;
const PRIVACY_ROUTE_RE = /^\/privacy\/?$/;
const TERMS_ROUTE_RE = /^\/terms\/?$/;

function readBatchIdFromPath(): string | null {
  if (typeof window === 'undefined') return null;
  const match = BATCH_ROUTE_RE.exec(window.location.pathname);
  return match ? match[1] : null;
}

function readIsAdminFromPath(): boolean {
  if (typeof window === 'undefined') return false;
  return ADMIN_ROUTE_RE.test(window.location.pathname);
}

function readClientRouteFromPath(): { active: boolean; tab: 'login' | 'register' } {
  if (typeof window === 'undefined') return { active: false, tab: 'register' };
  const match = CLIENT_ROUTE_RE.exec(window.location.pathname);
  if (!match) return { active: false, tab: 'register' };
  return {
    active: true,
    tab: match[1] === 'login' ? 'login' : 'register',
  };
}

function readLegalRouteFromPath(): 'privacy' | 'terms' | null {
  if (typeof window === 'undefined') return null;
  if (PRIVACY_ROUTE_RE.test(window.location.pathname)) return 'privacy';
  if (TERMS_ROUTE_RE.test(window.location.pathname)) return 'terms';
  return null;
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
  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(() =>
    readIsAdminFromPath()
  );
  const [isClientRoute, setIsClientRoute] = useState<boolean>(
    () => readClientRouteFromPath().active
  );
  const [clientAuthTab, setClientAuthTab] = useState<'login' | 'register'>(
    () => readClientRouteFromPath().tab
  );
  const [legalPage, setLegalPage] = useState<'privacy' | 'terms' | null>(() =>
    readLegalRouteFromPath()
  );
  // Client Bearer token stored strictly in React memory state (never localStorage/sessionStorage)
  const [clientToken, setClientToken] = useState<string | null>(null);
  const [clientProfile, setClientProfile] = useState<ClientProfile | null>(null);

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
    const onPopState = () => {
      setViewerBatchId(readBatchIdFromPath());
      setIsAdminRoute(readIsAdminFromPath());
      const clientState = readClientRouteFromPath();
      setIsClientRoute(clientState.active);
      setClientAuthTab(clientState.tab);
      setLegalPage(readLegalRouteFromPath());
    };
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

  const handleOpenClientPortal = (tab: 'login' | 'register' = 'register') => {
    window.history.pushState({}, '', tab === 'login' ? '/login' : '/client');
    setViewerBatchId(null);
    setIsAdminRoute(false);
    setLegalPage(null);
    setClientAuthTab(tab);
    setIsClientRoute(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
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
    setIsAdminRoute(false);
    setIsClientRoute(false);
    setLegalPage(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenAdmin = () => {
    window.history.pushState({}, '', '/admin');
    setViewerBatchId(null);
    setIsClientRoute(false);
    setLegalPage(null);
    setIsAdminRoute(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenLegal = (page: 'privacy' | 'terms') => {
    window.history.pushState({}, '', page === 'privacy' ? '/privacy' : '/terms');
    setViewerBatchId(null);
    setIsAdminRoute(false);
    setIsClientRoute(false);
    setLegalPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleClientUploadJump = () => {
    window.history.pushState({}, '', '/');
    setViewerBatchId(null);
    setIsAdminRoute(false);
    setIsClientRoute(false);
    setLegalPage(null);
    window.setTimeout(() => {
      scrollToSection('contact');
    }, 60);
  };

  const isSubPage = Boolean(viewerBatchId) || isAdminRoute || isClientRoute || Boolean(legalPage);

  return (
    <div className="min-h-screen flex flex-col bg-[#F3F6FA] text-slate-900">
      {!isSubPage && <LogoSplash lang={lang} />}
      <Header
        lang={lang}
        isSubPage={isSubPage}
        clientProfile={clientProfile}
        onOpenClientPortal={handleOpenClientPortal}
      />
      <main className="flex-1">
        {isAdminRoute ? (
          <AdminPortal
            lang={lang}
            onToggleLang={setLang}
            onBackHome={handleBackHome}
          />
        ) : isClientRoute ? (
          <ClientPortal
            lang={lang}
            clientToken={clientToken}
            clientProfile={clientProfile}
            initialTab={clientAuthTab}
            onAuthSuccess={(token, profile) => {
              setClientToken(token);
              setClientProfile(profile);
            }}
            onLogout={() => {
              setClientToken(null);
              setClientProfile(null);
            }}
            onBackHome={handleBackHome}
            onStartUpload={handleClientUploadJump}
            onToggleLang={setLang}
          />
        ) : legalPage ? (
          <LegalPages
            page={legalPage}
            lang={lang}
            onToggleLang={setLang}
            onBackHome={handleBackHome}
            onSwitchPage={handleOpenLegal}
          />
        ) : viewerBatchId ? (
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
            <ServicePostersGallery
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
            <ReviewsSection lang={lang} />
            <ContactSection
              lang={lang}
              selectedServiceId={formServiceId}
              onSelectServiceId={setFormServiceId}
              clientToken={clientToken}
              clientProfile={clientProfile}
              onOpenClientPortal={handleOpenClientPortal}
              onOpenPrivacy={() => handleOpenLegal('privacy')}
              onOpenTerms={() => handleOpenLegal('terms')}
            />
          </>
        )}
      </main>
      <Footer
        lang={lang}
        onOpenAdmin={handleOpenAdmin}
        onOpenPrivacy={() => handleOpenLegal('privacy')}
        onOpenTerms={() => handleOpenLegal('terms')}
      />
      <OfflineIndicator lang={lang} />
    </div>
  );
}
