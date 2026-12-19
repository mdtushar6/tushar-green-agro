import {
  addDays,
  daysBetween,
  formatDateLocalized,
  todayDhaka,
  toBengaliDigits,
} from './farmCalculators';
import type {
  AnimalRecord,
  FarmStateSnapshot,
  VaccinationRecord,
  VetApprovalStatus,
} from './farmTypes';

export type AgeUnit = 'days' | 'months' | 'years';

export interface VaccineScheduleDef {
  vaccineId: string;
  speciesId: string;
  vaccineNameBn: string;
  vaccineNameEn: string;
  diseaseNameBn: string;
  diseaseNameEn: string;
  eligibleAgeDays: number;
  maternalVaccinatedDelayDays: number;
  doseCount: number;
  boosterIntervalDays: number;
  revaccinationIntervalDays: number;
  reasonBn: string;
  reasonEn: string;
  precautionsBn: string;
  seasonalMonths: number[];
  seasonalGroupCode?: string;
  postPurchaseDelayDays: number;
  approvalStatus: VetApprovalStatus;
  sourceAttribution: string;
  govtPriceBdt?: number;
  dosesPerVial?: number;
  dosageRouteBn?: string;
}

export interface VetReferenceChartItem {
  id: string;
  speciesGroup: 'goat_sheep' | 'cattle_buffalo' | 'poultry_birds';
  vaccineNameBn: string;
  vaccineNameEn: string;
  ageRuleBn: string;
  boosterAndRepeatBn: string;
  dosageAndRouteBn: string;
  govtPriceBdt: number;
  approvalStatus: VetApprovalStatus;
  sourceAttribution: string;
  conflictNoteBn?: string;
}

