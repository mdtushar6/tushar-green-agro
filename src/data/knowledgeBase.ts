// ---------------------------------------------------------------------------
// Offline Verified Reference Knowledge Base
// Source: Wave Foundation, "সহায়িকা: ছাগল পালন প্রশিক্ষণ" (December 2021)
// All medical dosages, milk replacer, and urea/UMS formulas remain strictly
// Reference Only / Needs Specialist Review and are NEVER auto-prescribed.
// ---------------------------------------------------------------------------

export type KnowledgeVerificationStatus =
  | 'Reference Only'
  | 'Needs Review'
  | 'Conflicting Information'
  | 'Veterinary Review Required';

export type KnowledgeCategory =
  | 'housing'
  | 'newborn_care'
  | 'nutrition'
  | 'dental_age'
  | 'feed_formula'
  | 'breeding'
  | 'business_model'
  | 'parasite'
  | 'disease';

export interface KnowledgeBaseEntry {
  id: string;
  category: KnowledgeCategory;
  titleBn: string;
  titleEn: string;
  species: string;
  breed: string;
  ageOrWeightRange: string;
  summaryBn: string;
  summaryEn: string;
  detailsBn: string[];
  detailsEn: string[];
  source: string;
  sourcePage: string;
  publishedYear: number;
  version: string;
  verificationStatus: KnowledgeVerificationStatus;
  automationAllowed: boolean;
  conflictNoteBn?: string;
  conflictNoteEn?: string;
}

export interface DentalAgeRow {
  pairBn: string;
  pairEn: string;
  ageRangeBn: string;
  ageRangeEn: string;
  weightRangeKg: string;
  sourcePage: string;
}

export interface LactationFeedRow {
  breedBn: string;
  breedEn: string;
  weightKg: number;
  milkOutput: string;
  greenGrassKg: string;
  umsG: string;
  riceGruelG: string;
  concentrateG: string;
  sourcePage: string;
}

export interface WaveFormulaRow {
  ingredientBn: string;
  ingredientEn: string;
  valueLabel: string;
  numericPart: number;
}

export interface WaveFeedFormulaRef {
  id: string;
  code: 'F1' | 'F2' | 'F3' | 'MILK_REPLACER' | 'UMS';
  titleBn: string;
  titleEn: string;
  batchLabel: string;
  sourcePage: string;
  verificationStatus: KnowledgeVerificationStatus;
  automationAllowed: boolean;
  warningBn?: string;
  warningEn?: string;
  rows: WaveFormulaRow[];
}

export const WAVE_SOURCE_TITLE = 'Wave Foundation — সহায়িকা: ছাগল পালন প্রশিক্ষণ (ডিসেম্বর ২০২১)';
export const WAVE_VERSION = '2021.12-ref1';

export const DENTAL_AGE_TABLE: DentalAgeRow[] = [
  {
    pairBn: '১ম জোড়া স্থায়ী দাঁত',
    pairEn: '1st permanent pair',
    ageRangeBn: '১৪–১৬ মাস',
    ageRangeEn: '14–16 months',
    weightRangeKg: '12–15 kg',
    sourcePage: 'printed p.15 / PDF p.19',
  },
  {
    pairBn: '২য় জোড়া স্থায়ী দাঁত',
    pairEn: '2nd permanent pair',
    ageRangeBn: '১৮–২১ মাস',
    ageRangeEn: '18–21 months',
    weightRangeKg: '16–17 kg',
    sourcePage: 'printed p.15 / PDF p.19',
  },
  {
    pairBn: '৩য় জোড়া স্থায়ী দাঁত',
    pairEn: '3rd permanent pair',
    ageRangeBn: '২৬–২৮ মাস',
    ageRangeEn: '26–28 months',
    weightRangeKg: '23–25 kg',
    sourcePage: 'printed p.15 / PDF p.19',
  },
  {
    pairBn: '৪র্থ জোড়া স্থায়ী দাঁত',
    pairEn: '4th permanent pair',
    ageRangeBn: 'প্রায় ৩ বছর',
    ageRangeEn: '~3 years',
    weightRangeKg: '30–35 kg',
    sourcePage: 'printed p.15 / PDF p.19',
  },
];

