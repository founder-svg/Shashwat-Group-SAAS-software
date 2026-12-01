import { SHASHWAT_WOODS_LOGO, SHASHWAT_ASHAPURA_WOODS_LOGO } from './firmLogos';

export const FIRMS = {
  SHASHWAT_WOODS: {
    id: 'shashwat_woods',
    name: 'Shashwat Woods',
    shortName: 'SW',
    tagline: 'Specialized Timber, Sawn Wood & Log Solutions',
    logo: SHASHWAT_WOODS_LOGO,
    themeColor: 'emerald',
    badgeColor: 'bg-emerald-600 text-white',
    accentBorder: 'border-emerald-500',
    description: 'Dedicated exclusively to commercial timber supply, sawn wood planks, teak, pine, and wholesale round logs.'
  },
  SHASHWAT_ASHAPURA_WOODS: {
    id: 'shashwat_ashapura_woods',
    name: 'Shashwat Ashapura Woods',
    shortName: 'SAW',
    tagline: 'Engineered Plywoods, Flush Doors, Architectural Panels & Timber',
    motto: '|| नीति शतकम् ||',
    logo: SHASHWAT_ASHAPURA_WOODS_LOGO,
    themeColor: 'amber',
    badgeColor: 'bg-amber-800 text-amber-100',
    accentBorder: 'border-amber-700',
    description: 'Specializing in commercial & marine plywoods (BWP/BWR/MR), flush doors, blockboards, and industrial wood sizing.'
  }
};

export const EMPLOYEE_ROLES = [
  'Worker / Data Entry Operator',
  'Inventory & Stock Manager',
  'Billing & Accounts Operator',
  'Fleet & Vehicle Dispatcher',
  'Sales & Order Executive',
  'Operations Supervisor',
  'Administrator (HQ)',
  'Boss / Owner (Manan Sir)'
];

export const OFFICIAL_APPROVER_EMAILS = [
  {
    id: 'manan',
    label: 'Manan Sir (Boss - Primary)',
    email: 'manan@shashwatashapurawoods.com'
  },
  {
    id: 'info',
    label: 'Shashwat Ashapura HQ Info',
    email: 'info@shashwatashapurawoods.com'
  }
];