export const VACCINE_CATALOG: VaccineScheduleDef[] = [
  // GOAT
  {
    vaccineId: 'VAC-GT-PPR',
    speciesId: 'goat',
    vaccineNameBn: 'PPR টিকা',
    vaccineNameEn: 'PPR Vaccine',
    diseaseNameBn: 'পিপিআর (ছাগলের মহামারি)',
    diseaseNameEn: 'Peste des Petits Ruminants',
    eligibleAgeDays: 90,
    maternalVaccinatedDelayDays: 120,
    doseCount: 1,
    boosterIntervalDays: 0,
    revaccinationIntervalDays: 365,
    reasonBn: 'পিপিআর বা ছাগলের মারাত্মক মহামারি (জ্বর, পাতলা পায়খানা, মুখের ঘা ও উচ্চ মৃত্যুহার) থেকে সুরক্ষা দেয়।',
    reasonEn: 'Protects against deadly PPR viral plague causing fever, diarrhea, and high mortality.',
    precautionsBn: 'কোল্ড-চেইন (২–৮° সে.) বজায় রাখুন। কৃমিনাশক দেওয়ার ৭–১৪ দিন পর সুস্থ ছাগলকে দিন।',
    seasonalMonths: [],
    postPurchaseDelayDays: 7,
    approvalStatus: 'verified_schedule',
    sourceAttribution: 'Kurigram DLS / Govt Veterinary Schedule',
    govtPriceBdt: 50,
    dosesPerVial: 100,
    dosageRouteBn: '১ মিলি চামড়ার নিচে (৪ মাস বা তদূর্ধ্ব / ভেট পরামর্শে ৩ মাস)',
  },
  {
    vaccineId: 'VAC-GT-POX',
    speciesId: 'goat',
    vaccineNameBn: 'গোট পক্স টিকা',
    vaccineNameEn: 'Goat Pox Vaccine',
    diseaseNameBn: 'ছাগলের বসন্ত',
    diseaseNameEn: 'Goat Pox',
    eligibleAgeDays: 90,
    maternalVaccinatedDelayDays: 120,
    doseCount: 2,
    boosterIntervalDays: 28,
    revaccinationIntervalDays: 365,
    reasonBn: 'ছাগলের বসন্ত রোগে চামড়ার গুটি, জ্বর, শ্বাসকষ্ট ও ওজন হ্রাস প্রতিরোধ করে।',
    reasonEn: 'Prevents goat pox skin lesions, fever, respiratory distress, and weight loss.',
    precautionsBn: 'পোস্টার ও ভিডিও ভেদে (১ম/২য় মাস বনাম ৩–৪ মাস) পার্থক্য রয়েছে — পশুচিকিৎসকের পরামর্শ নিন।',
    seasonalMonths: [],
    postPurchaseDelayDays: 14,
    approvalStatus: 'vet_review_required',
    sourceAttribution: 'Black Bengal Goat Farm / Video Reference (৳55, 1m+2m+6m variant)',
    govtPriceBdt: 55,
    dosesPerVial: 100,
    dosageRouteBn: '১ মিলি চামড়ার নিচে · বুস্টার ৩–৪ সপ্তাহ পর',
  },
  {
    vaccineId: 'VAC-GT-FMD',
    speciesId: 'goat',
    vaccineNameBn: 'FMD (ক্ষুরারোগ) টিকা',
    vaccineNameEn: 'FMD Vaccine',
    diseaseNameBn: 'ক্ষুরারোগ',
    diseaseNameEn: 'Foot and Mouth Disease',
    eligibleAgeDays: 120,
    maternalVaccinatedDelayDays: 120,
    doseCount: 2,
    boosterIntervalDays: 30,
    revaccinationIntervalDays: 180,
    reasonBn: 'মুখ ও খুরার ঘা, খোঁড়া হওয়া, খাওয়া কমে যাওয়া এবং ক্ষুরারোগের সংক্রমণ প্রতিরোধ করে।',
    reasonEn: 'Prevents mouth and hoof blisters, lameness, appetite loss, and FMD outbreaks.',
    precautionsBn: 'প্রথম ডোজের ২১–৩০ দিনে বুস্টার এবং প্রতি ৪–৬ মাসে পুনরাবৃত্তি (ভেট অনুমোদিত)।',
    seasonalMonths: [3, 9],
    seasonalGroupCode: 'SEASONAL-FMD',
    postPurchaseDelayDays: 21,
    approvalStatus: 'verified_schedule',
    sourceAttribution: 'Kurigram DLS & Livestock Chart',
    govtPriceBdt: 96,
    dosesPerVial: 30,
    dosageRouteBn: '২–৩ মিলি চামড়ার নিচে (মনোভ্যালেন্ট ৳৯৬ / ট্রাইভ্যালেন্ট ৳১৬০)',
  },
  {
    vaccineId: 'VAC-GT-CDT',
    speciesId: 'goat',
    vaccineNameBn: 'CD/T (এন্টেরোটক্সিমিয়া ও টিটেনাস) টিকা',
    vaccineNameEn: 'CD/T (Enterotoxemia & Tetanus)',
    diseaseNameBn: 'এন্টেরোটক্সিমিয়া ও ধনুষ্টংকার',
    diseaseNameEn: 'Clostridium perfringens C & D + Tetanus',
    eligibleAgeDays: 30,
    maternalVaccinatedDelayDays: 60,
    doseCount: 2,
    boosterIntervalDays: 30,
    revaccinationIntervalDays: 180,
    reasonBn: 'হঠাৎ পেট ফোলা (Pulpy Kidney) ও টিটেনাস প্রতিরোধে বাচ্চা ছাগলের সুরক্ষা দেয়।',
    reasonEn: 'Protects goats from enterotoxemia and tetanus.',
    precautionsBn: 'ঝুঁকিপূর্ণ এলাকায় বা খামারির চার্ট অনুযায়ী — পশুচিকিৎসকের পরামর্শে ডোজ নিশ্চিত করুন।',
    seasonalMonths: [],
    postPurchaseDelayDays: 10,
    approvalStatus: 'vet_review_required',
    sourceAttribution: 'Krishi School Online & Black Bengal Goat Chart',
    govtPriceBdt: 80,
    dosesPerVial: 50,
    dosageRouteBn: '১ম ডোজ ১–৩ মাস, বুস্টার ২১–৩০ দিন পর, ৬–১২ মাস পরপর পুনরাবৃত্তি',
  },
  {
    vaccineId: 'VAC-GT-RABIES',
    speciesId: 'goat',
    vaccineNameBn: 'জলাতঙ্ক (Rabies) টিকা',
    vaccineNameEn: 'Rabies Vaccine',
    diseaseNameBn: 'জলাতঙ্ক',
    diseaseNameEn: 'Rabies',
    eligibleAgeDays: 150,
    maternalVaccinatedDelayDays: 150,
    doseCount: 1,
    boosterIntervalDays: 0,
    revaccinationIntervalDays: 365,
    reasonBn: 'ঝুঁকিপূর্ণ এলাকায় পাগলা কুকুর বা শিয়ালের কামড়জনিত জলাতঙ্ক থেকে সুরক্ষা দেয়।',
    reasonEn: 'Protects against rabies in endemic areas or after exposure risk.',
    precautionsBn: 'DLS মূল্যতালিকা অনুযায়ী কুকুর কামড়ানোর পূর্বে ৩ মাস বা তদূর্ধ্ব বয়সে প্রয়োগযোগ্য।',
    seasonalMonths: [],
    postPurchaseDelayDays: 14,
    approvalStatus: 'vet_review_required',
    sourceAttribution: 'Kurigram DLS Poster & Krishi School Online',
    govtPriceBdt: 25,
    dosesPerVial: 10,
    dosageRouteBn: '৩ মিলি মাংসে',
  },

  // CATTLE
  {
    vaccineId: 'VAC-CT-FMD',
    speciesId: 'cattle',
    vaccineNameBn: 'FMD (ক্ষুরারোগ) টিকা',
    vaccineNameEn: 'FMD Vaccine',
    diseaseNameBn: 'ক্ষুরারোগ',
    diseaseNameEn: 'Foot and Mouth Disease',
    eligibleAgeDays: 120,
    maternalVaccinatedDelayDays: 120,
    doseCount: 2,
    boosterIntervalDays: 21,
    revaccinationIntervalDays: 180,
    reasonBn: 'গরুর ক্ষুরারোগ, দুধ কমে যাওয়া, মুখ-খুরার ক্ষত ও বাছুরের মৃত্যুঝুঁকি কমায়।',
    reasonEn: 'Protects cattle against FMD, sudden milk drop, oral/hoof lesions, and calf mortality.',
    precautionsBn: 'কোল্ড-চেইন ২–৮° সে. বজায় রাখুন। ৪ মাস বয়সে প্রথম ডোজ + ২১ দিন পর জীবনে একবার বুস্টার + প্রতি ৬ মাসে পুনরাবৃত্তি।',
    seasonalMonths: [3, 9],
    seasonalGroupCode: 'SEASONAL-FMD',
    postPurchaseDelayDays: 21,
    approvalStatus: 'verified_schedule',
    sourceAttribution: 'Kurigram DLS Poster & Krishi Katha Cattle Chart',
    govtPriceBdt: 160,
    dosesPerVial: 30,
    dosageRouteBn: '৬ মিলি চামড়ার নিচে (ট্রাইভ্যালেন্ট ৳১৬০ / বাইভ্যালেন্ট ৳৯৬)',
  },
  {
    vaccineId: 'VAC-CT-HS',
    speciesId: 'cattle',
    vaccineNameBn: 'গলাফুলা (HS) টিকা',
    vaccineNameEn: 'Haemorrhagic Septicaemia Vaccine',
    diseaseNameBn: 'গলাফুলা',
    diseaseNameEn: 'Haemorrhagic Septicaemia',
    eligibleAgeDays: 180,
    maternalVaccinatedDelayDays: 180,
    doseCount: 1,
    boosterIntervalDays: 0,
    revaccinationIntervalDays: 365,
    reasonBn: 'গলা ফুলে শ্বাসকষ্ট ও হঠাৎ মৃত্যুর মারাত্মক গলাফুলা রোগ প্রতিরোধ করে।',
    reasonEn: 'Prevents haemorrhagic septicaemia causing throat swelling and rapid death.',
    precautionsBn: '৬ মাস বয়স হতে বছরে ১ বার। ভেটেরিনারি অনুমোদিত ডোজ মেনে চলুন।',
    seasonalMonths: [4],
    seasonalGroupCode: 'SEASONAL-HS',
    postPurchaseDelayDays: 7,
    approvalStatus: 'verified_schedule',
    sourceAttribution: 'Kurigram DLS Poster & Krishi Katha Chart',
    govtPriceBdt: 30,
    dosesPerVial: 50,
    dosageRouteBn: '২ মিলি চামড়ার নিচে (৬ মাস বা তদূর্ধ্ব)',
  },
  {
    vaccineId: 'VAC-CT-BQ',
    speciesId: 'cattle',
    vaccineNameBn: 'বাদলা (Black Quarter) টিকা',
    vaccineNameEn: 'Black Quarter Vaccine',
    diseaseNameBn: 'বাদলা রোগ',
    diseaseNameEn: 'Black Quarter',
    eligibleAgeDays: 180,
    maternalVaccinatedDelayDays: 180,
    doseCount: 1,
    boosterIntervalDays: 0,
    revaccinationIntervalDays: 180,
    reasonBn: 'বর্ষাকালে মাংসপেশি ফুলে ওঠা ও তীব্র বাদলা রোগ থেকে দ্রুত মৃত্যু রোধ করে।',
    reasonEn: 'Prevents acute fatal black quarter muscle swelling common before/during monsoon.',
    precautionsBn: '৩–৬ মাস হতে ২ বছর বয়স পর্যন্ত ৬ মাস পরপর (বছরে ২ বার)।',
    seasonalMonths: [4, 10],
    seasonalGroupCode: 'SEASONAL-BQ',
    postPurchaseDelayDays: 14,
    approvalStatus: 'verified_schedule',
    sourceAttribution: 'Kurigram DLS (৳30, 3m+) & Krishi Katha (6m+, 2/yr up to 2y)',
    govtPriceBdt: 30,
    dosesPerVial: 50,
    dosageRouteBn: '৫ মিলি চামড়ার নিচে',
  },
  {
    vaccineId: 'VAC-CT-ANTHRAX',
    speciesId: 'cattle',
    vaccineNameBn: 'তড়কা (Anthrax) টিকা',
    vaccineNameEn: 'Anthrax Spore Vaccine',
    diseaseNameBn: 'তড়কা রোগ',
    diseaseNameEn: 'Anthrax',
    eligibleAgeDays: 180,
    maternalVaccinatedDelayDays: 180,
    doseCount: 1,
    boosterIntervalDays: 0,
    revaccinationIntervalDays: 365,
    reasonBn: 'হঠাৎ প্রাণঘাতী তড়কা রোগ থেকে গরু ও খামারের মানুষদের সুরক্ষা দেয়।',
    reasonEn: 'Prevents sudden fatal anthrax outbreaks and protects both herd and handlers.',
    precautionsBn: 'DLS পোস্টারে ২ বছর+ এবং কৃষি কথা চার্টে ৪ মাস+ উল্লেখ আছে — স্থানীয় ভেট সার্জনের পরামর্শে বয়স নিশ্চিত করুন।',
    seasonalMonths: [5],
    seasonalGroupCode: 'SEASONAL-ANTHRAX',
    postPurchaseDelayDays: 28,
    approvalStatus: 'vet_review_required',
    sourceAttribution: 'Kurigram DLS (৳50, 2y+) vs Krishi Katha (4m+)',
    govtPriceBdt: 50,
    dosesPerVial: 100,
    dosageRouteBn: '১ মিলি চামড়ার নিচে',
  },
  {
    vaccineId: 'VAC-CT-LSD',
    speciesId: 'cattle',
    vaccineNameBn: 'লাম্পি স্কিন ডিজিজ (LSD) টিকা',
    vaccineNameEn: 'Lumpy Skin Disease Vaccine',
    diseaseNameBn: 'লাম্পি স্কিন ডিজিজ',
    diseaseNameEn: 'Lumpy Skin Disease',
    eligibleAgeDays: 120,
    maternalVaccinatedDelayDays: 120,
    doseCount: 1,
    boosterIntervalDays: 0,
    revaccinationIntervalDays: 365,
    reasonBn: 'গরুর চামড়ায় গুটি, তীব্র জ্বর ও শরীর শুকিয়ে যাওয়া প্রতিরোধ করে।',
    reasonEn: 'Prevents lumpy skin disease nodules, fever, and productivity loss.',
    precautionsBn: '৪ মাস বয়স হতে বছরে ১ বার ভেটেরিনারি পরামর্শ অনুযায়ী।',
    seasonalMonths: [3],
    seasonalGroupCode: 'SEASONAL-LSD',
    postPurchaseDelayDays: 14,
    approvalStatus: 'verified_schedule',
    sourceAttribution: 'Krishi Katha Cattle Vaccination Timeline',
    govtPriceBdt: 120,
    dosesPerVial: 50,
    dosageRouteBn: 'চামড়ার নিচে (ভেটেরিনারি নির্দেশমতো)',
  },

  // BUFFALO
  {
    vaccineId: 'VAC-BF-FMD',
    speciesId: 'buffalo',
    vaccineNameBn: 'FMD (ক্ষুরারোগ) টিকা',
    vaccineNameEn: 'FMD Vaccine',
    diseaseNameBn: 'ক্ষুরারোগ',
    diseaseNameEn: 'Foot and Mouth Disease',
    eligibleAgeDays: 120,
    maternalVaccinatedDelayDays: 120,
    doseCount: 2,
    boosterIntervalDays: 21,
    revaccinationIntervalDays: 180,
    reasonBn: 'মহিষের ক্ষুরারোগ, দুধ ও কর্মক্ষমতা হ্রাস প্রতিরোধ করে।',
    reasonEn: 'Protects buffalo from FMD, milk reduction, and hoof/mouth sores.',
    precautionsBn: 'ভেটেরিনারি তত্ত্বাবধানে ৬ মাস পরপর দিন।',
    seasonalMonths: [3, 9],
    seasonalGroupCode: 'SEASONAL-FMD',
    postPurchaseDelayDays: 21,
    approvalStatus: 'verified_schedule',
    sourceAttribution: 'Kurigram DLS Livestock Schedule',
    govtPriceBdt: 160,
    dosesPerVial: 30,
    dosageRouteBn: '৬ মিলি চামড়ার নিচে',
  },
  {
    vaccineId: 'VAC-BF-HS',
    speciesId: 'buffalo',
    vaccineNameBn: 'গলাফুলা (HS) টিকা',
    vaccineNameEn: 'HS Vaccine',
    diseaseNameBn: 'গলাফুলা',
    diseaseNameEn: 'Haemorrhagic Septicaemia',
    eligibleAgeDays: 180,
    maternalVaccinatedDelayDays: 180,
    doseCount: 1,
    boosterIntervalDays: 0,
    revaccinationIntervalDays: 365,
    reasonBn: 'মহিষে অত্যন্ত ঝুঁকিপূর্ণ বর্ষাকালীন গলাফুলা রোগ প্রতিরোধ করে।',
    reasonEn: 'Protects buffalo against high-risk haemorrhagic septicaemia.',
    precautionsBn: 'বর্ষার পূর্বে টিকা নিশ্চিত করুন।',
    seasonalMonths: [4],
    seasonalGroupCode: 'SEASONAL-HS',
    postPurchaseDelayDays: 7,
    approvalStatus: 'verified_schedule',
    sourceAttribution: 'Kurigram DLS Livestock Schedule',
    govtPriceBdt: 30,
    dosesPerVial: 50,
    dosageRouteBn: '২ মিলি চামড়ার নিচে',
  },

  // SHEEP
  {
    vaccineId: 'VAC-SH-PPR',
    speciesId: 'sheep',
    vaccineNameBn: 'PPR টিকা',
    vaccineNameEn: 'PPR Vaccine',
    diseaseNameBn: 'পিপিআর',
    diseaseNameEn: 'Peste des Petits Ruminants',
    eligibleAgeDays: 90,
    maternalVaccinatedDelayDays: 120,
    doseCount: 1,
    boosterIntervalDays: 0,
    revaccinationIntervalDays: 365,
    reasonBn: 'ভেড়ার প্রাণঘাতী পিপিআর ভাইরাসজনিত মহামারি প্রতিরোধ করে।',
    reasonEn: 'Protects sheep from fatal PPR viral infection.',
    precautionsBn: 'ভেট তত্ত্বাবধানে কোল্ড-চেইন রক্ষা করুন।',
    seasonalMonths: [],
    postPurchaseDelayDays: 7,
    approvalStatus: 'verified_schedule',
    sourceAttribution: 'Kurigram DLS Schedule',
    govtPriceBdt: 50,
    dosesPerVial: 100,
    dosageRouteBn: '১ মিলি চামড়ার নিচে',
  },
  {
    vaccineId: 'VAC-SH-FMD',
    speciesId: 'sheep',
    vaccineNameBn: 'FMD (ক্ষুরারোগ) টিকা',
    vaccineNameEn: 'FMD Vaccine',
    diseaseNameBn: 'ক্ষুরারোগ',
    diseaseNameEn: 'Foot and Mouth Disease',
    eligibleAgeDays: 120,
    maternalVaccinatedDelayDays: 120,
    doseCount: 2,
    boosterIntervalDays: 21,
    revaccinationIntervalDays: 180,
    reasonBn: 'ভেড়ার মুখ ও খুরার ঘা এবং ক্ষুরারোগের সংক্রমণ রোধ করে।',
    reasonEn: 'Prevents foot and mouth disease lesions and spread in sheep.',
    precautionsBn: 'ভেট অনুমোদিত ডোজে প্রতি ৬ মাসে দিন।',
    seasonalMonths: [3, 9],
    seasonalGroupCode: 'SEASONAL-FMD',
    postPurchaseDelayDays: 21,
    approvalStatus: 'verified_schedule',
    sourceAttribution: 'Kurigram DLS Schedule',
    govtPriceBdt: 96,
    dosesPerVial: 30,
    dosageRouteBn: '২–৩ মিলি চামড়ার নিচে',
  },

  // POULTRY / CHICKEN
  {
    vaccineId: 'VAC-CK-BCRDV',
    speciesId: 'chicken',
    vaccineNameBn: 'BCRDV (বাচ্চা রানীক্ষেত) টিকা',
    vaccineNameEn: 'Newcastle Disease (BCRDV)',
    diseaseNameBn: 'রানীক্ষেত',
    diseaseNameEn: 'Newcastle Disease',
    eligibleAgeDays: 5,
    maternalVaccinatedDelayDays: 7,
    doseCount: 2,
    boosterIntervalDays: 15,
    revaccinationIntervalDays: 0,
    reasonBn: 'বাচ্চা মুরগির মারাত্মক রানীক্ষেত রোগ ও আকস্মিক মৃত্যু প্রতিরোধ করে।',
    reasonEn: 'Protects chicks from deadly Newcastle disease.',
    precautionsBn: '৬ মিলি ডিস্টিল্ড ওয়াটারে গুলিয়ে ১ চোখে ১ ফোঁটা (৫–৭ দিন ও ২১তম দিন)।',
    seasonalMonths: [],
    postPurchaseDelayDays: 5,
    approvalStatus: 'verified_schedule',
    sourceAttribution: 'Kurigram DLS Poultry Price & Dosage Chart',
    govtPriceBdt: 15,
    dosesPerVial: 100,
    dosageRouteBn: '১ চোখে ১ ফোঁটা',
  },
  {
    vaccineId: 'VAC-CK-RDV',
    speciesId: 'chicken',
    vaccineNameBn: 'RDV (বড় মুরগির রানীক্ষেত) টিকা',
    vaccineNameEn: 'RDV (Adult Newcastle Disease)',
    diseaseNameBn: 'রানীক্ষেত',
    diseaseNameEn: 'Newcastle Disease (Adult)',
    eligibleAgeDays: 60,
    maternalVaccinatedDelayDays: 60,
    doseCount: 1,
    boosterIntervalDays: 0,
    revaccinationIntervalDays: 180,
    reasonBn: '৬০+ দিন বয়সী মুরগির দীর্ঘমেয়াদি রানীক্ষেত প্রতিরোধ করে।',
    reasonEn: 'Protects growing/adult chickens against Newcastle disease.',
    precautionsBn: '১০০ মিলি ডিস্টিল্ড ওয়াটারে গুলিয়ে ১ মিলি রানের মাংসে।',
    seasonalMonths: [],
    postPurchaseDelayDays: 7,
    approvalStatus: 'verified_schedule',
    sourceAttribution: 'Kurigram DLS Poultry Chart',
    govtPriceBdt: 15,
    dosesPerVial: 100,
    dosageRouteBn: '১ মিলি রানের মাংসে',
  },
  {
    vaccineId: 'VAC-CK-GUMBORO',
    speciesId: 'chicken',
    vaccineNameBn: 'গামবোরো (IBD) টিকা',
    vaccineNameEn: 'Gumboro (IBD) Vaccine',
    diseaseNameBn: 'গামবোরো',
    diseaseNameEn: 'Infectious Bursal Disease',
    eligibleAgeDays: 14,
    maternalVaccinatedDelayDays: 14,
    doseCount: 2,
    boosterIntervalDays: 7,
    revaccinationIntervalDays: 0,
    reasonBn: 'মুরগির রোগপ্রতিরোধ ক্ষমতা ধ্বংসকারী গামবোরো রোগ প্রতিরোধ করে।',
    reasonEn: 'Prevents Gumboro disease that damages immunity in young poultry.',
    precautionsBn: '৫০ মিলি ডাইলুয়েন্টের সাথে গুলিয়ে ১ ফোঁটা চোখে।',
    seasonalMonths: [],
    postPurchaseDelayDays: 10,
    approvalStatus: 'verified_schedule',
    sourceAttribution: 'Kurigram DLS Poultry Chart',
    govtPriceBdt: 200,
    dosesPerVial: 1000,
    dosageRouteBn: '১ ফোঁটা চোখে',
  },
  {
    vaccineId: 'VAC-CK-FOWLPOX',
    speciesId: 'chicken',
    vaccineNameBn: 'ফাউল পক্স (মুরগির বসন্ত) টিকা',
    vaccineNameEn: 'Fowl Pox Vaccine',
    diseaseNameBn: 'মুরগির বসন্ত',
    diseaseNameEn: 'Fowl Pox',
    eligibleAgeDays: 28,
    maternalVaccinatedDelayDays: 28,
    doseCount: 1,
    boosterIntervalDays: 0,
    revaccinationIntervalDays: 180,
    reasonBn: 'মুরগির ঝুঁটি ও পায়ে বসন্তের গুটি ওঠা প্রতিরোধ করে।',
    reasonEn: 'Prevents fowl pox skin and diphtheritic lesions.',
    precautionsBn: '৩ মিলি পানিতে গুলিয়ে ডানার নিচে ফুঁড়তে হবে (২৮তম দিন)।',
    seasonalMonths: [],
    postPurchaseDelayDays: 7,
    approvalStatus: 'verified_schedule',
    sourceAttribution: 'Kurigram DLS Poultry Chart',
    govtPriceBdt: 40,
    dosesPerVial: 100,
    dosageRouteBn: 'পাখার নিচে উইং-ওয়েব সূচ ফুঁড়ে',
  },
  {
    vaccineId: 'VAC-CK-CHOLERA',
    speciesId: 'chicken',
    vaccineNameBn: 'ফাউল কলেরা টিকা',
    vaccineNameEn: 'Fowl Cholera Vaccine',
    diseaseNameBn: 'ফাউল কলেরা',
    diseaseNameEn: 'Fowl Cholera',
    eligibleAgeDays: 75,
    maternalVaccinatedDelayDays: 75,
    doseCount: 1,
    boosterIntervalDays: 0,
    revaccinationIntervalDays: 180,
    reasonBn: 'মুরগির ব্যাকটেরিয়াজনিত ফাউল কলেরা প্রতিরোধ করে।',
    reasonEn: 'Protects older chickens from fowl cholera.',
    precautionsBn: '৭৫তম দিনে ১ মিলি চামড়ার নিচে।',
    seasonalMonths: [],
    postPurchaseDelayDays: 10,
    approvalStatus: 'verified_schedule',
    sourceAttribution: 'Kurigram DLS Poultry Chart',
    govtPriceBdt: 30,
    dosesPerVial: 100,
    dosageRouteBn: '১ মিলি চামড়ার নিচে',
  },
  {
    vaccineId: 'VAC-CK-SALMONELLA',
    speciesId: 'chicken',
    vaccineNameBn: 'সালমোনেলোসিস / ফাউল টাইফয়েড টিকা',
    vaccineNameEn: 'Fowl Typhoid / Salmonella Vaccine',
    diseaseNameBn: 'সালমোনেলোসিস',
    diseaseNameEn: 'Salmonellosis / Fowl Typhoid',
    eligibleAgeDays: 42,
    maternalVaccinatedDelayDays: 42,
    doseCount: 1,
    boosterIntervalDays: 0,
    revaccinationIntervalDays: 180,
    reasonBn: 'মুরগির ফাউল টাইফয়েড ও সাদা পাতলা পায়খানা প্রতিরোধ করে।',
    reasonEn: 'Protects growing chickens from Salmonella/Fowl Typhoid.',
    precautionsBn: '৪২তম দিনে ০.৫ মিলি চামড়ার নিচে।',
    seasonalMonths: [],
    postPurchaseDelayDays: 10,
    approvalStatus: 'verified_schedule',
    sourceAttribution: 'Kurigram DLS Poultry Chart',
    govtPriceBdt: 90,
    dosesPerVial: 100,
    dosageRouteBn: '০.৫ মিলি চামড়ার নিচে',
  },

  // DUCK
  {
    vaccineId: 'VAC-DK-PLAGUE',
    speciesId: 'duck',
    vaccineNameBn: 'ডাক প্লেগ টিকা',
    vaccineNameEn: 'Duck Plague Vaccine',
    diseaseNameBn: 'ডাক প্লেগ',
    diseaseNameEn: 'Duck Virus Enteritis',
    eligibleAgeDays: 25,
    maternalVaccinatedDelayDays: 25,
    doseCount: 2,
    boosterIntervalDays: 14,
    revaccinationIntervalDays: 180,
    reasonBn: 'হাঁসের মারাত্মক ডাক প্লেগ মহামারি ও উচ্চ মৃত্যুহার প্রতিরোধ করে।',
    reasonEn: 'Protects ducks against deadly duck plague outbreaks.',
    precautionsBn: '১০০ মিলি ডিস্টিল্ড ওয়াটারে গুলিয়ে ২৫তম দিনে ১ মিলি বুকের মাংসে।',
    seasonalMonths: [],
    postPurchaseDelayDays: 7,
    approvalStatus: 'verified_schedule',
    sourceAttribution: 'Kurigram DLS Poultry Chart',
    govtPriceBdt: 30,
    dosesPerVial: 100,
    dosageRouteBn: '১ মিলি বুকের মাংসে',
  },

  // PIGEON
  {
    vaccineId: 'VAC-PG-POX',
    speciesId: 'pigeon',
    vaccineNameBn: 'পিজিয়ন পক্স (কবুতরের বসন্ত) টিকা',
    vaccineNameEn: 'Pigeon Pox Vaccine',
    diseaseNameBn: 'বসন্ত রোগ',
    diseaseNameEn: 'Pigeon Pox',
    eligibleAgeDays: 4,
    maternalVaccinatedDelayDays: 14,
    doseCount: 1,
    boosterIntervalDays: 0,
    revaccinationIntervalDays: 180,
    reasonBn: 'কবুতর ও বাচ্চা মুরগির বসন্ত প্রতিরোধ করে।',
    reasonEn: 'Prevents pigeon pox lesions.',
    precautionsBn: '৩ মিলি পানিতে গুলিয়ে ৪ দিনে পাখার নিচে সূচ ফুঁড়ে।',
    seasonalMonths: [],
    postPurchaseDelayDays: 7,
    approvalStatus: 'verified_schedule',
    sourceAttribution: 'Kurigram DLS Poultry Chart',
    govtPriceBdt: 20,
    dosesPerVial: 100,
    dosageRouteBn: 'পাখার নিচে ফুঁড়ে',
  },
  {
    vaccineId: 'VAC-PG-PMV1',
    speciesId: 'pigeon',
    vaccineNameBn: 'কবুতর PMV-1 (টাল রোগ) টিকা',
    vaccineNameEn: 'Pigeon PMV-1 Vaccine',
    diseaseNameBn: 'প্যারামিক্সো / টাল রোগ',
    diseaseNameEn: 'Paramyxovirus',
    eligibleAgeDays: 35,
    maternalVaccinatedDelayDays: 35,
    doseCount: 1,
    boosterIntervalDays: 0,
    revaccinationIntervalDays: 180,
    reasonBn: 'কবুতরের ঘাড় বাঁকা (টাল রোগ), সবুজ পায়খানা ও প্যারালাইসিস প্রতিরোধ করে।',
    reasonEn: 'Prevents pigeon paramyxovirus (twisted neck, watery droppings, paralysis).',
    precautionsBn: 'পাখি চিকিৎসকের অনুমোদিত ডোজ ব্যবহার করুন।',
    seasonalMonths: [],
    postPurchaseDelayDays: 7,
    approvalStatus: 'vet_review_required',
    sourceAttribution: 'Avian Vet Guideline',
    govtPriceBdt: 150,
    dosesPerVial: 50,
    dosageRouteBn: '০.২–০.৫ মিলি ঘাড়ের চামড়ার নিচে',
  },
];