export const LACTATION_FEED_TABLE: LactationFeedRow[] = [
  {
    breedBn: 'অ্যাঙ্গোরা',
    breedEn: 'Angora',
    weightKg: 20,
    milkOutput: '500 g',
    greenGrassKg: '1.5 kg',
    umsG: '-',
    riceGruelG: '300 g',
    concentrateG: '300 g',
    sourcePage: 'printed p.15 / PDF p.19',
  },
  {
    breedBn: 'বারবাড়ি',
    breedEn: 'Barbari',
    weightKg: 25,
    milkOutput: '800 g',
    greenGrassKg: '1.5 kg',
    umsG: '-',
    riceGruelG: '400 g',
    concentrateG: '400 g',
    sourcePage: 'printed p.15 / PDF p.19',
  },
  {
    breedBn: 'রামছাগল',
    breedEn: 'Ram Chagol',
    weightKg: 30,
    milkOutput: '1 kg',
    greenGrassKg: '2.0 kg',
    umsG: '300 g',
    riceGruelG: '500 g',
    concentrateG: '400 g',
    sourcePage: 'printed p.15 / PDF p.19',
  },
  {
    breedBn: 'যমুনাপারি',
    breedEn: 'Jamunapari',
    weightKg: 35,
    milkOutput: '1 kg',
    greenGrassKg: '2.5 kg',
    umsG: '500 g',
    riceGruelG: '500 g',
    concentrateG: '400 g',
    sourcePage: 'printed p.15 / PDF p.19',
  },
  {
    breedBn: 'অ্যালপাইন',
    breedEn: 'Alpine',
    weightKg: 40,
    milkOutput: '1 kg',
    greenGrassKg: '2.5 kg',
    umsG: '650 g',
    riceGruelG: '500 g',
    concentrateG: '400 g',
    sourcePage: 'printed p.15 / PDF p.19',
  },
];

