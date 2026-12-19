export type AppLanguage = 'bn' | 'en';
export type ThemeMode = 'system' | 'light' | 'dark';
export type UserRole = 'admin' | 'manager' | 'worker';

export type NavSection =
  | 'dashboard'
  | 'animals'
  | 'poultry'
  | 'health'
  | 'breeding'
  | 'growth'
  | 'feed'
  | 'fodder'
  | 'finance'
  | 'sales'
  | 'inventory'
  | 'workers'
  | 'dairy'
  | 'egg_hatchery'
  | 'ai_advisor'
  | 'simulator'
  | 'reports'
  | 'notifications'
  | 'operations'
  | 'automation'
  | 'sharing'
  | 'security_backup'
  | 'settings';

export interface SpeciesDefinition {
  id: string;
  nameBn: string;
  nameEn: string;
  category: 'livestock' | 'poultry';
  gestationOrIncubationDays: number;
  dailyFeedKgPerAnimal: number;
  dailyFodderKgPerAnimal: number;
  sqFtPerAnimal: number;
  breeds: string[];
  isCustom?: boolean;
}

export interface FarmProfile {
  id: string;
  name: string;
  address: string;
  ownerName: string;
  phone?: string;
  farmType?: string;
  landArea?: number;
  landUnit?: string;
  logoDataUrl?: string;
  createdAt: string;
  isCopyOf?: string;
  copyMode?: 'independent' | 'live_sync';
}

export interface AnimalMedia {
  id: string;
  type: 'image' | 'video';
  dataUrl: string;
  caption?: string;
  addedAt: string;
}

export interface AnimalDocument {
  id: string;
  farmId: string;
  animalId: string;
  title: string;
  docType: 'vet_report' | 'lab_test' | 'purchase_receipt' | 'certificate' | 'other';
  date: string;
  notes: string;
  fileDataUrl?: string;
  fileName?: string;
}

export type AnimalStatus =
  | 'active'
  | 'sick'
  | 'quarantine'
  | 'pregnant'
  | 'sold'
  | 'deceased';

export interface AnimalRecord {
  id: string; // Permanent Read-Only Unique ID e.g. TAF-GT-000001
  uuid: string; // Globally unique immutable UUID
  farmId: string;
  speciesId: string;
  breed: string;
  name: string;
  gender: 'male' | 'female';
  color: string;
  dob: string;
  birthWeightKg: number;
  currentWeightKg: number;
  purchaseDate: string;
  purchasePrice: number;
  estimatedMarketValue: number;
  motherId: string;
  fatherId: string;
  owner: string;
  location: string;
  heightCm?: number;
  bcs?: number; // Body Condition Score 1.0 - 5.0
  birthPlace?: string;
  specialMarks?: string;
  isApproxDob?: boolean;
  isQurbaniReady?: boolean;
  sellerInfo?: string;
  originType?: 'farm_born' | 'purchased' | 'transfer';
  priorVacHistoryStatus?: 'known' | 'partial' | 'unknown';
  priorDiseaseHistory?: string;
  priorTreatmentHistory?: string;
  shedId?: string;
  penId?: string;
  status: AnimalStatus;
  archived?: boolean;
  linkedBatchId?: string;
  saleDate?: string;
  salePrice?: number;
  buyerName?: string;
  deathDate?: string;
  deathCause?: string;
  notes: string;
  media: AnimalMedia[];
  transferHistory: Array<{
    date: string;
    from: string;
    to: string;
    note: string;
  }>;
  createdAt: string;
}

export interface BreedingRecord {
  id: string;
  farmId: string;
  speciesId: string;
  damId: string; // Mother
  sireId: string; // Father
  heatDate: string;
  nextHeatDate: string;
  breedingDate: string;
  expectedDeliveryDate: string;
  isPregnant: boolean;
  outcome: 'ongoing' | 'success' | 'failed';
  birthDate?: string;
  offspringCount: number;
  offspringGenders: string;
  offspringBirthWeightKg: number;
  offspringIds: string[];
  notes: string;
}