// Full Reference Library from all 6 Uploaded Images + Video Data for Display & Audit
export const VET_REFERENCE_LIBRARY: VetReferenceChartItem[] = [
  {
    id: 'REF-DLS-RDV',
    speciesGroup: 'poultry_birds',
    vaccineNameBn: 'আর ডি ভি (RDV - রানীক্ষেত)',
    vaccineNameEn: 'RDV (Newcastle Adult)',
    ageRuleBn: '৬০ দিন',
    boosterAndRepeatBn: 'প্রতি ৬ মাসে',
    dosageAndRouteBn: '১০০ মিলি ডিস্টিল্ড ওয়াটারে গুলিয়ে ১ মিলি রানের মাংসে',
    govtPriceBdt: 15,
    approvalStatus: 'verified_schedule',
    sourceAttribution: 'জেলা প্রাণিসম্পদ দপ্তর, কুড়িগ্রাম (DLS)',
  },
  {
    id: 'REF-DLS-BCRDV',
    speciesGroup: 'poultry_birds',
    vaccineNameBn: 'বিসিআরডিভি (বাচ্চা রানীক্ষেত)',
    vaccineNameEn: 'BCRDV',
    ageRuleBn: '৫–৭ দিন ও ২১তম দিন',
    boosterAndRepeatBn: '২১তম দিনে বুস্টার',
    dosageAndRouteBn: '৬ মিলি ডিস্টিল্ড ওয়াটারে গুলিয়ে ১ চোখে ১ ফোঁটা',
    govtPriceBdt: 15,
    approvalStatus: 'verified_schedule',
    sourceAttribution: 'জেলা প্রাণিসম্পদ দপ্তর, কুড়িগ্রাম (DLS)',
  },
  {
    id: 'REF-DLS-PIGEON-POX',
    speciesGroup: 'poultry_birds',
    vaccineNameBn: 'পিজিয়ন পক্স (কবুতর ও মুরগির বসন্ত)',
    vaccineNameEn: 'Pigeon Pox',
    ageRuleBn: '৪ দিন',
    boosterAndRepeatBn: '৬ মাস পর পর',
    dosageAndRouteBn: '৩ মিলি পানিতে গুলিয়ে পাখার নিচে ফুঁড়ে',
    govtPriceBdt: 20,
    approvalStatus: 'verified_schedule',
    sourceAttribution: 'জেলা প্রাণিসম্পদ দপ্তর, কুড়িগ্রাম (DLS)',
  },
  {
    id: 'REF-DLS-FOWL-POX',
    speciesGroup: 'poultry_birds',
    vaccineNameBn: 'ফাউল পক্স (মুরগির বসন্ত)',
    vaccineNameEn: 'Fowl Pox',
    ageRuleBn: '২৮তম দিন',
    boosterAndRepeatBn: '৬ মাস পর পর',
    dosageAndRouteBn: '৩ মিলি পানিতে গুলিয়ে পাখার নিচে ফুঁড়ে',
    govtPriceBdt: 40,
    approvalStatus: 'verified_schedule',
    sourceAttribution: 'জেলা প্রাণিসম্পদ দপ্তর, কুড়িগ্রাম (DLS)',
  },
  {
    id: 'REF-DLS-FOWL-CHOLERA',
    speciesGroup: 'poultry_birds',
    vaccineNameBn: 'ফাউল কলেরা',
    vaccineNameEn: 'Fowl Cholera',
    ageRuleBn: '৭৫তম দিন',
    boosterAndRepeatBn: '৬ মাস পর পর',
    dosageAndRouteBn: '১ মিলি চামড়ার নিচে',
    govtPriceBdt: 30,
    approvalStatus: 'verified_schedule',
    sourceAttribution: 'জেলা প্রাণিসম্পদ দপ্তর, কুড়িগ্রাম (DLS)',
  },
  {
    id: 'REF-DLS-SALMONELLA',
    speciesGroup: 'poultry_birds',
    vaccineNameBn: 'সালমোনেলোসিস / ফাউল টাইফয়েড',
    vaccineNameEn: 'Fowl Typhoid / Salmonella',
    ageRuleBn: '৪২ দিন',
    boosterAndRepeatBn: 'ভেট পরামর্শে পুনরাবৃত্তি',
    dosageAndRouteBn: '০.৫ মিলি চামড়ার নিচে',
    govtPriceBdt: 90,
    approvalStatus: 'verified_schedule',
    sourceAttribution: 'জেলা প্রাণিসম্পদ দপ্তর, কুড়িগ্রাম (DLS)',
  },
  {
    id: 'REF-DLS-DUCK-PLAGUE',
    speciesGroup: 'poultry_birds',
    vaccineNameBn: 'ডাকপ্লেগ',
    vaccineNameEn: 'Duck Plague',
    ageRuleBn: '২৫তম দিন',
    boosterAndRepeatBn: '৬ মাস পর পর',
    dosageAndRouteBn: '১০০ মিলি ডিস্টিল্ড ওয়াটারে গুলিয়ে ১ মিলি বুকের মাংসে',
    govtPriceBdt: 30,
    approvalStatus: 'verified_schedule',
    sourceAttribution: 'জেলা প্রাণিসম্পদ দপ্তর, কুড়িগ্রাম (DLS)',
  },
  {
    id: 'REF-DLS-GUMBORO',
    speciesGroup: 'poultry_birds',
    vaccineNameBn: 'গামবোরো',
    vaccineNameEn: 'Gumboro',
    ageRuleBn: '১৪তম দিন',
    boosterAndRepeatBn: '২১–২৮ দিনে বুস্টার',
    dosageAndRouteBn: '৫০ মিলি ডাইলুয়েন্টের সাথে গুলিয়ে ১ ফোঁটা চোখে',
    govtPriceBdt: 200,
    approvalStatus: 'verified_schedule',
    sourceAttribution: 'জেলা প্রাণিসম্পদ দপ্তর, কুড়িগ্রাম (DLS)',
  },
  {
    id: 'REF-DLS-ANTHRAX-CONFLICT',
    speciesGroup: 'cattle_buffalo',
    vaccineNameBn: 'তড়কা (Anthrax)',
    vaccineNameEn: 'Anthrax Spore',
    ageRuleBn: 'DLS: ২ বছর+ · কৃষি কথা: ৪ মাস+',
    boosterAndRepeatBn: 'বছরে ১ বার (১২ মাস পরপর)',
    dosageAndRouteBn: '১ মিলি চামড়ার নিচে',
    govtPriceBdt: 50,
    approvalStatus: 'vet_review_required',
    sourceAttribution: 'Kurigram DLS vs Krishi Katha Chart',
    conflictNoteBn: 'দুটি সরকারি/বেসরকারি চার্টে বয়স ভিন্ন (২ বছর+ বনাম ৪ মাস+) — ভেট পরামর্শ জরুরি।',
  },
  {
    id: 'REF-DLS-BQ',
    speciesGroup: 'cattle_buffalo',
    vaccineNameBn: 'বাদলা (BQ)',
    vaccineNameEn: 'Black Quarter',
    ageRuleBn: 'DLS: ৩ মাস+ · কৃষি কথা: ৬ মাস+',
    boosterAndRepeatBn: 'বছরে ২ বার (৬ মাস পরপর, ২ বছর বয়স পর্যন্ত)',
    dosageAndRouteBn: '৫ মিলি চামড়ার নিচে',
    govtPriceBdt: 30,
    approvalStatus: 'verified_schedule',
    sourceAttribution: 'Kurigram DLS & Krishi Katha',
  },
  {
    id: 'REF-DLS-HS',
    speciesGroup: 'cattle_buffalo',
    vaccineNameBn: 'গলাফুলা (HS)',
    vaccineNameEn: 'Haemorrhagic Septicaemia',
    ageRuleBn: '৬ মাস বা তদূর্ধ্ব',
    boosterAndRepeatBn: 'বছরে ১ বার (১২ মাস পরপর)',
    dosageAndRouteBn: '২ মিলি চামড়ার নিচে',
    govtPriceBdt: 30,
    approvalStatus: 'verified_schedule',
    sourceAttribution: 'Kurigram DLS & Krishi Katha',
  },
  {
    id: 'REF-DLS-FMD',
    speciesGroup: 'cattle_buffalo',
    vaccineNameBn: 'ক্ষুরারোগ (FMD)',
    vaccineNameEn: 'Foot & Mouth Disease',
    ageRuleBn: '৪ মাস বা তদূর্ধ্ব',
    boosterAndRepeatBn: '২১ দিন পর জীবনে একবার বুস্টার + প্রতি ৪–৬ মাসে পুনরাবৃত্তি',
    dosageAndRouteBn: '৬ মিলি চামড়ার নিচে (ট্রাইভ্যালেন্ট ৳১৬০ / বাইভ্যালেন্ট ৳৯৬)',
    govtPriceBdt: 160,
    approvalStatus: 'verified_schedule',
    sourceAttribution: 'Kurigram DLS & Krishi Katha & User Video',
  },
  {
    id: 'REF-KK-LSD',
    speciesGroup: 'cattle_buffalo',
    vaccineNameBn: 'লাম্পি স্কিন ডিজিজ (LSD)',
    vaccineNameEn: 'Lumpy Skin Disease',
    ageRuleBn: '৪ মাস বয়স হতে',
    boosterAndRepeatBn: 'বছরে ১ বার (১২ মাস পরপর)',
    dosageAndRouteBn: 'ভেটেরিনারি প্রোটোকল অনুযায়ী',
    govtPriceBdt: 120,
    approvalStatus: 'verified_schedule',
    sourceAttribution: 'কৃষি কথা চার্ট',
  },
  {
    id: 'REF-DLS-PPR',
    speciesGroup: 'goat_sheep',
    vaccineNameBn: 'পিপিআর (PPR)',
    vaccineNameEn: 'PPR Vaccine',
    ageRuleBn: 'DLS/ভিডিও: ৪ মাস+ (বা ~৩ মাস)',
    boosterAndRepeatBn: 'কৃষি স্কুল: ৪–৫মাসে বুস্টার + ৯–১২ মাসে বার্ষিক · ব্ল্যাক বেঙ্গল: বুস্টার নেই',
    dosageAndRouteBn: '১ মিলি চামড়ার নিচে',
    govtPriceBdt: 50,
    approvalStatus: 'verified_schedule',
    sourceAttribution: 'Kurigram DLS & Black Bengal Goat Farm & User Video',
    conflictNoteBn: 'PPR বুস্টার প্রয়োজন কিনা সে বিষয়ে আঞ্চলিক ভেটেরিনারি সার্জনের পরামর্শ নিন।',
  },
  {
    id: 'REF-VIDEO-GOAT-POX',
    speciesGroup: 'goat_sheep',
    vaccineNameBn: 'গোট পক্স (ছাগলের বসন্ত)',
    vaccineNameEn: 'Goat Pox',
    ageRuleBn: '১ম মাস + ২য় মাস + ৬ মাস (ভিডিও) / ৩–৪ মাস (ব্ল্যাক বেঙ্গল চার্ট)',
    boosterAndRepeatBn: '৩–৪ সপ্তাহ পর বুস্টার, ৬–১২ মাস পরপর',
    dosageAndRouteBn: '১ মিলি চামড়ার নিচে',
    govtPriceBdt: 55,
    approvalStatus: 'vet_review_required',
    sourceAttribution: 'User Video & Black Bengal Goat Chart',
    conflictNoteBn: 'বয়স ও বুস্টার সূচিতে পার্থক্য থাকায় পশুচিকিৎসকের অনুমোদন প্রযোজ্য।',
  },
  {
    id: 'REF-KSO-CDT',
    speciesGroup: 'goat_sheep',
    vaccineNameBn: 'CD/T ও Enterotoxemia',
    vaccineNameEn: 'CD/T + Enterotoxemia',
    ageRuleBn: '০মাস শালদুধ · ১মাস CD/T · ৩মাস Enterotoxemia',
    boosterAndRepeatBn: '২মাসে বুস্টার · ৬–৭ মাসে বুস্টার · ১২ মাসে বার্ষিক',
    dosageAndRouteBn: '১–২ মিলি চামড়ার নিচে (ঠান্ডা ২–৮°C সংরক্ষণ)',
    govtPriceBdt: 80,
    approvalStatus: 'vet_review_required',
    sourceAttribution: 'কৃষি স্কুল অনলাইন ও South Bengal Dairy পোস্ট',
  },
  {
    id: 'REF-DLS-RABIES',
    speciesGroup: 'goat_sheep',
    vaccineNameBn: 'জলাতঙ্ক (Rabies)',
    vaccineNameEn: 'Rabies',
    ageRuleBn: '৩ মাস বা তদূর্ধ্ব (ঝুঁকিপূর্ণ এলাকায় ৫–৬ মাস)',
    boosterAndRepeatBn: '১২ মাস পর (প্রয়োজনে)',
    dosageAndRouteBn: '৩ মিলি মাংসে',
    govtPriceBdt: 25,
    approvalStatus: 'vet_review_required',
    sourceAttribution: 'Kurigram DLS & Krishi School Online',
  },
];