export const WAVE_FEED_FORMULAS: WaveFeedFormulaRef[] = [
  {
    id: 'WF-F1-HOUSEHOLD',
    code: 'F1',
    titleBn: 'F1: পারিবারিক ক্ষুদ্র খামারের দানাদার মিশ্রণ (১০০%)',
    titleEn: 'F1: Household Smallholder Concentrate Mix (100%)',
    batchLabel: '100%',
    sourcePage: 'printed p.16 / PDF p.20',
    verificationStatus: 'Reference Only',
    automationAllowed: false,
    rows: [
      { ingredientBn: 'চালের খুদ', ingredientEn: 'Broken rice (Khud)', valueLabel: '50%', numericPart: 50 },
      { ingredientBn: 'চালের কুঁড়া', ingredientEn: 'Rice polish / bran', valueLabel: '30%', numericPart: 30 },
      { ingredientBn: 'ডালের ভুসি', ingredientEn: 'Pulse husk', valueLabel: '18%', numericPart: 18 },
      { ingredientBn: 'লবণ', ingredientEn: 'Salt', valueLabel: '1.5%', numericPart: 1.5 },
      { ingredientBn: 'ঝিনুক গুঁড়া', ingredientEn: 'Oyster shell powder', valueLabel: '0.5%', numericPart: 0.5 },
    ],
  },
  {
    id: 'WF-F2-ADULT-10KG',
    code: 'F2',
    titleBn: 'F2: বড় ছাগলের সুষম দানাদার মিশ্রণ (১০ কেজি)',
    titleEn: 'F2: Adult Goat Balanced Concentrate (10 kg)',
    batchLabel: '10 kg',
    sourcePage: 'printed p.15–16 / PDF p.19–20',
    verificationStatus: 'Reference Only',
    automationAllowed: false,
    rows: [
      { ingredientBn: 'ছোলা', ingredientEn: 'Chickpea', valueLabel: '1.5 kg (15%)', numericPart: 1.5 },
      { ingredientBn: 'ভাঙা শস্য (ভুট্টা/গম/চাল)', ingredientEn: 'Broken grain', valueLabel: '4.0 kg (40%)', numericPart: 4.0 },
      { ingredientBn: 'গমের ভুসি বা চালের কুঁড়া', ingredientEn: 'Wheat/rice bran', valueLabel: '2.5 kg (25%)', numericPart: 2.5 },
      { ingredientBn: 'সয়াবিন বা অন্যান্য খৈল', ingredientEn: 'Soybean / oilcake', valueLabel: '1.8 kg (18%)', numericPart: 1.8 },
      { ingredientBn: 'লবণ', ingredientEn: 'Salt', valueLabel: '0.15 kg (1.5%)', numericPart: 0.15 },
      { ingredientBn: 'ভিটামিন-মিনারেল', ingredientEn: 'Vitamin-mineral premix', valueLabel: '0.05 kg (0.5%)', numericPart: 0.05 },
    ],
  },
  {
    id: 'WF-F3-KID-10KG',
    code: 'F3',
    titleBn: 'F3: বাচ্চা ছাগলের সুষম দানাদার মিশ্রণ (১০ কেজি)',
    titleEn: 'F3: Goat Kid Balanced Concentrate (10 kg)',
    batchLabel: '10 kg',
    sourcePage: 'printed p.15–16 / PDF p.19–20',
    verificationStatus: 'Reference Only',
    automationAllowed: false,
    rows: [
      { ingredientBn: 'ছোলা', ingredientEn: 'Chickpea', valueLabel: '2.5 kg (25%)', numericPart: 2.5 },
      { ingredientBn: 'ভাঙা শস্য (ভুট্টা/গম/চাল)', ingredientEn: 'Broken grain', valueLabel: '3.5 kg (35%)', numericPart: 3.5 },
      { ingredientBn: 'গমের ভুসি বা চালের কুঁড়া', ingredientEn: 'Wheat/rice bran', valueLabel: '1.7 kg (17%)', numericPart: 1.7 },
      { ingredientBn: 'সয়াবিন বা অন্যান্য খৈল', ingredientEn: 'Soybean / oilcake', valueLabel: '2.0 kg (20%)', numericPart: 2.0 },
      { ingredientBn: 'লবণ', ingredientEn: 'Salt', valueLabel: '0.25 kg (2.5%)', numericPart: 0.25 },
      { ingredientBn: 'ভিটামিন-মিনারেল', ingredientEn: 'Vitamin-mineral premix', valueLabel: '0.05 kg (0.5%)', numericPart: 0.05 },
    ],
  },
  {
    id: 'WF-MILK-REPLACER',
    code: 'MILK_REPLACER',
    titleBn: 'মিল্ক রিপ্লেসার (১০০ ভাগ — বিশেষজ্ঞ যাচাই আবশ্যক)',
    titleEn: 'Milk Replacer (100 parts — Specialist Review Required)',
    batchLabel: '100 parts',
    sourcePage: 'printed p.17 / PDF p.21',
    verificationStatus: 'Needs Review',
    automationAllowed: false,
    warningBn:
      'এটি কেবল ঐতিহাসিক রেফারেন্স; নবজাতক বা বাচ্চাকে অটো-ফিডিংয়ের জন্য ব্যবহার করবেন না। পশুচিকিৎসক বা পুষ্টিবিদের পরামর্শ নিন।',
    warningEn:
      'Reference only — NEVER auto-enable for kid feeding without veterinarian/nutritionist approval.',
    rows: [
      { ingredientBn: 'স্কিম মিল্ক পাউডার', ingredientEn: 'Skim milk powder', valueLabel: '70 parts', numericPart: 70 },
      { ingredientBn: 'চাল/গম/ভুট্টার আটা', ingredientEn: 'Rice/wheat/maize flour', valueLabel: '20 parts', numericPart: 20 },
      { ingredientBn: 'সয়াবিন তেল', ingredientEn: 'Soybean oil', valueLabel: '7 parts', numericPart: 7 },
      { ingredientBn: 'লবণ', ingredientEn: 'Salt', valueLabel: '1.25 parts', numericPart: 1.25 },
      { ingredientBn: 'ডিসিপি পাউডার', ingredientEn: 'DCP powder', valueLabel: '1.25 parts', numericPart: 1.25 },
      { ingredientBn: 'ভিটামিন-মিনারেল প্রিমিক্স', ingredientEn: 'Vitamin-mineral premix', valueLabel: '0.5 part', numericPart: 0.5 },
    ],
  },
  {
    id: 'WF-UMS-REF',
    code: 'UMS',
    titleBn: 'ইউ.এম.এস (UMS) মিশ্রণ — বিষক্রিয়া ঝুঁকি সতর্কতা',
    titleEn: 'UMS (Urea-Molasses-Straw) Mix — Toxicity Caution',
    batchLabel: '850 g liquid mix',
    sourcePage: 'printed p.17 / PDF p.21',
    verificationStatus: 'Veterinary Review Required',
    automationAllowed: false,
    warningBn:
      'সতর্কতা: ইউরিয়া অতিরিক্ত বা ভুলভাবে খাওয়ালে ছাগলের তীব্র বিষক্রিয়া ও মৃত্যু হতে পারে। অটো-ফিডিং সম্পূর্ণ বন্ধ; কেবল বিশেষজ্ঞের তত্ত্বাবধানে প্রয়োগ করুন।',
    warningEn:
      'Caution: Improper urea dosing causes fatal toxicity. Auto-feeding is strictly DISABLED; use only under specialist supervision.',
    rows: [
      { ingredientBn: 'চিটাগুড়', ingredientEn: 'Molasses', valueLabel: '220 g', numericPart: 220 },
      { ingredientBn: 'ইউরিয়া', ingredientEn: 'Urea', valueLabel: '30 g', numericPart: 30 },
      { ingredientBn: 'পানি', ingredientEn: 'Water', valueLabel: '600 g', numericPart: 600 },
    ],
  },
];