export interface HealthRecord {
  id: string;
  farmId: string;
  animalId: string;
  diseaseName: string;
  details: string;
  symptoms: string;
  startDate: string;
  temperatureC?: number;
  treatmentDetails: string;
  medicineName: string;
  genericName?: string;
  brandName?: string;
  route?: 'im' | 'iv' | 'oral' | 'sc' | 'topical';
  withdrawalDays?: number;
  severity?: 'mild' | 'moderate' | 'severe';
  medicineInventoryId?: string;
  medicineQtyUsed?: number;
  medicinePhoto?: string;
  medicineInfo: string;
  dose: string;
  durationDays: number;
  schedule: string;
  vetName: string;
  vetPhone: string;
  medicineCost?: number;
  treatmentCost?: number;
  cost: number;
  recoveryDate: string;
  recoveryDays?: number;
  treatmentOutcome?: 'ongoing' | 'recovered' | 'chronic' | 'referred' | 'deceased';
  sickFeedIntake: string;
  sickWaterIntake: string;
  quarantine: boolean;
  quarantinePen: string;
  followUpDate: string;
  isEmergency: boolean;
  doseScheduleLogs?: Array<{
    id: string;
    date: string;
    status: 'given' | 'pending' | 'missed';
    note?: string;
  }>;
  media?: AnimalMedia[];
}

export interface VaccinationRecord {
  id: string;
  farmId: string;
  targetType: 'animal' | 'poultry';
  targetId: string;
  vaccineId?: string;
  vaccineName: string;
  date: string;
  nextDueDate: string;
  withdrawalDays?: number;
  inventoryId?: string;
  qtyUsed?: number;
  cost: number;
  serviceCost?: number;
  batchLot?: string;
  manufacturer?: string;
  expiryDate?: string;
  prescriptionNote?: string;
  observation?: string;
  photoDataUrl?: string;
  idempotencyKey?: string;
  vialsOpened?: number;
  wastedDoses?: number;
  doseNumber?: number;
  notes: string;
}

export interface DewormingRecord {
  id: string;
  farmId: string;
  animalId: string;
  medicineName: string;
  date: string;
  nextDueDate: string;
  cost: number;
  notes: string;
}

export interface WeightRecord {
  id: string;
  farmId: string;
  animalId: string;
  date: string;
  weightKg: number;
  feedUsedKg: number;
  feedCost: number;
  notes: string;
}

export interface FeedFormulaIngredient {
  name: string;
  percent: number;
  proteinPct: number;
  energyKcalPerKg: number;
  costPerKg: number;
  dryMatterPct?: number;
  fibrePct?: number;
  calciumPct?: number;
  phosphorusPct?: number;
  roleNote?: string;
}

export interface FeedFormula {
  id: string;
  farmId: string;
  name: string;
  targetSpecies: string;
  ingredients: FeedFormulaIngredient[];
  verificationStatus?: 'verified' | 'unverified_reference';
  expectedTotalKg?: number;
  validationWarningBn?: string;
  validationWarningEn?: string;
  claimNoticeBn?: string;
  claimNoticeEn?: string;
  notes: string;
}

export interface FeedMixLog {
  id: string;
  farmId: string;
  formulaId: string;
  formulaName: string;
  date: string;
  batchKg: number;
  actualIngredientSumKg: number;
  wastageKg: number;
  totalCost: number;
  deductedFromStock: boolean;
  notes: string;
}

export interface FeedRecipeVersion {
  id: string;
  farmId: string;
  formulaId: string;
  version: number;
  savedAt: string;
  summary: string;
  ingredients: FeedFormulaIngredient[];
}

export interface FeedLog {
  id: string;
  farmId: string;
  animalId: string; // can be animal ID or 'ALL'
  category: 'grass' | 'straw' | 'concentrate' | 'other';
  feedName: string;
  inventoryId?: string;
  quantityKg: number;
  proteinPct: number;
  energyKcalPerKg: number;
  cost: number;
  wasteKg: number;
  date: string;
  notes: string;
}

export interface FodderPlot {
  id: string;
  farmId: string;
  plotName: string;
  areaDecimal: number; // শতক
  grassVariety: string; // পাকচং, নেপিয়ার, etc.
  plantingDate: string;
  seedOrCuttingQty: string;
  rotationDays: number; // 50-60 configurable
  lastHarvestDate: string;
  nextHarvestDate: string;
  notes: string;
}

export interface FodderOperation {
  id: string;
  farmId: string;
  plotId: string;
  type: 'harvest' | 'irrigation' | 'fertilizer' | 'sale';
  date: string;
  quantityKg: number;
  details: string;
  cost: number;
  revenue: number;
  nextDueDate?: string;
}

