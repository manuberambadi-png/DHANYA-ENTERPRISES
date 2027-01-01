import {
  Award,
  Baby,
  BadgePercent,
  Banknote,
  BookOpenCheck,
  Briefcase,
  Building2,
  Bus,
  Calculator,
  Car,
  CarFront,
  Coins,
  CreditCard,
  FileBadge2,
  FileCheck2,
  Files,
  FileSpreadsheet,
  FileText,
  Fingerprint,
  FolderOpen,
  Gauge,
  Globe2,
  GraduationCap,
  HardHat,
  HeartHandshake,
  HeartPulse,
  Home,
  Hotel,
  IdCard,
  Landmark,
  Laptop,
  LayoutGrid,
  Link2,
  MapPinned,
  Plane,
  ReceiptIndianRupee,
  Route,
  Scissors,
  Search,
  Shield,
  ShieldCheck,
  ShieldPlus,
  ShoppingBag,
  Sprout,
  Stamp,
  TrainFront,
  Truck,
  UserCheck,
  Utensils,
  Vote,
  Wallet,
} from 'lucide-react';
import { CategoryId } from '../data/servicesData';

interface ServiceIconProps {
  serviceId: string;
  className?: string;
}

export function ServiceIcon({ serviceId, className = 'w-5 h-5' }: ServiceIconProps) {
  const props = { className, 'aria-hidden': true as const };

  switch (serviceId) {
    case 'ration-print':
      return <FileBadge2 {...props} />;
    case 'voter-print':
      return <IdCard {...props} />;
    case 'aadhaar-pan-find':
      return <Search {...props} />;
    case 'birth-cert':
      return <Baby {...props} />;
    case 'death-cert':
      return <FileText {...props} />;
    case 'cibil-score':
      return <ReceiptIndianRupee {...props} />;
    case 'rtc-print':
      return <MapPinned {...props} />;
    case 'ec-print':
      return <FileCheck2 {...props} />;
    case 'mr-print':
      return <FileSpreadsheet {...props} />;
    case 'abha-card':
      return <HeartPulse {...props} />;
    case 'msme':
      return <Building2 {...props} />;
    case 'gst-registration':
      return <ReceiptIndianRupee {...props} />;
    case 'itr-filing':
      return <Calculator {...props} />;
    case 'eshram':
      return <HardHat {...props} />;
    case 'epfo':
      return <FileSpreadsheet {...props} />;
    case 'fssai':
      return <Utensils {...props} />;
    case 'pan':
      return <CreditCard {...props} />;
    case 'voter':
      return <Vote {...props} />;
    case 'aadhaar':
      return <Fingerprint {...props} />;
    case 'ayushman':
      return <HeartPulse {...props} />;
    case 'jeevana-pramana':
      return <UserCheck {...props} />;
    case 'npci':
      return <Landmark {...props} />;
    case 'passport':
      return <BookOpenCheck {...props} />;
    case 'pmkisan':
      return <Sprout {...props} />;
    case 'schemes':
      return <Files {...props} />;
    case 'all-online':
      return <Laptop {...props} />;
    case 'ssp-mobile':
      return <GraduationCap {...props} />;
    case 'caste-income-res':
      return <FileText {...props} />;
    case 'marriage':
      return <HeartHandshake {...props} />;
    case 'senior-citizen':
      return <Award {...props} />;
    case 'tailoring':
      return <Scissors {...props} />;
    case 'doc-copies':
      return <FolderOpen {...props} />;
    case 'rtc-ec':
      return <MapPinned {...props} />;
    case 'estamp':
      return <Stamp {...props} />;
    case 'ration':
      return <ShoppingBag {...props} />;
    case 'aeps':
      return <Wallet {...props} />;
    case 'vehicle-insurance':
      return <Car {...props} />;
    case 'health-insurance':
      return <ShieldPlus {...props} />;
    case 'general-insurance':
      return <Shield {...props} />;
    case 'gold-loan':
      return <Coins {...props} />;
    case 'personal-loan':
      return <Banknote {...props} />;
    case 'home-loan':
      return <Home {...props} />;
    case 'business-loan':
      return <Briefcase {...props} />;
    case 'vehicle-loan':
      return <Truck {...props} />;
    case 'credit-card':
      return <CreditCard {...props} />;
    case 'bajaj-emi':
      return <BadgePercent {...props} />;
    case 'bus-ticket':
      return <Bus {...props} />;
    case 'train-ticket':
      return <TrainFront {...props} />;
    case 'flight-ticket':
      return <Plane {...props} />;
    case 'hotel-booking':
      return <Hotel {...props} />;
    case 'cab-booking':
      return <CarFront {...props} />;
    case 'visa-service':
      return <Globe2 {...props} />;
    case 'permit-tax':
      return <Route {...props} />;
    case 'police-verification':
      return <ShieldCheck {...props} />;
    case 'aadhaar-pan-link':
      return <Link2 {...props} />;
    case 'sslc-marks':
      return <Award {...props} />;
    case 'cibil-score':
      return <Gauge {...props} />;
    case 'mr-extract':
      return <FileCheck2 {...props} />;
    default:
      return <FileText {...props} />;
  }
}

export function CategoryIcon({
  categoryId,
  className = 'w-4 h-4',
}: {
  categoryId: CategoryId;
  className?: string;
}) {
  const props = { className, 'aria-hidden': true as const };

  switch (categoryId) {
    case 'gov':
      return <Building2 {...props} />;
    case 'certificates':
      return <FileText {...props} />;
    case 'banking':
      return <Landmark {...props} />;
    case 'insurance':
      return <ShieldCheck {...props} />;
    case 'travel':
      return <Plane {...props} />;
    case 'all':
    default:
      return <LayoutGrid {...props} />;
  }
}