export const WAVE_DISEASE_REFERENCES: Array<{
  id: string;
  nameBn: string;
  nameEn: string;
  category: 'viral' | 'bacterial' | 'parasite' | 'digestive' | 'other';
  keySymptomsBn: string;
  keySymptomsEn: string;
  preventionBn: string;
  preventionEn: string;
  sourcePage: string;
}> = [
  { id: 'WF-DIS-01', nameBn: 'এনথ্রাক্স (তড়কা)', nameEn: 'Anthrax', category: 'bacterial', keySymptomsBn: 'হঠাৎ উচ্চ জ্বর (১০৮°ফা পর্যন্ত), পেট ফাঁপা, কাঁপুনি, মৃত্যুর পর কালো রক্ত', keySymptomsEn: 'High fever, bloat, tremors, dark unclotted blood after death', preventionBn: 'নিয়মিত তড়কা টিকা ও মৃত পশু মাটিতে পুঁতে ফেলা', preventionEn: 'Anthrax vaccine & deep burial (never open carcass)', sourcePage: 'p.25, p.28' },
  { id: 'WF-DIS-02', nameBn: 'চর্মরোগ / চর্মপ্রদাহ', nameEn: 'Dermatitis / Skin Disease', category: 'other', keySymptomsBn: 'লোম পড়া, ত্বক শক্ত ও চুলকানি, লালচে ফোলা', keySymptomsEn: 'Hair loss, thickened itchy skin, redness', preventionBn: 'পরিষ্কার শুকনো ঘর ও দ্রুত আলাদা করে চিকিৎসা', preventionEn: 'Clean dry housing & isolate affected animals', sourcePage: 'p.25, p.31–32' },
  { id: 'WF-DIS-03', nameBn: 'বসন্ত রোগ (Goat Pox)', nameEn: 'Goat Pox', category: 'viral', keySymptomsBn: 'জ্বর, সারা শরীরে ফোস্কা, নাক-মুখ থেকে লালা, শ্বাসকষ্ট', keySymptomsEn: 'Fever, skin blisters, discharge, respiratory distress', preventionBn: 'গোট পক্স টিকা ও শুকনো পরিষ্কার পরিবেশ', preventionEn: 'Goat pox vaccination & hygienic dry shed', sourcePage: 'p.25–26' },
  { id: 'WF-DIS-04', nameBn: 'ক্ষুরারোগ (FMD)', nameEn: 'Foot-and-Mouth Disease (FMD)', category: 'viral', keySymptomsBn: 'জ্বর (১০৪–১০৫°ফা), মুখ ও খুরের মাঝে ফোস্কা, লালা ও খোঁড়ানো', keySymptomsEn: 'Fever, oral/hoof blisters, drooling, lameness', preventionBn: 'FMD টিকা ও সংক্রামিত পশু কোয়ারেন্টাইন', preventionEn: 'FMD vaccine & strict quarantine', sourcePage: 'p.26' },
  { id: 'WF-DIS-05', nameBn: 'পিপিআর (PPR)', nameEn: 'Peste des Petits Ruminants (PPR)', category: 'viral', keySymptomsBn: 'জ্বর, নাক-চোখ থেকে পানি, মুখের ঘা ও পাতলা পায়খানা', keySymptomsEn: 'Fever, nasal/ocular discharge, mouth sores, diarrhea', preventionBn: 'সময়মতো PPR টিকা ও রিং ভ্যাকসিনেশন', preventionEn: 'Timely PPR vaccination & ring vaccination', sourcePage: 'p.27' },
  { id: 'WF-DIS-06', nameBn: 'নিউমোনিয়া', nameEn: 'Pneumonia', category: 'bacterial', keySymptomsBn: 'কাশি, শ্বাসকষ্ট, নাক দিয়ে সর্দি ও গড়গড় শব্দ, জ্বর', keySymptomsEn: 'Cough, dyspnea, nasal discharge, crackling breath', preventionBn: 'বৃষ্টি ও ঠান্ডা বাতাস থেকে সুরক্ষা', preventionEn: 'Protect from rain, dampness & cold drafts', sourcePage: 'p.27, p.30' },
  { id: 'WF-DIS-07', nameBn: 'ওলান প্রদাহ (Mastitis)', nameEn: 'Mastitis', category: 'bacterial', keySymptomsBn: 'ওলান লাল হয়ে ফোলা, ব্যথা, দুধের রঙ পরিবর্তন', keySymptomsEn: 'Swollen painful udder, altered milk color', preventionBn: 'টিট ডিপ ও পরিষ্কার দুধ দোহন', preventionEn: 'Teat dipping & hygienic milking', sourcePage: 'p.27–29' },
  { id: 'WF-DIS-08', nameBn: 'ককসিডিওসিস / রক্ত আমাশয়', nameEn: 'Coccidiosis / Bloody Dysentery', category: 'parasite', keySymptomsBn: 'রক্ত মিশ্রিত পায়খানা, দুর্বলতা, ক্ষুধামন্দা', keySymptomsEn: 'Bloody stool, weakness, low appetite', preventionBn: 'পরিষ্কার শুকনো মেঝে ও বিশুদ্ধ পানি', preventionEn: 'Dry clean bedding & clean water', sourcePage: 'p.28, p.31' },
  { id: 'WF-DIS-09', nameBn: 'গলাফুলা রোগ (HS)', nameEn: 'Hemorrhagic Septicemia (HS)', category: 'bacterial', keySymptomsBn: 'জ্বর, গলা ও গলকম্বল ফোলা, শ্বাসে গড়গড় শব্দ', keySymptomsEn: 'Fever, throat swelling, rattling breathing', preventionBn: 'নিয়মিত HS টিকা ও পুষ্টিকর খাদ্য', preventionEn: 'HS vaccine & good nutrition', sourcePage: 'p.29' },
  { id: 'WF-DIS-10', nameBn: 'কলিজায় পাতা কৃমি (Liver Fluke)', nameEn: 'Liver Fluke (Fascioliasis)', category: 'parasite', keySymptomsBn: 'বদহজম, রক্তশূন্যতা, থুতনির নিচে পানি জমা (bottle jaw)', keySymptomsEn: 'Anemia, bottle jaw edema, weight loss', preventionBn: 'নিচু ভেজা জমির ঘাস এড়ানো ও শামুক নিয়ন্ত্রণ', preventionEn: 'Avoid wet marshy grass & snail control', sourcePage: 'p.23–24, p.30' },
  { id: 'WF-DIS-11', nameBn: 'পেট ফাঁপা (Bloat)', nameEn: 'Ruminal Bloat / Tympany', category: 'digestive', keySymptomsBn: 'পেটের বাম দিক ফুলে ঢোলের মতো শব্দ, অস্থিরতা, শ্বাসকষ্ট', keySymptomsEn: 'Distended left flank, drum sound, restlessness', preventionBn: 'হঠাৎ বেশি দানাদার বা ভেজা কচি ঘাস না খাওয়ানো', preventionEn: 'Avoid sudden grain overload or wet young grass', sourcePage: 'p.32' },
  { id: 'WF-DIS-12', nameBn: 'বদহজম (Indigestion)', nameEn: 'Simple Indigestion', category: 'digestive', keySymptomsBn: 'অরুচি, জাবর কাটা বন্ধ, শক্ত ও কম পায়খানা', keySymptomsEn: 'Appetite loss, stopped rumination, hard stool', preventionBn: 'হঠাৎ খাদ্য পরিবর্তন না করা ও পর্যাপ্ত পানি', preventionEn: 'Gradual feed changes & clean water', sourcePage: 'p.32' },
  { id: 'WF-DIS-13', nameBn: 'ডায়রিয়া', nameEn: 'Diarrhea', category: 'digestive', keySymptomsBn: 'ঘন ঘন পাতলা দুর্গন্ধযুক্ত পায়খানা, পানিশূন্যতা', keySymptomsEn: 'Frequent watery foul stool, dehydration', preventionBn: 'পরিষ্কার পাত্র, কলোস্ট্রাম ও বিশুদ্ধ পানি', preventionEn: 'Clean troughs, colostrum & safe water', sourcePage: 'p.33' },
  { id: 'WF-DIS-14', nameBn: 'উকুন / আঠালি / চুলচুলি', nameEn: 'Lice, Ticks & Mites', category: 'parasite', keySymptomsBn: 'শরীরে চুলকানি, লোম নষ্ট, রক্তশূন্যতা ও ওজন হ্রাস', keySymptomsEn: 'Itching, hair damage, anemia, weight loss', preventionBn: 'ঘর পরিষ্কার ও ভেট অনুমোদিত বাহ্যিক পরজীবী নিয়ন্ত্রণ', preventionEn: 'Clean housing & vet-approved ectoparasite control', sourcePage: 'p.22, p.24' },
];