export interface SilageBatch {
  id: string;
  farmId: string;
  batchName: string;
  date: string;
  quantityKg: number;
  expiryDate: string;
  cost: number;
  notes: string;
}

export interface PoultryBatch {
  id: string;
  farmId: string;
  batchCode: string;
  speciesId: string;
  birdType: 'Broiler' | 'Layer' | 'Sonali' | 'Desi' | 'Duck' | 'Pigeon' | 'Quail' | 'Custom';
  breed: string;
  startDate: string;
  initialCount: number;
  purchaseCost: number;
  biosecurityNotes: string;
  status: 'active' | 'closed';
  saleRevenue: number;
}

export interface PoultryDailyLog {
  id: string;
  farmId: string;
  batchId: string;
  date: string;
  feedKg: number;
  feedCost: number;
  avgWeightKg: number;
  mortalityCount: number;
  tempC: number;
  humidityPct: number;
  medicineCost: number;
  notes: string;
}

export interface EggLog {
  id: string;
  farmId: string;
  batchId: string;
  date: string;
  goodEggs: number;
  brokenEggs: number;
  spoiledEggs: number;
  soldEggs: number;
  salePriceTotal: number;
  productionCost: number;
}

export interface IncubatorBatch {
  id: string;
  farmId: string;
  batchName: string;
  speciesId: string;
  setDate: string;
  eggCount: number;
  expectedHatchDate: string;
  tempC: number;
  humidityPct: number;
  hatchedCount: number;
  chickSaleRevenue: number;
  cost: number;
  status: 'incubating' | 'hatched';
}

export interface DairyLog {
  id: string;
  farmId: string;
  animalId: string;
  date: string;
  morningLiters: number;
  noonLiters?: number;
  eveningLiters: number;
  soldLiters: number;
  calfConsumedLiters?: number;
  familyConsumedLiters?: number;
  spoiledLiters?: number;
  pricePerLiter: number;
  productionCost: number;
  buyerName: string;
  paidAmount: number;
  lactationStage: string;
}

export interface FinanceTx {
  id: string;
  farmId: string;
  kind: 'income' | 'expense' | 'loan' | 'receivable';
  category: string;
  description: string;
  amount: number;
  paidAmount: number;
  date: string;
  dueDate?: string;
  party: string;
  linkedAnimalId?: string;
  linkedBatchId?: string;
  status: 'paid' | 'partial' | 'pending';
  accountType?: 'cash' | 'bank' | 'mobile';
  sourceModule?: string;
  sourceRecordId?: string;
}

export interface BudgetItem {
  id: string;
  farmId: string;
  month: string; // YYYY-MM
  category: string;
  plannedAmount: number;
}

export interface SaleRecord {
  id: string;
  farmId: string;
  itemType: 'animal' | 'poultry' | 'milk' | 'egg' | 'fodder' | 'other';
  linkedId: string;
  title: string;
  buyerName: string;
  buyerPhone: string;
  sellerName: string;
  date: string;
  price: number;
  paidAmount: number;
  notes: string;
  adPhoto?: string;
}

export interface MarketPriceRecord {
  id: string;
  farmId: string;
  speciesName: string;
  marketName: string;
  date: string;
  pricePerUnit: number;
  unit: string;
}

export interface InventoryItem {
  id: string;
  farmId: string;
  category: 'feed' | 'medicine' | 'vaccine' | 'medical_supply' | 'agro_supply' | 'equipment';
  name: string;
  barcode: string;
  quantity: number;
  unit: string;
  minAlertQty: number;
  unitCost: number;
  expiryDate: string;
  supplierName: string;
  supplierPhone: string;
  purchaseDate: string;
  serviceDate: string;
  repairHistory: string;
}

export interface StockMovement {
  id: string;
  farmId: string;
  inventoryId: string;
  itemName: string;
  direction: 'in' | 'out';
  quantity: number;
  date: string;
  reason: string;
  totalCost: number;
}

export interface WorkerProfile {
  id: string;
  farmId: string;
  name: string;
  phone: string;
  roleTitle: string;
  accessLevel: UserRole;
  photoDataUrl?: string;
  monthlySalary: number;
  advanceTaken: number;
  paidSalary: number;
  leaveDaysTaken: number;
  joinDate: string;
}

