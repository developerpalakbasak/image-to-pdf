import Constants from 'expo-constants';

export const APP_INFO = {
  name: 'Image to PDF',
  tagline: 'Convert Images & Merge PDFs Offline',
  company: 'Thetasofts',
  website: 'https://www.thetasofts.com/',
  websiteLabel: 'www.thetasofts.com',
  version: Constants.expoConfig?.version ?? '1.0.0',
  copyrightYear: 2026,
} as const;