export const WAVE_KNOWLEDGE_BASE: KnowledgeBaseEntry[] = [
  {
    id: 'WF-KB-HOUSING-SPACE',
    category: 'housing',
    titleBn: 'ছাগলের বাসস্থানের মেঝের মাপ ও মাচা ঘর',
    titleEn: 'Goat Housing Floor Space & Slatted Floor (Macha)',
    species: 'goat',
    breed: 'All / Black Bengal',
    ageOrWeightRange: '0–2 mo, 2–4 mo, >4 mo, adult',
    summaryBn: 'আলো-বাতাসযুক্ত উঁচু মাচা ঘর (উচ্চতা ৭ ফুট, মাচা ১.৫ ফুট উপরে)।',
    summaryEn: 'Elevated slatted-floor housing (7 ft roof height, 1.5 ft raised macha).',
    detailsBn: [
      'জন্ম থেকে ২ মাস: প্রতিটি বাচ্চার জন্য ৫ বর্গফুট',
      '২ থেকে ৪ মাস: প্রতিটি ছাগলের জন্য ৫–৬ বর্গফুট',
      '৪ মাসের পর ওজন অনুযায়ী: ৭–১০ বর্গফুট',
      'রাত্রিযাপনের রেফারেন্স: ১২–১৫ বর্গফুট',
    ],
    detailsEn: [
      '0–2 months: 5 sq ft per kid',
      '2–4 months: 5–6 sq ft per goat',
      '>4 months (age/weight basis): 7–10 sq ft',
      'Overnight housing reference: 12–15 sq ft',
    ],
    source: WAVE_SOURCE_TITLE,
    sourcePage: 'printed p.11–12 / PDF p.15–16',
    publishedYear: 2021,
    version: WAVE_VERSION,
    verificationStatus: 'Reference Only',
    automationAllowed: false,
  },
  {
    id: 'WF-KB-SHED-COST-2021',
    category: 'business_model',
    titleBn: '১০টি মা-ছাগলের ঘর নির্মাণের ২০২১ সালের নমুনা ব্যয়',
    titleEn: '10-Doe Shed Sample Construction Cost (2021 Historical)',
    species: 'goat',
    breed: 'Black Bengal / Smallholder',
    ageOrWeightRange: '10 adult does (120–150 sq ft)',
    summaryBn: 'মোট ১৪,২৬৭ টাকা (২০২১ সালের ঐতিহাসিক মূল্য; বর্তমান বাজারদর ভিন্ন)।',
    summaryEn: 'Total BDT 14,267 (2021 historical sample; current market rates differ).',
    detailsBn: [
      'মাপ: ১২–১৫ ফুট × ১০ ফুট = ১২০–১৫০ বর্গফুট',
      'টিন ৭ ফুটের ১২টি: ৩,২৬৭ টাকা | বাঁশ ২০টি: ৫,০০০ টাকা',
      'মজুরী (১০ জন × ৫০০): ৫,০০০ টাকা | অন্যান্য: ১,০০০ টাকা',
      'সম্ভাব্য স্থায়িত্ব: ৫ বছর',
    ],
    detailsEn: [
      'Dimensions: 12–15 ft × 10 ft = 120–150 sq ft',
      '7 ft tin sheets (12 pcs): BDT 3,267 | Bamboo (20 pcs): BDT 5,000',
      'Labor (10 × 500): BDT 5,000 | Other: BDT 1,000',
      'Estimated structural life: 5 years',
    ],
    source: WAVE_SOURCE_TITLE,
    sourcePage: 'printed p.12 / PDF p.16',
    publishedYear: 2021,
    version: WAVE_VERSION,
    verificationStatus: 'Reference Only',
    automationAllowed: false,
  },
  {
    id: 'WF-KB-NEWBORN-CARE',
    category: 'newborn_care',
    titleBn: 'নবজাতক ও দুগ্ধদানকারী ছাগীর বিশেষ যত্ন',
    titleEn: 'Newborn Kid & Lactating Doe Care',
    species: 'goat',
    breed: 'All',
    ageOrWeightRange: '0–6 months / lactating',
    summaryBn: 'জন্মের পর শরীর শুকানো, ২ ইঞ্চি নাভি রেখে অ্যান্টিসেপটিক, দিনে ৭০০–১২০০ গ্রাম দুধের রেফারেন্স।',
    summaryEn: 'Dry newborn immediately, cut cord at 2 inches with antiseptic, 700–1200 g/day milk ref.',
    detailsBn: [
      'নাভি থেকে ২ ইঞ্চি রেখে কেটে অ্যান্টিসেপটিক পাউডার ব্যবহার',
      'বাচ্চাকে শুকনো ও উষ্ণ নিরাপদ স্থানে রাখা',
      'দুগ্ধবতী মায়ের ওলান পরিষ্কার ও সুষম খাদ্য নিশ্চিত করা',
      '৫–৬ মাস বয়সে কৃমিনাশক পর্যালোচনার রেফারেন্স (ভেটেরিনারি অনুমোদনসহ)',
    ],
    detailsEn: [
      'Leave 2 in umbilical cord & apply antiseptic powder',
      'Keep kid dry, warm, and safe from predators/water',
      'Keep lactating doe udder clean & ensure balanced feed',
      'Deworming review ref at 5–6 months (vet approval required)',
    ],
    source: WAVE_SOURCE_TITLE,
    sourcePage: 'printed p.13 / PDF p.17',
    publishedYear: 2021,
    version: WAVE_VERSION,
    verificationStatus: 'Reference Only',
    automationAllowed: false,
  },
  {
    id: 'WF-KB-NUTRIENTS-6',
    category: 'nutrition',
    titleBn: 'ছাগলের খাদ্যের ৬টি মূল উপাদান',
    titleEn: 'Six Core Nutrient Classes for Goats',
    species: 'goat',
    breed: 'All',
    ageOrWeightRange: 'All ages',
    summaryBn: 'শ্বেতসার, আমিষ, স্নেহ, খনিজ, ভিটামিন ও বিশুদ্ধ পানি।',
    summaryEn: 'Carbohydrates, protein, fats, minerals, vitamins, and clean water.',
    detailsBn: [
      'খাদ্য ২ প্রকার: আঁশ জাতীয় (ঘাস/লতাপাতা/খড়) ও দানাদার জাতীয়',
      'দানাদার খাদ্য ওজনভেদে দুগ্ধবতী ছাগীতে ৩৫০–১১০০ গ্রাম/দিন রেফারেন্স',
      'পাঁঠার রেফারেন্স: ৫০০ গ্রাম দানাদার + ১.৫–২.৫ কেজি আঁশ',
      'বাচ্চার রেফারেন্স: ১০০ গ্রাম দানাদার + ০.২–০.৫ কেজি কচি ঘাস',
    ],
    detailsEn: [
      '2 feed classes: roughage (grass/leaves/straw) & concentrate',
      'Lactating doe ref: 350–1100 g concentrate/day by weight',
      'Buck ref: 500 g concentrate + 1.5–2.5 kg roughage',
      'Kid ref: 100 g concentrate + 0.2–0.5 kg tender grass',
    ],
    source: WAVE_SOURCE_TITLE,
    sourcePage: 'printed p.14–16 / PDF p.18–20',
    publishedYear: 2021,
    version: WAVE_VERSION,
    verificationStatus: 'Reference Only',
    automationAllowed: false,
  },
  {
    id: 'WF-KB-HEAT-BREEDING',
    category: 'breeding',
    titleBn: 'ছাগীর হিট সাইকেল, প্রজনন মৌসুম ও গর্ভধারণকাল',
    titleEn: 'Doe Heat Cycle, Peak Breeding Season & Gestation',
    species: 'goat',
    breed: 'Black Bengal & Local',
    ageOrWeightRange: '4–6 mo puberty, adult buck >12 mo',
    summaryBn: 'হিট চক্র ১২–২১ দিন, গর্ভধারণকাল ১৪৫–১৪৮ দিন, প্রসবোত্তর হিট ৯০–১২০ দিন, সুস্থ পাঁঠা সপ্তাহে ৪–৫ বার।',
    summaryEn: 'Heat cycle 12–21d, gestation 145–148d, post-delivery heat 90–120d, buck 4–5 matings/week.',
    detailsBn: [
      'পৃষ্ঠা ১৮: সেপ্টেম্বর–নভেম্বর বেশি গরম হয়',
      'পৃষ্ঠা ১৯: ব্ল্যাক বেঙ্গল মে–অক্টোবর বেশি গরম হয়',
      'লক্ষণ দেখা দেওয়ার ১২–১৪ ঘণ্টার মধ্যে পাল দেওয়ার রেফারেন্স',
    ],
    detailsEn: [
      'Page 18 notes Sep–Nov as peak heat season',
      'Page 19 notes May–Oct for Black Bengal goats',
      'Mating window reference: 12–14 hrs after heat onset',
    ],
    source: WAVE_SOURCE_TITLE,
    sourcePage: 'printed p.18–19 / PDF p.22–23',
    publishedYear: 2021,
    version: WAVE_VERSION,
    verificationStatus: 'Conflicting Information',
    automationAllowed: false,
    conflictNoteBn:
      'একই ম্যানুয়ালে মৌসুমের দুটি ভিন্ন তথ্য আছে (পৃ.১৮: সেপ্টেম্বর–নভেম্বর বনাম পৃ.১৯: মে–অক্টোবর)। স্থানীয় খামারের অভিজ্ঞতা অনুযায়ী পর্যবেক্ষণ করুন।',
    conflictNoteEn:
      'Internal manual conflict: p.18 states Sep–Nov peak heat while p.19 states May–Oct for Black Bengal.',
  },
  {
    id: 'WF-KB-10-GOAT-BUDGET-2021',
    category: 'business_model',
    titleBn: '১০টি ছাগলের ১ বছরের নমুনা আয়-ব্যয় (২০২১)',
    titleEn: '10-Goat 1-Year Sample Project Budget (2021 Historical)',
    species: 'goat',
    breed: 'Black Bengal',
    ageOrWeightRange: '10 does / 1-year model',
    summaryBn: 'মোট ব্যয় ৯১,৮২৫ টাকা | সম্ভাব্য আয় ১,৫০,০০০ টাকা | সম্ভাব্য লাভ ৫৮,১৭৫ টাকা (২০২১ রেফারেন্স)।',
    summaryEn: 'Total cost BDT 91,825 | Est. income BDT 150,000 | Est. profit BDT 58,175 (2021 ref).',
    detailsBn: [
      'মূলধন ব্যয় (ঘর): ১৫,০০০ টাকা',
      'বিনিয়োগ ব্যয় (১০টি ছাগল ও পরিবহন): ৪১,৫০০ টাকা',
      'পরিচালনা ব্যয় (খাদ্য ও চিকিৎসা): ৫০,৩২৫ টাকা',
      'এটি ২০২১ সালের নমুনা; বর্তমান দাম দিয়ে সিমুলেটরে পুনরায় হিসাব করুন।',
    ],
    detailsEn: [
      'Capital cost (shed): BDT 15,000',
      'Investment (10 goats + transport): BDT 41,500',
      'Operating cost (feed + health): BDT 50,325',
      'Historical 2021 estimate; re-run in Expansion Simulator with current prices.',
    ],
    source: WAVE_SOURCE_TITLE,
    sourcePage: 'printed p.21 / PDF p.25',
    publishedYear: 2021,
    version: WAVE_VERSION,
    verificationStatus: 'Reference Only',
    automationAllowed: false,
  },
  {
    id: 'WF-KB-DISEASES-MEDICAL-GUARD',
    category: 'disease',
    titleBn: 'ম্যানুয়ালের রোগ ও ওষুধের মাত্রা — অটো-প্রেসক্রিপশন নিষিদ্ধ',
    titleEn: 'Manual Disease & Dosage Safety Guard (No Auto-Prescription)',
    species: 'goat',
    breed: 'All',
    ageOrWeightRange: 'All ages',
    summaryBn: 'ম্যানুয়ালের পৃষ্ঠা ২৩–৩৩-এ বর্ণিত অ্যান্টিবায়োটিক/ইনজেকশন/ট্যাবলেটের মাত্রাগুলো কেবল ঐতিহাসিক পাঠ্য তথ্য।',
    summaryEn: 'Drug dosages listed in printed pp.23–33 are strictly historical textbook references.',
    detailsBn: [
      'কোনো ওষুধের মাত্রা স্বয়ংক্রিয়ভাবে অ্যানিমেল রেকর্ডে বসানো হয় না।',
      'এনথ্রাক্স, PPR, FMD, HS, নিউমোনিয়া বা বিষক্রিয়ায় অবিলম্বে রেজিস্টার্ড ভেটেরিনারি সার্জনের পরামর্শ নিন।',
      'প্রকৃত ব্যবহারের আগে মেয়াদ, উইথড্রয়াল পিরিয়ড ও ওজনভেদে ডোজ যাচাই করুন।',
    ],
    detailsEn: [
      'No manual dosage is ever auto-applied to animal medical records.',
      'Consult a registered veterinary surgeon immediately for Anthrax, PPR, FMD, HS, pneumonia, or poisoning.',
      'Always verify expiry, withdrawal period, and weight-based dosage before administering any drug.',
    ],
    source: WAVE_SOURCE_TITLE,
    sourcePage: 'printed p.22–33 / PDF p.26–37',
    publishedYear: 2021,
    version: WAVE_VERSION,
    verificationStatus: 'Veterinary Review Required',
    automationAllowed: false,
  },
];