export interface WorkerAttendance {
  id: string;
  farmId: string;
  workerId: string;
  date: string;
  status: 'present' | 'absent' | 'leave' | 'half_day' | 'overtime';
  overtimeHours?: number;
  note: string;
}

export interface FarmTask {
  id: string;
  farmId: string;
  title: string;
  category: 'feeding' | 'cleaning' | 'observation' | 'health' | 'other';
  assignedWorkerId: string;
  dueDate: string;
  priority: 'low' | 'medium' | 'high';
  status: 'pending' | 'in_progress' | 'completed';
  completedAt?: string;
  notes: string;
}

export interface CustomReminder {
  id: string;
  farmId: string;
  animalId?: string;
  title: string;
  dueDate: string;
  category: string;
  notes: string;
  done: boolean;
}

export interface NotificationHistoryItem {
  id: string;
  farmId: string;
  title: string;
  detail: string;
  severity: 'info' | 'warning' | 'urgent';
  dueDate: string;
  timestamp: string;
  read: boolean;
}

export interface AuditLogEntry {
  id: string;
  farmId: string;
  timestamp: string;
  actorRole: UserRole;
  action: 'create' | 'update' | 'delete' | 'restore' | 'transfer' | 'security';
  module: string;
  summary: string;
  animalId?: string;
  animalName?: string;
  oldValue?: string;
  newValue?: string;
  pinVerified?: boolean;
}

export interface TrashItem {
  id: string;
  farmId: string;
  deletedAt: string;
  collection: keyof FarmDataCollections;
  label: string;
  payload: Record<string, unknown>;
}

export interface FarmTemplate {
  id: string;
  name: string;
  description: string;
  createdAt: string;
  species: SpeciesDefinition[];
  feedFormulas: FeedFormula[];
  budgets: BudgetItem[];
}

export interface DashboardWidgets {
  kpis: boolean;
  speciesBreakdown: boolean;
  financeChart: boolean;
  alertsAndTasks: boolean;
  stockSummary: boolean;
  dairyAndEggs: boolean;
  multiFarmComparison: boolean;
  cardOrder?: string[];
}

export interface SecurityConfig {
  appLockEnabled: boolean;
  appPinHash: string;
  editPinEnabled: boolean;
  editPinHash: string;
  deletePinEnabled: boolean;
  deletePinHash: string;
  pinConfigured?: boolean;
  biometricEnabled?: boolean;
  pinLengthPreference?: 4 | 6;
  autoLockMinutes: number;
  activeRole: UserRole;
}

export interface BackupHistoryEntry {
  id: string;
  timestamp: string;
  type: 'auto' | 'manual' | 'cloud' | 'restore';
  recordCount: number;
  note: string;
}

export interface FarmDataCollections {
  animals: AnimalRecord[];
  breeding: BreedingRecord[];
  health: HealthRecord[];
  vaccinations: VaccinationRecord[];
  deworming: DewormingRecord[];
  weights: WeightRecord[];
  feedFormulas: FeedFormula[];
  feedLogs: FeedLog[];
  fodderPlots: FodderPlot[];
  fodderOperations: FodderOperation[];
  silage: SilageBatch[];
  poultryBatches: PoultryBatch[];
  poultryDailyLogs: PoultryDailyLog[];
  eggLogs: EggLog[];
  incubatorBatches: IncubatorBatch[];
  dairyLogs: DairyLog[];
  finance: FinanceTx[];
  budgets: BudgetItem[];
  sales: SaleRecord[];
  marketPrices: MarketPriceRecord[];
  inventory: InventoryItem[];
  stockMovements: StockMovement[];
  workers: WorkerProfile[];
  attendance: WorkerAttendance[];
  tasks: FarmTask[];
  reminders: CustomReminder[];
  documents: AnimalDocument[];
}

export type VetApprovalStatus =
  | 'verified_schedule'
  | 'vet_review_required'
  | 'vet_entered_instruction'
  | 'historical_record';

export interface VaccineLotRecord {
  id: string;
  farmId: string;
  vaccineName: string;
  vaccineId?: string;
  batchLot: string;
  manufacturer: string;
  vialCount: number;
  dosesPerVial: number;
  openedVials: number;
  wastedDoses: number;
  remainingDoses: number;
  costPerVial: number;
  expiryDate: string;
  storageTempC?: string;
  notes: string;
}