const MONTHS_BN = [
  '',
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
];

const MONTHS_EN = [
  '',
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function normalizeSpeciesId(speciesId: string): string {
  const s = (speciesId || '').trim().toLowerCase();
  if (s === 'cow' || s === 'bull' || s === 'calf' || s === 'ox') return 'cattle';
  return s;
}

export function isPurchasedAnimal(animal: AnimalRecord): boolean {
  if (animal.originType === 'purchased' || animal.originType === 'transfer') return true;
  if (animal.birthPlace === 'purchased' || animal.birthPlace === 'ক্রয়') return true;
  if (animal.status === 'quarantine') return true;
  if (animal.purchasePrice > 0) return true;
  if (animal.purchaseDate && animal.purchaseDate !== animal.dob) return true;
  return false;
}

export function computeDobFromAge(
  referenceDateIso: string,
  amount: number,
  unit: AgeUnit,
): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(referenceDateIso)) return '';
  if (!Number.isFinite(amount) || amount < 0) return '';
  const dt = new Date(`${referenceDateIso}T00:00:00Z`);
  if (Number.isNaN(dt.getTime())) return '';
  const whole = Math.floor(amount);
  if (unit === 'days') {
    dt.setUTCDate(dt.getUTCDate() - whole);
  } else if (unit === 'years') {
    dt.setUTCFullYear(dt.getUTCFullYear() - whole);
  } else {
    dt.setUTCMonth(dt.getUTCMonth() - whole);
  }
  return dt.toISOString().slice(0, 10);
}