export type ReminderStatus =
  | 'scheduled'
  | 'active'
  | 'due_today'
  | 'viewed'
  | 'pending'
  | 'completed'
  | 'overdue'
  | 'snoozed'
  | 'cancelled';

export interface ReminderInboxEntry {
  key: string;
  status: ReminderStatus;
  originalDueDate: string;
  dueDate: string;
  snoozedUntilIso?: string;
  viewedAt?: string;
  completedAt?: string;
  updatedAt: string;
}

export interface ShedRecord {
  id: string;
  farmId: string;
  name: string;
  speciesFocus: string;
  totalSqFt: number;
  capacityAnimals: number;
  ventilationNote: string;
  notes: string;
}

export interface PenRecord {
  id: string;
  farmId: string;
  shedId: string;
  name: string;
  purpose: 'general' | 'sick' | 'quarantine' | 'pregnancy' | 'kid' | 'fattening';
  capacity: number;
  notes: string;
}

export interface PenTransferLog {
  id: string;
  farmId: string;
  animalId: string;
  fromLocation: string;
  toLocation: string;
  toPenId?: string;
  date: string;
  reason: string;
}

export interface QuarantineCase {
  id: string;
  farmId: string;
  animalId: string;
  entryDate: string;
  expectedMinDays: number;
  reason: string;
  penLocation: string;
  vetCleared: boolean;
  vetExamNote: string;
  clearedByVetName?: string;
  clearedDate?: string;
  status: 'active' | 'cleared';
}

export interface WaterTankConfig {
  id: string;
  farmId: string;
  tankName: string;
  capacityLiters: number;
  currentLevelLiters: number;
  sourceType: 'tube_well' | 'supply' | 'pond' | 'rainwater';
  lastSanitizedDate: string;
}

export interface WaterLog {
  id: string;
  farmId: string;
  date: string;
  consumedLiters: number;
  phLevel?: number;
  tdsPpm?: number;
  qualityStatus: 'good' | 'attention' | 'unsafe';
  treatmentCost: number;
  notes: string;
}

export interface ManureRecord {
  id: string;
  farmId: string;
  date: string;
  kind: 'raw_dung' | 'vermicompost' | 'biogas_slurry';
  quantityKg: number;
  soldKg: number;
  revenue: number;
  cost: number;
  buyerName: string;
  notes: string;
}

export interface EquipmentAsset {
  id: string;
  farmId: string;
  name: string;
  category: 'shed_fixture' | 'machinery' | 'medical' | 'transport' | 'solar_water';
  purchaseDate: string;
  purchaseCost: number;
  usefulLifeYears: number;
  salvageValue: number;
  warrantyUntil: string;
  lastServiceDate: string;
  nextServiceDate: string;
  condition: 'good' | 'needs_service' | 'damaged';
  notes: string;
}

export interface CustomerProfile {
  id: string;
  farmId: string;
  name: string;
  phone: string;
  address: string;
  type: 'qurbani' | 'wholesale' | 'dairy_regular' | 'breeder' | 'other';
  notes: string;
}

export interface AuctionListing {
  id: string;
  farmId: string;
  animalId: string;
  title: string;
  startDate: string;
  endDate: string;
  startingBid: number;
  reservePrice: number;
  highestBid: number;
  highestBidderName: string;
  highestBidderPhone: string;
  status: 'open' | 'reserved_met' | 'closed' | 'sold';
  bids: Array<{
    id: string;
    bidderName: string;
    bidderPhone: string;
    amount: number;
    timestamp: string;
  }>;
}

export interface EmergencyIncident {
  id: string;
  farmId: string;
  date: string;
  kind: 'disease_outbreak' | 'flood_cyclone' | 'heatwave' | 'fire_power' | 'predator' | 'other';
  severity: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  affectedAnimalIds: string[];
  actionTaken: string;
  estimatedLoss: number;
  resolved: boolean;
}

export interface EmergencyContact {
  id: string;
  farmId: string;
  name: string;
  role: string;
  phone: string;
  location: string;
}

export interface EvacuationChecklistItem {
  id: string;
  farmId: string;
  title: string;
  category: 'feed_water' | 'vet_kit' | 'shelter' | 'documents';
  done: boolean;
}

export interface BiosecurityLog {
  id: string;
  farmId: string;
  date: string;
  kind: 'cleaning' | 'disinfection' | 'visitor' | 'quarantine' | 'disposal';
  shedOrZone: string;
  agentOrVisitor: string;
  notes: string;
  verifiedBy: string;
}

export interface FarmStateSnapshot extends FarmDataCollections {
  farms: FarmProfile[];
  activeFarmId: string;
  speciesCatalog: SpeciesDefinition[];
  animalIdCounters: Record<string, number>;
  snoozedAlerts: Record<string, string>; // alertKey -> until YYYY-MM-DD
  notificationHistory: NotificationHistoryItem[];
  auditLogs: AuditLogEntry[];
  trash: TrashItem[];
  templates: FarmTemplate[];
  aiHistory: Array<{ id: string; timestamp: string; provider: string; model: string; prompt: string; answer: string }>;
  backupHistory: BackupHistoryEntry[];
  lastBackupTime: string;
  autoBackupEnabled: boolean;
  cloudSyncEnabled: boolean;
  widgets: DashboardWidgets;
  security: SecurityConfig;
  language: AppLanguage;
  theme: ThemeMode;
  aiProvider: 'gemini' | 'grok';
  aiModel: string;
  setupCompleted?: boolean;
  weatherLocation?: { name: string; lat: number; lon: number };
  voiceSpeed?: number;
  voicePitch?: number;
  aiTemperature?: number;
  aiMaxTokens?: number;
  aiFallbackEnabled?: boolean;
  aiEnabled?: boolean;
  aiExternalConsent?: boolean;
  aiUsageStats?: { offlineQueries: number; onlineQueries: number; lastQueryAt: string };
  biosecurityLogs?: BiosecurityLog[];
  vaccineLots?: VaccineLotRecord[];
  reminderStates?: Record<string, ReminderInboxEntry>;
  lastRolloverDate?: string;
  feedMixLogs?: FeedMixLog[];
  feedRecipeVersions?: FeedRecipeVersion[];
  sheds?: ShedRecord[];
  pens?: PenRecord[];
  penTransfers?: PenTransferLog[];
  quarantineCases?: QuarantineCase[];
  waterConfigs?: WaterTankConfig[];
  waterLogs?: WaterLog[];
  manureRecords?: ManureRecord[];
  assets?: EquipmentAsset[];
  customers?: CustomerProfile[];
  auctions?: AuctionListing[];
  emergencyIncidents?: EmergencyIncident[];
  emergencyContacts?: EmergencyContact[];
  evacuationChecklist?: EvacuationChecklistItem[];
  fontScale?: 'sm' | 'md' | 'lg';
  useBengaliDigits?: boolean;
  enabledModules?: Record<string, boolean>;
  lastAutomationRunAt?: string;
  failedAutomationRulesCount?: number;
  smartCorrections?: Array<{
    id: string;
    idempotencyKey: string;
    farmId: string;
    module: 'feed' | 'inventory' | 'finance' | 'health' | 'vaccination' | 'weight';
    originalRecordId: string;
    originalSnapshotJson: string;
    correctedFieldsJson: string;
    reason: string;
    stockDeltaQty: number;
    costDeltaBdt: number;
    requiresApproval: boolean;
    approvalStatus: 'approved' | 'pending_review' | 'rejected';
    pinVerified: boolean;
    createdByRole: 'admin' | 'manager' | 'worker';
    createdAt: string;
    followUpTaskAdjustmentNote?: string;
  }>;
  stockReservations?: Array<{
    id: string;
    groupKey: string;
    itemName: string;
    inventoryId: string;
    batchLabel: string;
    expiryDate: string;
    reservedQty: number;
    consumedQty: number;
    status: 'reserved' | 'consumed' | 'released';
  }>;
  predictionSamples?: Array<{
    id: string;
    metric: 'weight' | 'feed' | 'cost';
    predicted: number;
    actual: number;
    date: string;
  }>;
}