export function nextSeasonalCampaignDate(
  todayIso: string,
  months: number[],
): string | null {
  if (!months.length || !/^\d{4}-\d{2}-\d{2}$/.test(todayIso)) return null;
  const year = Number(todayIso.slice(0, 4));
  const sorted = Array.from(new Set(months.filter((m) => m >= 1 && m <= 12))).sort(
    (a, b) => a - b,
  );
  if (!sorted.length) return null;
  const candidates: string[] = [];
  for (const m of sorted) {
    candidates.push(`${year}-${String(m).padStart(2, '0')}-01`);
  }
  for (const m of sorted) {
    candidates.push(`${year + 1}-${String(m).padStart(2, '0')}-01`);
  }
  return candidates.find((c) => c >= todayIso) ?? null;
}

export function matchesVaccineRecord(
  rec: VaccinationRecord,
  sch: VaccineScheduleDef,
): boolean {
  if (rec.vaccineId && rec.vaccineId === sch.vaccineId) return true;
  const n = (rec.vaccineName || '').trim().toLowerCase();
  const note = (rec.notes || '').toUpperCase();
  if (note.includes(sch.vaccineId)) return true;
  if (n === sch.vaccineNameBn.toLowerCase() || n === sch.vaccineNameEn.toLowerCase()) {
    return true;
  }
  if (sch.vaccineId.includes('FMD') && (n.includes('fmd') || n.includes('ক্ষুরা'))) return true;
  if (sch.vaccineId.includes('PPR') && (n.includes('ppr') || n.includes('পিপিআর'))) return true;
  if (sch.vaccineId.includes('POX') && (n.includes('pox') || n.includes('পক্স') || n.includes('বসন্ত'))) return true;
  if (sch.vaccineId.includes('CDT') && (n.includes('cd/t') || n.includes('cdt') || n.includes('enterotox'))) return true;
  if (sch.vaccineId.includes('RABIES') && (n.includes('rabies') || n.includes('জলাতঙ্ক'))) return true;
  if (sch.vaccineId.includes('LSD') && (n.includes('lsd') || n.includes('lumpy') || n.includes('লাম্পি'))) return true;
  if (sch.vaccineId.includes('ANTHRAX') && (n.includes('anthrax') || n.includes('তড়কা'))) return true;
  if (sch.vaccineId.includes('BQ') && (n.includes('bq') || n.includes('black quarter') || n.includes('বাদলা'))) return true;
  if (sch.vaccineId.includes('-HS') && (n.includes('hs') || n.includes('গলাফুলা'))) return true;
  if (sch.vaccineId.includes('BCRDV') && (n.includes('bcrdv') || n.includes('বাচ্চা রানীক্ষেত'))) return true;
  if (sch.vaccineId.includes('RDV') && !sch.vaccineId.includes('BCRDV') && (n.includes('rdv') || n.includes('রানীক্ষেত'))) return true;
  if (sch.vaccineId.includes('GUMBORO') && (n.includes('gumboro') || n.includes('গামবোরো') || n.includes('ibd'))) return true;
  if (sch.vaccineId.includes('CHOLERA') && (n.includes('cholera') || n.includes('কলেরা'))) return true;
  if (sch.vaccineId.includes('SALMONELLA') && (n.includes('salmonella') || n.includes('typhoid') || n.includes('সালমোন'))) return true;
  if (sch.vaccineId.includes('PLAGUE') && (n.includes('plague') || n.includes('প্লেগ'))) return true;
  if (sch.vaccineId.includes('PMV1') && (n.includes('pmv') || n.includes('টাল'))) return true;
  return false;
}