export const DEFAULT_SPECIES: SpeciesDefinition[] = [
  {
    id: 'goat',
    nameBn: 'ছাগল',
    nameEn: 'Goat',
    category: 'livestock',
    gestationOrIncubationDays: 150,
    dailyFeedKgPerAnimal: 0.5,
    dailyFodderKgPerAnimal: 3.0,
    sqFtPerAnimal: 15,
    breeds: ['ব্ল্যাক বেঙ্গল', 'যমুনাপারি', 'বোয়ার', 'শিরোহী', 'সঙ্কর'],
  },
  {
    id: 'cattle',
    nameBn: 'গরু',
    nameEn: 'Cattle',
    category: 'livestock',
    gestationOrIncubationDays: 283,
    dailyFeedKgPerAnimal: 3.5,
    dailyFodderKgPerAnimal: 20,
    sqFtPerAnimal: 45,
    breeds: ['দেশি', 'শাহীওয়াল', 'ফ্রিজিয়ান', 'সিন্ধি', 'ব্রাহমা', 'সঙ্কর'],
  },
  {
    id: 'buffalo',
    nameBn: 'মহিষ',
    nameEn: 'Buffalo',
    category: 'livestock',
    gestationOrIncubationDays: 310,
    dailyFeedKgPerAnimal: 4.5,
    dailyFodderKgPerAnimal: 25,
    sqFtPerAnimal: 55,
    breeds: ['দেশি মহিষ', 'মুররাহ', 'নিলি-রাভি', 'সঙ্কর'],
  },
  {
    id: 'sheep',
    nameBn: 'ভেড়া',
    nameEn: 'Sheep',
    category: 'livestock',
    gestationOrIncubationDays: 150,
    dailyFeedKgPerAnimal: 0.45,
    dailyFodderKgPerAnimal: 2.5,
    sqFtPerAnimal: 14,
    breeds: ['দেশি ভেড়া', 'গাড়ল', 'ডরপার'],
  },
  {
    id: 'chicken',
    nameBn: 'মুরগি',
    nameEn: 'Chicken',
    category: 'poultry',
    gestationOrIncubationDays: 21,
    dailyFeedKgPerAnimal: 0.11,
    dailyFodderKgPerAnimal: 0.02,
    sqFtPerAnimal: 1.5,
    breeds: ['ব্রয়লার', 'লেয়ার', 'সোনালি', 'দেশি', 'ফাউমি'],
  },
  {
    id: 'duck',
    nameBn: 'হাঁস',
    nameEn: 'Duck',
    category: 'poultry',
    gestationOrIncubationDays: 28,
    dailyFeedKgPerAnimal: 0.14,
    dailyFodderKgPerAnimal: 0.04,
    sqFtPerAnimal: 2.5,
    breeds: ['খাকি ক্যাম্পবেল', 'বেইজিং', 'জিন্ডিং', 'দেশি হাঁস'],
  },
  {
    id: 'pigeon',
    nameBn: 'কবুতর',
    nameEn: 'Pigeon',
    category: 'poultry',
    gestationOrIncubationDays: 18,
    dailyFeedKgPerAnimal: 0.045,
    dailyFodderKgPerAnimal: 0,
    sqFtPerAnimal: 1,
    breeds: ['গিরিবাজ', 'কিং', 'লাহোরি', 'দেশি'],
  },
  {
    id: 'quail',
    nameBn: 'কোয়েল',
    nameEn: 'Quail',
    category: 'poultry',
    gestationOrIncubationDays: 17,
    dailyFeedKgPerAnimal: 0.025,
    dailyFodderKgPerAnimal: 0,
    sqFtPerAnimal: 0.4,
    breeds: ['জাপানিজ কোয়েল', 'ববহোয়াইট'],
  },
  {
    id: 'rabbit',
    nameBn: 'খরগোশ',
    nameEn: 'Rabbit',
    category: 'livestock',
    gestationOrIncubationDays: 31,
    dailyFeedKgPerAnimal: 0.12,
    dailyFodderKgPerAnimal: 0.25,
    sqFtPerAnimal: 3,
    breeds: ['নিউজিল্যান্ড হোয়াইট', 'ক্যালিফোর্নিয়ান', 'দেশি খরগোশ', 'অ্যাঙ্গোরা'],
  },
  {
    id: 'horse',
    nameBn: 'ঘোড়া',
    nameEn: 'Horse',
    category: 'livestock',
    gestationOrIncubationDays: 340,
    dailyFeedKgPerAnimal: 4.0,
    dailyFodderKgPerAnimal: 12.0,
    sqFtPerAnimal: 60,
    breeds: ['দেশি ঘোড়া', 'আরবিয়ান', 'মাড়োয়ারি'],
  },
  {
    id: 'turkey',
    nameBn: 'টার্কি',
    nameEn: 'Turkey',
    category: 'poultry',
    gestationOrIncubationDays: 28,
    dailyFeedKgPerAnimal: 0.22,
    dailyFodderKgPerAnimal: 0.08,
    sqFtPerAnimal: 4,
    breeds: ['ব্রোঞ্জ', 'বোরবন রেড', 'সাদা টার্কি'],
  },
  {
    id: 'goose',
    nameBn: 'রাজহাঁস',
    nameEn: 'Goose',
    category: 'poultry',
    gestationOrIncubationDays: 30,
    dailyFeedKgPerAnimal: 0.25,
    dailyFodderKgPerAnimal: 0.15,
    sqFtPerAnimal: 4.5,
    breeds: ['দেশি রাজহাঁস', 'তুলুজ', 'এমডেন'],
  },
  {
    id: 'other',
    nameBn: 'অন্যান্য পশু-পাখি',
    nameEn: 'Other Livestock/Poultry',
    category: 'livestock',
    gestationOrIncubationDays: 120,
    dailyFeedKgPerAnimal: 0.5,
    dailyFodderKgPerAnimal: 1.5,
    sqFtPerAnimal: 10,
    breeds: ['সাধারণ / সঙ্কর'],
  },
];

export const NAV_ITEMS: Array<{
  id: NavSection;
  bn: string;
  en: string;
}> = [
  { id: 'dashboard', bn: '১. ড্যাশবোর্ড', en: '1. Dashboard' },
  { id: 'animals', bn: '২. পশু ব্যবস্থাপনা', en: '2. Animals' },
  { id: 'poultry', bn: '৩. পোলট্রি ও পাখি', en: '3. Poultry' },
  { id: 'health', bn: '৪. স্বাস্থ্য ও চিকিৎসা', en: '4. Health & Vet' },
  { id: 'breeding', bn: '৫. প্রজনন ও বংশগতি', en: '5. Breeding & Genetics' },
  { id: 'growth', bn: '৬. ওজন ও বৃদ্ধি', en: '6. Growth & Weight' },
  { id: 'feed', bn: '৭. খাদ্য ব্যবস্থাপনা', en: '7. Feed Management' },
  { id: 'fodder', bn: '৮. ঘাস চাষ ও সাইলেজ', en: '8. Fodder Farm' },
  { id: 'finance', bn: '৯. হিসাব ও অর্থ', en: '9. Finance & Accounting' },
  { id: 'sales', bn: '১০. বিক্রি ও বাজারদর', en: '10. Sales & Market' },
  { id: 'inventory', bn: '১১. স্টক ও যন্ত্রপাতি', en: '11. Inventory' },
  { id: 'workers', bn: '১২. কর্মচারী ও কাজ', en: '12. Workers & Tasks' },
  { id: 'dairy', bn: '১৩. দুধ উৎপাদন', en: '13. Dairy Management' },
  { id: 'egg_hatchery', bn: '১৪. ডিম ও হ্যাচারি', en: '14. Egg & Hatchery' },
  { id: 'ai_advisor', bn: '১৫. AI খামার ও স্বাস্থ্য', en: '15. AI Farm Advisor' },
  { id: 'simulator', bn: '১৬. সম্প্রসারণ সিমুলেটর', en: '16. Expansion Simulator' },
  { id: 'reports', bn: '১৭. রিপোর্ট ও ডকুমেন্ট', en: '17. Reports & Analytics' },
  { id: 'notifications', bn: '১৮. ডেইলি রিমাইন্ডার ইনবক্স', en: '18. Daily Reminder Inbox' },
  { id: 'operations', bn: '১৯. শেড, পানি, সার ও জরুরি', en: '19. Sheds, Water, Manure & Ops' },
  { id: 'automation', bn: '২০. অটোমেশন ও জ্ঞানভাণ্ডার', en: '20. Automation & Knowledge' },
  { id: 'sharing', bn: '২১. শেয়ারিং ও ফার্ম কপি', en: '21. Share & Farm Copy' },
  { id: 'security_backup', bn: '২২. নিরাপত্তা ও ব্যাকআপ', en: '22. Security & Backup' },
  { id: 'settings', bn: '২৩. সেটিংস ও AI নিয়ন্ত্রণ', en: '23. Settings & AI' },
  { id: 'notifications', bn: '২৪. রিমাইন্ডার', en: '24. Reminders' },
];