export type ReminderLeadPhase = 'scheduled' | 'active' | 'tomorrow' | 'due_today' | 'overdue' | 'completed';

export interface AutoVaccineItem {
  key: string;
  groupKey: string;
  farmId: string;
  animalId: string;
  animalName: string;
  speciesId: string;
  vaccineId: string;
  vaccineNameBn: string;
  vaccineNameEn: string;
  titleBn: string;
  titleEn: string;
  reasonBn: string;
  reasonEn: string;
  dueDate: string;
  startNotifyDate: string;
  daysRemaining: number;
  daysUntilNotifyStart: number;
  inNotifyWindow: boolean;
  isOverdue: boolean;
  isSeasonal: boolean;
  requiresVetVerification: boolean;
  approvalStatus: VetApprovalStatus;
  phase: ReminderLeadPhase;
  doseNumber: number;
  completed: boolean;
  completedDate?: string;
}

export interface AutoVaccineGroup {
  groupKey: string;
  vaccineId: string;
  titleBn: string;
  titleEn: string;
  reasonBn: string;
  reasonEn: string;
  dueDate: string;
  startNotifyDate: string;
  daysRemaining: number;
  inNotifyWindow: boolean;
  isOverdue: boolean;
  isSeasonal: boolean;
  requiresVetVerification: boolean;
  approvalStatus: VetApprovalStatus;
  activeItems: AutoVaccineItem[];
  completedItems: AutoVaccineItem[];
}

function clampStartNotify(dueIso: string, leadDays: number, floorIso: string): string {
  const raw = addDays(dueIso, -leadDays);
  if (!raw || !dueIso) return raw || dueIso;
  const cleanFloor = floorIso ? floorIso.slice(0, 10) : '';
  if (!cleanFloor || !/^\d{4}-\d{2}-\d{2}$/.test(cleanFloor)) return raw;
  const boundedFloor = cleanFloor > dueIso ? dueIso : cleanFloor;
  return raw < boundedFloor ? boundedFloor : raw;
}

function computePhase(daysRemaining: number, inNotifyWindow: boolean, completed: boolean): ReminderLeadPhase {
  if (completed) return 'completed';
  if (daysRemaining < 0) return 'overdue';
  if (daysRemaining === 0) return 'due_today';
  if (daysRemaining === 1) return 'tomorrow';
  if (inNotifyWindow) return 'active';
  return 'scheduled';
}

const CATALOG_BY_SPECIES = (() => {
  const map = new Map<string, VaccineScheduleDef[]>();
  for (const sch of VACCINE_CATALOG) {
    const arr = map.get(sch.speciesId);
    if (arr) arr.push(sch);
    else map.set(sch.speciesId, [sch]);
  }
  return map;
})();

export function generateAutoVaccineSchedule(
  state: FarmStateSnapshot,
  farmId: string,
  options?: { todayIso?: string; leadDays?: number },
): AutoVaccineItem[] {
  const today = options?.todayIso || todayDhaka();
  const leadDays = Math.max(1, options?.leadDays ?? 30);
  const vacsByTarget = new Map<string, VaccinationRecord[]>();
  for (const v of state.vaccinations) {
    if (v.farmId !== farmId || v.targetType !== 'animal') continue;
    const arr = vacsByTarget.get(v.targetId);
    if (arr) arr.push(v);
    else vacsByTarget.set(v.targetId, [v]);
  }
  for (const list of vacsByTarget.values()) {
    if (list.length > 1) {
      list.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    }
  }

  const seasonalDateCache = new Map<string, string | null>();
  const getCachedSeasonalIso = (months: number[]): string | null => {
    if (!months.length) return null;
    const mKey = months.join(',');
    const hit = seasonalDateCache.get(mKey);
    if (hit !== undefined) return hit;
    const val = nextSeasonalCampaignDate(today, months);
    seasonalDateCache.set(mKey, val);
    return val;
  };

  const items: AutoVaccineItem[] = [];
  const seenKeys = new Set<string>();
  const animalVacDueCache = new Map<string, string[]>();

  const pushItem = (item: AutoVaccineItem) => {
    if (seenKeys.has(item.key)) return;
    seenKeys.add(item.key);
    items.push(item);
    const avKey = `${item.animalId}|${item.vaccineId}`;
    const dates = animalVacDueCache.get(avKey);
    if (dates) dates.push(item.dueDate);
    else animalVacDueCache.set(avKey, [item.dueDate]);
  };

  for (const animal of state.animals) {
    if (
      animal.farmId !== farmId ||
      animal.archived ||
      (animal.status as string) === 'archived' ||
      animal.status === 'sold' ||
      animal.status === 'deceased'
    ) {
      continue;
    }
    const normSp = normalizeSpeciesId(animal.speciesId);
    const schedules = CATALOG_BY_SPECIES.get(normSp) || [];
    const animalName = animal.name?.trim() || animal.id;
    const animalVacs = vacsByTarget.get(animal.id) || [];
    const motherVaccinated =
      Boolean(animal.motherId) && (vacsByTarget.get(animal.motherId)?.length || 0) > 0;
    const purchased = isPurchasedAnimal(animal);
    const unknownPriorHistory =
      animal.priorVacHistoryStatus === 'unknown' || (purchased && animalVacs.length === 0 && !animal.priorVacHistoryStatus);
    const anchorPurchase = (animal.purchaseDate || animal.createdAt || today).slice(0, 10);
    const notifyFloor = purchased ? anchorPurchase : (animal.dob || anchorPurchase).slice(0, 10);

    const addSeasonal = (
      sch: VaccineScheduleDef,
      given: VaccinationRecord[],
      forceVetVerify: boolean,
    ) => {
      if (!sch.seasonalMonths.length) return;
      const seasonalIso = getCachedSeasonalIso(sch.seasonalMonths);
      if (!seasonalIso) return;
      if (animal.dob) {
        const minAge = motherVaccinated ? sch.maternalVaccinatedDelayDays : sch.eligibleAgeDays;
        const ageAt = daysBetween(animal.dob, seasonalIso) ?? 0;
        if (ageAt < minAge) return;
      }
      const recentMatch = given.find((v) => {
        const diff = daysBetween(v.date, seasonalIso);
        return diff !== null && diff >= 0 && diff <= 120;
      });
      const existingDueDates = animalVacDueCache.get(`${animal.id}|${sch.vaccineId}`);
      const nearby = existingDueDates
        ? existingDueDates.some((d) => {
            const diff = daysBetween(d, seasonalIso);
            return diff !== null && Math.abs(diff) <= 150;
          })
        : false;
      if (nearby && !recentMatch) return;

      const monthNum = Number(seasonalIso.slice(5, 7));
      const gToken = sch.seasonalGroupCode || `SEASONAL-${sch.vaccineId}`;
      const startNotify = clampStartNotify(seasonalIso, leadDays, notifyFloor);
      const daysRem = daysBetween(today, seasonalIso) ?? 0;
      const daysUntilNotifyStart = Math.max(0, daysBetween(today, startNotify) ?? 0);
      const inWin = startNotify <= today;
      const vetFlag = forceVetVerify || sch.approvalStatus === 'vet_review_required';

      pushItem({
        key: `VAX|${gToken}|${animal.id}|${seasonalIso}`,
        groupKey: `VAX|${gToken}|${seasonalIso}`,
        farmId,
        animalId: animal.id,
        animalName,
        speciesId: animal.speciesId,
        vaccineId: sch.vaccineId,
        vaccineNameBn: sch.vaccineNameBn,
        vaccineNameEn: sch.vaccineNameEn,
        titleBn: `${MONTHS_BN[monthNum]} ${sch.vaccineNameBn}`,
        titleEn: `${MONTHS_EN[monthNum]} ${sch.vaccineNameEn}`,
        reasonBn: `${sch.reasonBn} (${MONTHS_BN[monthNum]} মৌসুমি ক্যাম্পেইন — ${toBengaliDigits(leadDays)} দিন আগে থেকে প্রতিদিন রিমাইন্ডার।)${
          vetFlag ? ' এই টিকার সময়সূচি নিশ্চিত করতে পশুচিকিৎসকের পরামর্শ প্রয়োজন।' : ''
        }`,
        reasonEn: `${sch.reasonEn} (${MONTHS_EN[monthNum]} seasonal campaign — daily reminders ${leadDays}d prior.)`,
        dueDate: seasonalIso,
        startNotifyDate: startNotify,
        daysRemaining: daysRem,
        daysUntilNotifyStart,
        inNotifyWindow: inWin,
        isOverdue: !recentMatch && seasonalIso < today,
        isSeasonal: true,
        requiresVetVerification: vetFlag,
        approvalStatus: vetFlag ? 'vet_review_required' : sch.approvalStatus,
        phase: computePhase(daysRem, inWin, Boolean(recentMatch)),
        doseNumber: 1,
        completed: Boolean(recentMatch),
        completedDate: recentMatch?.date,
      });
    };

    if (!animal.dob) {
      const verifyDue = purchased ? addDays(anchorPurchase, 3) || today : today;
      const startNotify = clampStartNotify(verifyDue, leadDays, notifyFloor);
      const daysRem = daysBetween(today, verifyDue) ?? 0;
      const daysUntilNotifyStart = Math.max(0, daysBetween(today, startNotify) ?? 0);
      const inWin = startNotify <= today;
      const verifyKey = `VAX|VET_VERIFY|${animal.id}|${verifyDue}`;
      const snoozedUntil = state.snoozedAlerts?.[`auto-${verifyKey}`];
      const verifyDone = Boolean(snoozedUntil && snoozedUntil > today);

      pushItem({
        key: verifyKey,
        groupKey: `VAX|VET_VERIFY|${verifyDue}`,
        farmId,
        animalId: animal.id,
        animalName,
        speciesId: animal.speciesId,
        vaccineId: 'VET_VERIFY',
        vaccineNameBn: 'টিকার ইতিহাস ও ভেট যাচাই',
        vaccineNameEn: 'Vet Vaccination Verification',
        titleBn: 'টিকার ইতিহাস ও ভেটেরিনারি যাচাই',
        titleEn: 'Veterinary Vaccination Verification',
        reasonBn: 'পূর্বের টিকার তথ্য অজানা — পশুচিকিৎসকের যাচাই প্রয়োজন। এই টিকার সময়সূচি নিশ্চিত করতে পশুচিকিৎসকের পরামর্শ প্রয়োজন।',
        reasonEn: 'Prior vaccination history or DOB unknown — veterinarian verification required.',
        dueDate: verifyDue,
        startNotifyDate: startNotify,
        daysRemaining: daysRem,
        daysUntilNotifyStart,
        inNotifyWindow: inWin,
        isOverdue: !verifyDone && verifyDue < today,
        isSeasonal: false,
        requiresVetVerification: true,
        approvalStatus: 'vet_review_required',
        phase: computePhase(daysRem, inWin, verifyDone),
        doseNumber: 1,
        completed: verifyDone,
        completedDate: verifyDone ? today : undefined,
      });

      if (purchased && schedules.length > 0) {
        for (const sch of schedules) {
          const given = animalVacs.filter((v) => matchesVaccineRecord(v, sch));
          if (given.length > 0) {
            addSeasonal(sch, given, true);
            continue;
          }
          const seasonalIso = nextSeasonalCampaignDate(today, sch.seasonalMonths);
          const sDelta = seasonalIso ? daysBetween(anchorPurchase, seasonalIso) : null;
          if (seasonalIso && sDelta !== null && sDelta >= 5 && sDelta <= 45) {
            addSeasonal(sch, given, true);
            continue;
          }
          const postDue = addDays(anchorPurchase, Math.max(3, sch.postPurchaseDelayDays));
          if (!postDue) continue;
          const sNotify = clampStartNotify(postDue, leadDays, notifyFloor);
          const dRem = daysBetween(today, postDue) ?? 0;
          const dStart = Math.max(0, daysBetween(today, sNotify) ?? 0);
          const inWin = sNotify <= today;
          pushItem({
            key: `VAX|${sch.vaccineId}|${animal.id}|${postDue}`,
            groupKey: `VAX|${sch.vaccineId}|${postDue}`,
            farmId,
            animalId: animal.id,
            animalName,
            speciesId: animal.speciesId,
            vaccineId: sch.vaccineId,
            vaccineNameBn: sch.vaccineNameBn,
            vaccineNameEn: sch.vaccineNameEn,
            titleBn: `${sch.vaccineNameBn} (কেনা পশু · ভেট যাচাই)`,
            titleEn: `${sch.vaccineNameEn} (Purchased · Vet Verify)`,
            reasonBn: `${sch.reasonBn} পূর্বের টিকার তথ্য অজানা — পশুচিকিৎসকের যাচাই প্রয়োজন (ক্রয়ের ${toBengaliDigits(sch.postPurchaseDelayDays)} দিন পর সম্ভাব্য)।`,
            reasonEn: `${sch.reasonEn} (Prior vaccination unknown — ~${sch.postPurchaseDelayDays}d post-purchase; confirm with vet.)`,
            dueDate: postDue,
            startNotifyDate: sNotify,
            daysRemaining: dRem,
            daysUntilNotifyStart: dStart,
            inNotifyWindow: inWin,
            isOverdue: postDue < today,
            isSeasonal: false,
            requiresVetVerification: true,
            approvalStatus: 'vet_review_required',
            phase: computePhase(dRem, inWin, false),
            doseNumber: 1,
            completed: false,
          });
          addSeasonal(sch, given, true);
        }
      }
      continue;
    }

    for (const sch of schedules) {
      const given = animalVacs.filter((v) => matchesVaccineRecord(v, sch));
      let dueIso = '';
      let nextDose = 1;
      let vetVerify = sch.approvalStatus === 'vet_review_required';
      let extraBn = vetVerify
        ? ' এই টিকার সময়সূচি নিশ্চিত করতে পশুচিকিৎসকের পরামর্শ প্রয়োজন।'
        : '';
      let extraEn = vetVerify ? ' Veterinary review recommended for this schedule.' : '';

      if (given.length > 0) {
        const latest = given[0];
        if (latest.nextDueDate) {
          dueIso = latest.nextDueDate;
          nextDose = given.length + 1;
        } else if (given.length < sch.doseCount && sch.boosterIntervalDays > 0) {
          dueIso = addDays(latest.date, sch.boosterIntervalDays);
          nextDose = given.length + 1;
        } else if (sch.revaccinationIntervalDays > 0) {
          dueIso = addDays(latest.date, sch.revaccinationIntervalDays);
          nextDose = given.length + 1;
        } else {
          addSeasonal(sch, given, vetVerify);
          continue;
        }
      } else {
        const minAge = motherVaccinated ? sch.maternalVaccinatedDelayDays : sch.eligibleAgeDays;
        const ageDue = addDays(animal.dob, minAge);
        const daysPast = ageDue ? (daysBetween(ageDue, today) ?? 0) : 0;

        if (purchased && ageDue && ageDue < anchorPurchase) {
          const seasonalIso = nextSeasonalCampaignDate(today, sch.seasonalMonths);
          const sDelta = seasonalIso ? daysBetween(anchorPurchase, seasonalIso) : null;
          if (seasonalIso && sDelta !== null && sDelta >= 5 && sDelta <= 45) {
            addSeasonal(sch, given, true);
            continue;
          }
          dueIso = addDays(anchorPurchase, Math.max(3, sch.postPurchaseDelayDays));
          vetVerify = true;
          extraBn = unknownPriorHistory
            ? ` (পূর্বের টিকার তথ্য অজানা — পশুচিকিৎসকের যাচাই প্রয়োজন; ক্রয়ের ${toBengaliDigits(sch.postPurchaseDelayDays)} দিন পর সম্ভাব্য।)`
            : ` (নতুন কেনা পশু — ক্রয়ের ${toBengaliDigits(sch.postPurchaseDelayDays)} দিন পর সম্ভাব্য; পূর্বের টিকা না থাকলে ভেট পরামর্শে দিন।)`;
          extraEn = ` (Purchased — ~${sch.postPurchaseDelayDays}d post-arrival; prior vaccine status requires vet confirmation.)`;
        } else if (sch.seasonalMonths.length > 0 && daysPast > 30) {
          addSeasonal(sch, given, vetVerify);
          continue;
        } else {
          dueIso = ageDue;
        }
      }

      if (dueIso) {
        const sNotify = clampStartNotify(dueIso, leadDays, notifyFloor);
        const dRem = daysBetween(today, dueIso) ?? 0;
        const dStart = Math.max(0, daysBetween(today, sNotify) ?? 0);
        const inWin = sNotify <= today;
        const titleBn = vetVerify && unknownPriorHistory
          ? `${sch.vaccineNameBn} (কেনা পশু · ভেট যাচাই)`
          : nextDose > 1
            ? `${sch.vaccineNameBn} (ডোজ #${nextDose})`
            : sch.vaccineNameBn;
        const titleEn = vetVerify && unknownPriorHistory
          ? `${sch.vaccineNameEn} (Purchased · Vet Verify)`
          : nextDose > 1
            ? `${sch.vaccineNameEn} (Dose #${nextDose})`
            : sch.vaccineNameEn;
        pushItem({
          key: `VAX|${sch.vaccineId}|${animal.id}|${dueIso}`,
          groupKey: `VAX|${sch.vaccineId}|${dueIso}`,
          farmId,
          animalId: animal.id,
          animalName,
          speciesId: animal.speciesId,
          vaccineId: sch.vaccineId,
          vaccineNameBn: sch.vaccineNameBn,
          vaccineNameEn: sch.vaccineNameEn,
          titleBn,
          titleEn,
          reasonBn: `${sch.reasonBn}${extraBn}`,
          reasonEn: `${sch.reasonEn}${extraEn}`,
          dueDate: dueIso,
          startNotifyDate: sNotify,
          daysRemaining: dRem,
          daysUntilNotifyStart: dStart,
          inNotifyWindow: inWin,
          isOverdue: dueIso < today,
          isSeasonal: false,
          requiresVetVerification: vetVerify,
          approvalStatus: vetVerify ? 'vet_review_required' : sch.approvalStatus,
          phase: computePhase(dRem, inWin, false),
          doseNumber: nextDose,
          completed: false,
        });
      }

      addSeasonal(sch, given, vetVerify);
    }
  }

  return items.sort(
    (a, b) =>
      Number(a.completed) - Number(b.completed) ||
      a.dueDate.localeCompare(b.dueDate) ||
      a.animalName.localeCompare(b.animalName),
  );
}

export function groupAutoVaccineItems(items: AutoVaccineItem[]): AutoVaccineGroup[] {
  const map = new Map<string, AutoVaccineItem[]>();
  for (const it of items) {
    const arr = map.get(it.groupKey);
    if (arr) arr.push(it);
    else map.set(it.groupKey, [it]);
  }
  const groups: AutoVaccineGroup[] = [];
  for (const [groupKey, list] of map.entries()) {
    const first = list[0];
    const activeItems = list.filter((x) => !x.completed);
    const completedItems = list.filter((x) => x.completed);
    const requiresVet = list.some((x) => x.requiresVetVerification);
    groups.push({
      groupKey,
      vaccineId: first.vaccineId,
      titleBn: first.titleBn,
      titleEn: first.titleEn,
      reasonBn: first.reasonBn,
      reasonEn: first.reasonEn,
      dueDate: first.dueDate,
      startNotifyDate: first.startNotifyDate,
      daysRemaining: first.daysRemaining,
      inNotifyWindow: first.inNotifyWindow,
      isOverdue: activeItems.some((x) => x.isOverdue),
      isSeasonal: first.isSeasonal,
      requiresVetVerification: requiresVet,
      approvalStatus: requiresVet ? 'vet_review_required' : first.approvalStatus,
      activeItems,
      completedItems,
    });
  }
  return groups.sort(
    (a, b) =>
      Number(a.activeItems.length === 0) - Number(b.activeItems.length === 0) ||
      a.dueDate.localeCompare(b.dueDate) ||
      a.titleBn.localeCompare(b.titleBn),
  );
}

export function buildVaccinationRecordFromAutoItem(
  item: AutoVaccineItem,
  id: string,
  todayIso: string = todayDhaka(),
  extras?: Partial<VaccinationRecord>,
): VaccinationRecord {
  const sch = VACCINE_CATALOG.find((s) => s.vaccineId === item.vaccineId);
  let nextDueDate = '';
  if (sch) {
    if (!item.isSeasonal && item.doseNumber < sch.doseCount && sch.boosterIntervalDays > 0) {
      nextDueDate = addDays(todayIso, sch.boosterIntervalDays);
    } else if (sch.revaccinationIntervalDays > 0) {
      nextDueDate = addDays(todayIso, sch.revaccinationIntervalDays);
    }
  }
  return {
    id,
    farmId: item.farmId,
    targetType: 'animal',
    targetId: item.animalId,
    vaccineId: item.vaccineId,
    vaccineName: sch?.vaccineNameBn || item.vaccineNameBn,
    date: todayIso,
    nextDueDate,
    cost: 0,
    doseNumber: item.doseNumber,
    idempotencyKey: `${item.farmId}|${item.animalId}|${item.vaccineId}|${todayIso}`,
    notes: `[${item.vaccineId}] চেকলিস্ট থেকে টিক দেওয়া হয়েছে (নির্ধারিত তারিখ: ${formatDateLocalized(item.dueDate, 'en')})`,
    ...extras,
  };
}

// ---------------------------------------------------------------------------
// 7 / 30 / 90-Day Smart Vaccine Inventory Planner (Excludes Expired Lots)
// ---------------------------------------------------------------------------
export interface VaccinePlanLine {
  vaccineId: string;
  vaccineNameBn: string;
  vaccineNameEn: string;
  requiredDoses: number;
  usableStockDoses: number;
  shortfallDoses: number;
  dosesPerVial: number;
  vialsToBuy: number;
  estimatedVialPriceBdt: number;
  estimatedBudgetBdt: number;
  earliestDueDate: string;
  animalIds: string[];
  animalNames: string[];
}

export interface VaccineInventoryPlanResult {
  horizonDays: 7 | 30 | 90;
  totalRequiredDoses: number;
  totalShortfallDoses: number;
  totalEstimatedBudgetBdt: number;
  expiredStockCount: number;
  lines: VaccinePlanLine[];
}

export function calcVaccineInventoryPlan(
  state: FarmStateSnapshot,
  farmId: string,
  horizonDays: 7 | 30 | 90 = 30,
  todayIso: string = todayDhaka(),
): VaccineInventoryPlanResult {
  const horizonEnd = addDays(todayIso, horizonDays);
  const autoItems = generateAutoVaccineSchedule(state, farmId, {
    todayIso,
    leadDays: horizonDays,
  }).filter(
    (it) =>
      !it.completed &&
      it.vaccineId !== 'VET_VERIFY' &&
      it.dueDate <= horizonEnd,
  );

  const vaccineStock = state.inventory.filter(
    (i) => i.farmId === farmId && i.category === 'vaccine',
  );
  const vaccineLots = (state.vaccineLots || []).filter((l) => l.farmId === farmId);

  const expiredStockCount =
    vaccineStock.filter((i) => i.expiryDate && i.expiryDate < todayIso).length +
    vaccineLots.filter((l) => l.expiryDate && l.expiryDate < todayIso).length;

  const usableInventory = vaccineStock.filter(
    (i) => (!i.expiryDate || i.expiryDate >= todayIso) && i.quantity > 0,
  );
  const usableLots = vaccineLots.filter(
    (l) => (!l.expiryDate || l.expiryDate >= todayIso) && l.remainingDoses > 0,
  );

  const grouped = new Map<string, AutoVaccineItem[]>();
  for (const it of autoItems) {
    const arr = grouped.get(it.vaccineId);
    if (arr) arr.push(it);
    else grouped.set(it.vaccineId, [it]);
  }

  const lines: VaccinePlanLine[] = [];
  for (const [vaccineId, list] of grouped.entries()) {
    const sch = VACCINE_CATALOG.find((s) => s.vaccineId === vaccineId);
    const first = list[0];
    const keywords = [
      vaccineId.toLowerCase(),
      first.vaccineNameBn.toLowerCase(),
      first.vaccineNameEn.toLowerCase(),
      vaccineId.split('-').pop()?.toLowerCase() || '',
    ].filter(Boolean);

    const matchName = (name: string) => {
      const low = name.toLowerCase();
      return keywords.some((k) => k.length >= 2 && low.includes(k));
    };

    const invDoses = usableInventory
      .filter((i) => matchName(i.name))
      .reduce((s, i) => s + i.quantity, 0);
    const lotDoses = usableLots
      .filter((l) => l.vaccineId === vaccineId || matchName(l.vaccineName))
      .reduce((s, l) => s + l.remainingDoses, 0);

    const usableStockDoses = invDoses + lotDoses;
    const requiredDoses = list.length;
    const shortfallDoses = Math.max(0, requiredDoses - usableStockDoses);
    const dosesPerVial = sch?.dosesPerVial || 50;
    const vialsToBuy = shortfallDoses > 0 ? Math.ceil(shortfallDoses / dosesPerVial) : 0;
    const estimatedVialPriceBdt = sch?.govtPriceBdt || 50;
    const estimatedBudgetBdt = vialsToBuy * estimatedVialPriceBdt;

    lines.push({
      vaccineId,
      vaccineNameBn: first.vaccineNameBn,
      vaccineNameEn: first.vaccineNameEn,
      requiredDoses,
      usableStockDoses,
      shortfallDoses,
      dosesPerVial,
      vialsToBuy,
      estimatedVialPriceBdt,
      estimatedBudgetBdt,
      earliestDueDate: list.map((x) => x.dueDate).sort()[0] || todayIso,
      animalIds: list.map((x) => x.animalId),
      animalNames: list.map((x) => x.animalName),
    });
  }

  lines.sort((a, b) => b.shortfallDoses - a.shortfallDoses || a.earliestDueDate.localeCompare(b.earliestDueDate));

  return {
    horizonDays,
    totalRequiredDoses: lines.reduce((s, l) => s + l.requiredDoses, 0),
    totalShortfallDoses: lines.reduce((s, l) => s + l.shortfallDoses, 0),
    totalEstimatedBudgetBdt: lines.reduce((s, l) => s + l.estimatedBudgetBdt, 0),
    expiredStockCount,
    lines,
  };
}
