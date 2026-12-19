import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { GoogleGenAI } from '@google/genai';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config();

const PORT = 3000;
const HOST = '0.0.0.0';

// ---------------------------------------------------------------------------
// AI Providers (Gemini & Grok via server-side secrets)
// ---------------------------------------------------------------------------
function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const GEMINI_MODELS = new Set(['gemini-4-hydrogen', 'gemini-3.5-flash-lite']);
const GROK_MODELS = new Set(['grok-3-mini', 'grok-3', 'grok-2-latest']);

// ---------------------------------------------------------------------------
// Persistent Server Store (Cloud Sync + Verified Farm Shares)
// ---------------------------------------------------------------------------
interface CloudUser {
  uid: string;
  email: string;
  passwordHash: string;
  salt: string;
}

interface CloudFarm {
  owner: string;
  members: Record<string, 'manager' | 'employee'>;
  payload: Record<string, unknown>;
  updatedAt: string;
}

type SharePermission = 'view' | 'add' | 'view_add' | 'edit' | 'full';

interface ShareAccessLog {
  timestamp: string;
  actor: string;
  action: string;
}

interface FarmShare {
  code: string;
  farmId: string;
  farmName: string;
  ownerUid: string;
  permission: SharePermission;
  mode: 'snapshot' | 'live';
  sections: string[];
  animalIds: string[];
  dateFrom: string;
  dateTo: string;
  excludeFinancials: boolean;
  expiresAt: string;
  pinHash?: string;
  pinSalt?: string;
  revoked: boolean;
  createdAt: string;
  recipientLabel: string;
  snapshotData: Record<string, unknown>;
  accessLogs: ShareAccessLog[];
  ownerTokenHash?: string;
  ownerTokenSalt?: string;
}

type StoredToken = string | { uid: string; expiresAt: number };

interface ServerStore {
  users: Record<string, CloudUser>;
  farms: Record<string, CloudFarm>;
  tokens: Record<string, StoredToken>;
  shares: Record<string, FarmShare>;
}

const TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const sharePinFailures = new Map<string, { count: number; lockedUntil: number }>();

const STORE_PATH = '/tmp/tushar-agro-farm-server-store.json';

function loadStore(): ServerStore {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<ServerStore>;
      return {
        users: parsed.users || {},
        farms: parsed.farms || {},
        tokens: parsed.tokens || {},
        shares: parsed.shares || {},
      };
    }
  } catch {
    // Fallback to clean store
  }
  return { users: {}, farms: {}, tokens: {}, shares: {} };
}

function saveStore(store: ServerStore): void {
  try {
    const now = Date.now();
    for (const [k, v] of Object.entries(store.tokens)) {
      if (typeof v === 'object' && v !== null && v.expiresAt < now) {
        delete store.tokens[k];
      }
    }
    fs.writeFileSync(STORE_PATH, JSON.stringify(store), 'utf8');
  } catch {
    // Non-fatal in ephemeral containers
  }
}

const serverStore = loadStore();

function hashSecret(secret: string, salt: string): string {
  return crypto.scryptSync(secret, salt, 64).toString('hex');
}

function verifySecret(secret: string, salt: string, expectedHex: string): boolean {
  if (!secret || !salt || !expectedHex || expectedHex.length % 2 !== 0) {
    return false;
  }
  try {
    const candidateBuf = Buffer.from(hashSecret(secret, salt), 'hex');
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    if (candidateBuf.length === 0 || candidateBuf.length !== expectedBuf.length) {
      return false;
    }
    return crypto.timingSafeEqual(candidateBuf, expectedBuf);
  } catch {
    return false;
  }
}

function getAuthenticatedUid(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const entry = serverStore.tokens[token];
  if (!entry) return null;
  if (typeof entry === 'string') return entry;
  if (entry.expiresAt < Date.now()) {
    delete serverStore.tokens[token];
    return null;
  }
  return entry.uid;
}

function canReadFarm(farm: CloudFarm, uid: string): boolean {
  return (
    farm.owner === uid ||
    farm.members[uid] === 'manager' ||
    farm.members[uid] === 'employee'
  );
}

function canWriteFarm(farm: CloudFarm, uid: string): boolean {
  return farm.owner === uid || farm.members[uid] === 'manager';
}

// ---------------------------------------------------------------------------
// Express App
// ---------------------------------------------------------------------------
async function createServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  // AI & Integration Capabilities Status
  app.get('/api/ai/status', (_req: Request, res: Response) => {
    const geminiReady = Boolean(
      process.env.GEMINI_API_KEY &&
        process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY',
    );
    const grokReady = Boolean(process.env.XAI_API_KEY);
    const openWeatherReady = Boolean(process.env.OPENWEATHERMAP_API_KEY);
    res.json({
      gemini: {
        configured: geminiReady,
        defaultModel: 'gemini-4-hydrogen',
        models: ['gemini-4-hydrogen', 'gemini-3.5-flash-lite'],
      },
      grok: {
        configured: grokReady,
        defaultModel: 'grok-3-mini',
        models: ['grok-3-mini', 'grok-3'],
      },
      weather: {
        openMeteo: true,
        openWeatherConfigured: openWeatherReady,
      },
    });
  });

  // Weather Forecast (Open-Meteo Free Keyless API + Optional OpenWeatherMap)
  app.get('/api/weather', async (req: Request, res: Response) => {
    const lat = Number(req.query.lat) || 23.8103;
    const lon = Number(req.query.lon) || 90.4125;
    const owmKey = process.env.OPENWEATHERMAP_API_KEY;
    try {
      if (req.query.provider === 'openweathermap' && owmKey) {
        const owmRes = await fetch(
          `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&units=metric&appid=${encodeURIComponent(owmKey)}`,
          { signal: AbortSignal.timeout(12000) },
        );
        if (!owmRes.ok) throw new Error(`OpenWeatherMap HTTP ${owmRes.status}`);
        const d = (await owmRes.json()) as {
          main?: { temp?: number; humidity?: number };
          wind?: { speed?: number };
          weather?: Array<{ description?: string }>;
        };
        res.json({
          provider: 'openweathermap',
          tempC: d.main?.temp ?? 0,
          humidityPct: d.main?.humidity ?? 0,
          windKmh: Math.round((d.wind?.speed ?? 0) * 3.6),
          rainProbPct: 0,
          condition: d.weather?.[0]?.description || '',
          daily: [],
          fetchedAt: new Date().toISOString(),
        });
        return;
      }

      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,precipitation_probability,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Asia%2FDhaka&forecast_days=3`;
      const omRes = await fetch(url, { signal: AbortSignal.timeout(12000) });
      if (!omRes.ok) throw new Error(`Open-Meteo HTTP ${omRes.status}`);
      const om = (await omRes.json()) as {
        current?: {
          temperature_2m?: number;
          relative_humidity_2m?: number;
          precipitation_probability?: number;
          wind_speed_10m?: number;
        };
        daily?: {
          time?: string[];
          temperature_2m_max?: number[];
          temperature_2m_min?: number[];
          precipitation_probability_max?: number[];
        };
      };
      const days = (om.daily?.time || []).map((date, idx) => ({
        date,
        maxC: om.daily?.temperature_2m_max?.[idx] ?? 0,
        minC: om.daily?.temperature_2m_min?.[idx] ?? 0,
        rainProbPct: om.daily?.precipitation_probability_max?.[idx] ?? 0,
      }));
      res.json({
        provider: 'open-meteo',
        tempC: om.current?.temperature_2m ?? 0,
        humidityPct: om.current?.relative_humidity_2m ?? 0,
        rainProbPct: om.current?.precipitation_probability ?? (days[0]?.rainProbPct || 0),
        windKmh: om.current?.wind_speed_10m ?? 0,
        condition: 'Live Forecast',
        daily: days,
        fetchedAt: new Date().toISOString(),
      });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Weather fetch failed',
      });
    }
  });

  // AI Chat (Gemini + Grok server proxy)
  app.post('/api/ai/chat', async (req: Request, res: Response) => {
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
        provider?: 'gemini' | 'grok';
        model?: string;
        prompt?: string;
        language?: 'bn' | 'en';
        mode?: 'health' | 'advisor' | 'feed' | 'fodder' | 'expansion';
        imageBase64?: string;
        imageMimeType?: string;
        temperature?: number;
        maxTokens?: number;
        fallbackEnabled?: boolean;
      };
      const {
        provider = 'gemini',
        model,
        prompt,
        language = 'bn',
        mode = 'advisor',
        imageBase64,
        imageMimeType,
        temperature = 0.4,
        maxTokens = 1024,
        fallbackEnabled = true,
      } = body;

      const safeTemp = Math.min(1.5, Math.max(0, Number(temperature) || 0.4));
      const safeMaxTokens = Math.min(4096, Math.max(128, Math.round(Number(maxTokens) || 1024)));

      if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
        res.status(400).json({ error: 'Prompt is required.' });
        return;
      }

      const systemInstruction =
        `You are Tushar Green Agro AI (${mode}), an agricultural & livestock decision-support assistant. ` +
        `Respond in ${language === 'en' ? 'English' : 'Bengali (বাংলা)'}. ` +
        'Cover goats, cattle, buffalo, sheep, poultry (broiler, layer, sonali, desi, duck, pigeon, quail), fodder, feed nutrition, dairy, egg/hatchery, and farm economics (BDT ৳). ' +
        'CRITICAL SAFETY RULE: You are NOT a substitute for a licensed veterinarian (পশুচিকিৎসক). Never present uncertain diagnoses or exact medication dosages as definitive clinical prescriptions. Always warn when veterinary examination is needed.';

      const runGrok = async (): Promise<{ text: string; provider: string; model: string }> => {
        const xaiKey = process.env.XAI_API_KEY;
        if (!xaiKey) {
          throw new Error(
            'Grok XAI_API_KEY is not configured on the server. Add XAI_API_KEY in Settings > Secrets, or switch provider to Gemini.',
          );
        }
        const selectedModel =
          model && GROK_MODELS.has(model) ? model : 'grok-3-mini';
        const userContent =
          imageBase64 && typeof imageBase64 === 'string'
            ? [
                { type: 'text', text: prompt.trim() },
                {
                  type: 'image_url',
                  image_url: {
                    url: `data:${imageMimeType || 'image/jpeg'};base64,${imageBase64.replace(
                      /^data:[^;]+;base64,/,
                      '',
                    )}`,
                  },
                },
              ]
            : prompt.trim();

        const grokRes = await fetch('https://api.x.ai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${xaiKey}`,
          },
          signal: AbortSignal.timeout(25000),
          body: JSON.stringify({
            model: selectedModel,
            temperature: safeTemp,
            max_tokens: safeMaxTokens,
            messages: [
              { role: 'system', content: systemInstruction },
              { role: 'user', content: userContent },
            ],
          }),
        });
        const rawText = await grokRes.text();
        let grokData: {
          choices?: Array<{ message?: { content?: string } }>;
          error?: { message?: string };
        } = {};
        try {
          grokData = rawText ? (JSON.parse(rawText) as typeof grokData) : {};
        } catch {
          grokData = {};
        }
        if (!grokRes.ok) {
          throw new Error(grokData.error?.message || `Grok HTTP ${grokRes.status}`);
        }
        return {
          text: grokData.choices?.[0]?.message?.content || '',
          provider: 'grok',
          model: selectedModel,
        };
      };

      const runGemini = async (): Promise<{ text: string; provider: string; model: string }> => {
        const ai = getGeminiClient();
        if (!ai) {
          throw new Error(
            'GEMINI_API_KEY is not configured. Configure it in Settings > Secrets.',
          );
        }
        const selectedModel =
          model && GEMINI_MODELS.has(model) ? model : 'gemini-4-hydrogen';
        const cleanBase64 =
          imageBase64 && typeof imageBase64 === 'string'
            ? imageBase64.replace(/^data:[^;]+;base64,/, '')
            : '';
        const input = cleanBase64
          ? [
              {
                type: 'image' as const,
                mime_type: imageMimeType || 'image/jpeg',
                data: cleanBase64,
              },
              { type: 'text' as const, text: prompt.trim() },
            ]
          : prompt.trim();

        const generationConfig = selectedModel.startsWith('gemini-4-')
          ? { max_output_tokens: Math.max(2048, safeMaxTokens) }
          : { temperature: safeTemp, max_output_tokens: safeMaxTokens };

        const interaction = await ai.interactions.create({
          model: selectedModel,
          input,
          system_instruction: systemInstruction,
          generation_config: generationConfig,
          store: false,
        });
        return {
          text: interaction.output_text ?? '',
          provider: 'gemini',
          model: selectedModel,
        };
      };

      try {
        const out = provider === 'grok' ? await runGrok() : await runGemini();
        res.json(out);
        return;
      } catch (primaryErr) {
        if (fallbackEnabled) {
          try {
            const fallbackOut =
              provider === 'grok' ? await runGemini() : await runGrok();
            res.json({ ...fallbackOut, fallbackFrom: provider });
            return;
          } catch {
            // Throw primary error cleanly if fallback also unavailable
          }
        }
        const msg = primaryErr instanceof Error ? primaryErr.message : 'AI request failed';
        res.status(msg.includes('not configured') ? 503 : 502).json({ error: msg });
        return;
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'AI request failed.';
      console.error('AI proxy error:', err);
      res.status(500).json({ error: message });
    }
  });

  // -------------------------------------------------------------------------
  // Cloud Auth & Multi-Farm Sync
  // -------------------------------------------------------------------------
  app.post('/api/cloud/auth', (req: Request, res: Response) => {
    const { email, password, register } = (
      req.body && typeof req.body === 'object' ? req.body : {}
    ) as {
      email?: string;
      password?: string;
      register?: boolean;
    };

    const cleanEmail = (email || '').trim().toLowerCase();
    if (!cleanEmail || !password || password.length < 6) {
      res.status(400).json({
        error: 'সঠিক ইমেইল এবং কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড দিন।',
      });
      return;
    }

    const existing = Object.values(serverStore.users).find(
      (u) => u.email === cleanEmail,
    );

    if (register) {
      if (existing) {
        res.status(409).json({ error: 'এই ইমেইল দিয়ে আগেই নিবন্ধন করা হয়েছে।' });
        return;
      }
      const uid = crypto.randomBytes(12).toString('hex');
      const salt = crypto.randomBytes(16).toString('hex');
      const passwordHash = hashSecret(password, salt);
      serverStore.users[uid] = { uid, email: cleanEmail, passwordHash, salt };
      const token = crypto.randomBytes(24).toString('hex');
      serverStore.tokens[token] = uid;
      saveStore(serverStore);
      res.json({ uid, email: cleanEmail, token });
      return;
    }

    if (!existing || !verifySecret(password, existing.salt, existing.passwordHash)) {
      res.status(401).json({ error: 'অ্যাকাউন্ট পাওয়া যায়নি বা পাসওয়ার্ড ভুল।' });
      return;
    }

    const token = crypto.randomBytes(24).toString('hex');
    serverStore.tokens[token] = { uid: existing.uid, expiresAt: Date.now() + TOKEN_TTL_MS };
    saveStore(serverStore);
    res.json({ uid: existing.uid, email: existing.email, token });
  });

  app.post('/api/cloud/farms', (req: Request, res: Response) => {
    const uid = getAuthenticatedUid(req);
    if (!uid) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const rawBody = (req.body && typeof req.body === 'object' ? req.body : {}) as { farmId?: string };
    const farmId = (rawBody.farmId || uid).trim();
    if (!/^[A-Za-z0-9_-]+$/.test(farmId)) {
      res.status(400).json({ error: 'Invalid farm ID' });
      return;
    }
    const existing = serverStore.farms[farmId];
    if (existing && existing.owner !== uid) {
      res.status(403).json({ error: 'Only farm owner can manage this farm.' });
      return;
    }
    if (!existing) {
      serverStore.farms[farmId] = {
        owner: uid,
        members: {},
        payload: {},
        updatedAt: new Date().toISOString(),
      };
      saveStore(serverStore);
    }
    res.json({ ok: true, farmId });
  });

  app.post('/api/cloud/members', (req: Request, res: Response) => {
    const uid = getAuthenticatedUid(req);
    if (!uid) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const { farmId, memberUid, role } = (
      req.body && typeof req.body === 'object' ? req.body : {}
    ) as {
      farmId?: string;
      memberUid?: string;
      role?: string;
    };
    const targetFarmId = (farmId || uid).trim();
    const targetMember = (memberUid || '').trim();
    if (!targetMember || (role !== 'manager' && role !== 'employee')) {
      res.status(400).json({ error: 'Invalid member UID or role.' });
      return;
    }
    const farm = serverStore.farms[targetFarmId];
    if (!farm) {
      res.status(404).json({ error: 'আগে অনলাইন খামার তৈরি করুন।' });
      return;
    }
    if (farm.owner !== uid) {
      res.status(403).json({ error: 'শুধুমাত্র খামারের মালিক অনুমতি দিতে পারবেন।' });
      return;
    }
    farm.members[targetMember] = role;
    saveStore(serverStore);
    res.json({ ok: true });
  });

  app.post('/api/cloud/records/upload', (req: Request, res: Response) => {
    const uid = getAuthenticatedUid(req);
    if (!uid) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const { farmId, payload } = (
      req.body && typeof req.body === 'object' ? req.body : {}
    ) as {
      farmId?: string;
      payload?: Record<string, unknown>;
    };
    const targetFarmId = (farmId || uid).trim();
    if (!payload || typeof payload !== 'object') {
      res.status(400).json({ error: 'Payload is required.' });
      return;
    }
    let farm = serverStore.farms[targetFarmId];
    if (!farm && targetFarmId === uid) {
      farm = {
        owner: uid,
        members: {},
        payload: {},
        updatedAt: new Date().toISOString(),
      };
      serverStore.farms[targetFarmId] = farm;
    }
    if (!farm) {
      res.status(404).json({ error: 'খামার পাওয়া যায়নি। আগে অনলাইন খামার তৈরি করুন।' });
      return;
    }
    if (!canWriteFarm(farm, uid)) {
      res.status(403).json({ error: 'আপনার রেকর্ড আপলোড করার অনুমতি নেই।' });
      return;
    }
    farm.payload = payload;
    farm.updatedAt = new Date().toISOString();
    saveStore(serverStore);
    res.json({ ok: true, updatedAt: farm.updatedAt });
  });

  app.get('/api/cloud/records/:farmId', (req: Request, res: Response) => {
    const uid = getAuthenticatedUid(req);
    if (!uid) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const targetFarmId = (req.params.farmId || uid).trim();
    const farm = serverStore.farms[targetFarmId];
    if (!farm) {
      res.status(404).json({ error: 'ক্লাউড খামার পাওয়া যায়নি।' });
      return;
    }
    if (!canReadFarm(farm, uid)) {
      res.status(403).json({ error: 'এই খামারের তথ্য দেখার অনুমতি নেই।' });
      return;
    }
    res.json({ payload: farm.payload, updatedAt: farm.updatedAt });
  });

  // -------------------------------------------------------------------------
  // Server-Verified Farm Sharing & Collaboration
  // -------------------------------------------------------------------------
  app.post('/api/shares', (req: Request, res: Response) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
      farmId?: string;
      farmName?: string;
      ownerUid?: string;
      permission?: SharePermission;
      mode?: 'snapshot' | 'live';
      sections?: string[];
      animalIds?: string[];
      dateFrom?: string;
      dateTo?: string;
      excludeFinancials?: boolean;
      expiresAt?: string;
      pin?: string;
      recipientLabel?: string;
      snapshotData?: Record<string, unknown>;
    };

    if (!body.farmId || !body.permission || !body.snapshotData) {
      res.status(400).json({ error: 'Missing required share fields.' });
      return;
    }

    const validPermissions: SharePermission[] = [
      'view',
      'add',
      'view_add',
      'edit',
      'full',
    ];
    if (!validPermissions.includes(body.permission)) {
      res.status(400).json({ error: 'Invalid permission level.' });
      return;
    }

    const code = crypto.randomBytes(5).toString('hex').toUpperCase();
    const authUid = getAuthenticatedUid(req);
    const ownerToken = crypto.randomBytes(16).toString('hex');
    const ownerTokenSalt = crypto.randomBytes(16).toString('hex');
    const ownerTokenHash = hashSecret(ownerToken, ownerTokenSalt);

    let pinHash: string | undefined;
    let pinSalt: string | undefined;
    if (body.pin && body.pin.trim()) {
      pinSalt = crypto.randomBytes(16).toString('hex');
      pinHash = hashSecret(body.pin.trim(), pinSalt);
    }

    const share: FarmShare = {
      code,
      farmId: body.farmId,
      farmName: body.farmName || 'Tushar Green Agro',
      ownerUid: authUid || body.ownerUid || 'local-owner',
      permission: body.permission,
      mode: body.mode || 'snapshot',
      sections: Array.isArray(body.sections) ? body.sections : [],
      animalIds: Array.isArray(body.animalIds) ? body.animalIds : [],
      dateFrom: body.dateFrom || '',
      dateTo: body.dateTo || '',
      excludeFinancials: Boolean(body.excludeFinancials),
      expiresAt: body.expiresAt || '',
      pinHash,
      pinSalt,
      ownerTokenHash,
      ownerTokenSalt,
      revoked: false,
      createdAt: new Date().toISOString(),
      recipientLabel: body.recipientLabel || 'Invited Collaborator',
      snapshotData: body.snapshotData,
      accessLogs: [],
    };

    serverStore.shares[code] = share;
    saveStore(serverStore);

    res.json({
      code,
      ownerToken,
      createdAt: share.createdAt,
      permission: share.permission,
      expiresAt: share.expiresAt,
      pinProtected: Boolean(pinHash),
    });
  });

  app.get('/api/shares/by-farm/:farmId', (req: Request, res: Response) => {
    const farmId = req.params.farmId;
    const authUid = getAuthenticatedUid(req);
    const rawHeaderTokens = String(req.headers['x-share-owner-tokens'] || '');
    const ownerTokens = rawHeaderTokens
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 50);

    const isAuthorizedShare = (s: FarmShare): boolean => {
      if (authUid && s.ownerUid === authUid) return true;
      if (s.ownerTokenHash && s.ownerTokenSalt) {
        return ownerTokens.some((tok) =>
          verifySecret(tok, s.ownerTokenSalt!, s.ownerTokenHash!),
        );
      }
      return false;
    };

    const list = Object.values(serverStore.shares)
      .filter((s) => s.farmId === farmId && isAuthorizedShare(s))
      .map((s) => ({
        code: s.code,
        farmName: s.farmName,
        permission: s.permission,
        mode: s.mode,
        sections: s.sections,
        animalIds: s.animalIds,
        excludeFinancials: s.excludeFinancials,
        expiresAt: s.expiresAt,
        pinProtected: Boolean(s.pinHash),
        revoked: s.revoked,
        createdAt: s.createdAt,
        recipientLabel: s.recipientLabel,
        accessLogs: s.accessLogs,
      }));
    res.json({ shares: list });
  });

  app.post('/api/shares/:code/access', (req: Request, res: Response) => {
    const code = (req.params.code || '').trim().toUpperCase();
    const { pin, actor } = (
      req.body && typeof req.body === 'object' ? req.body : {}
    ) as { pin?: string; actor?: string };
    const share = serverStore.shares[code];
    if (!share) {
      res.status(404).json({ error: 'শেয়ার কোড পাওয়া যায়নি।' });
      return;
    }
    if (share.revoked) {
      res.status(403).json({ error: 'মালিক এই অ্যাক্সেস বাতিল (Revoke) করেছেন।' });
      return;
    }
    if (share.expiresAt) {
      const expMs = new Date(share.expiresAt).getTime();
      if (Number.isNaN(expMs) || expMs < Date.now()) {
        res.status(403).json({ error: 'শেয়ার লিংকের মেয়াদ শেষ হয়ে গেছে।' });
        return;
      }
    }
    if (share.pinHash && share.pinSalt) {
      const ipKey = `${req.ip || 'unknown'}|${code}`;
      const curFail = sharePinFailures.get(ipKey);
      if (curFail && curFail.lockedUntil > Date.now()) {
        const waitSec = Math.ceil((curFail.lockedUntil - Date.now()) / 1000);
        res.status(429).json({
          error: `অনেকবার ভুল PIN! ${waitSec} সেকেন্ড পর চেষ্টা করুন।`,
        });
        return;
      }
      if (!pin || !verifySecret(pin.trim(), share.pinSalt, share.pinHash)) {
        const nextCount = (curFail?.count || 0) + 1;
        sharePinFailures.set(ipKey, {
          count: nextCount,
          lockedUntil: nextCount >= 5 ? Date.now() + 60_000 : 0,
        });
        res.status(nextCount >= 5 ? 429 : 401).json({
          error:
            nextCount >= 5
              ? 'অনেকবার ভুল PIN! ৬০ সেকেন্ডের জন্য লক করা হয়েছে।'
              : 'সঠিক শেয়ার পিন দিন।',
        });
        return;
      }
      sharePinFailures.delete(ipKey);
    }

    share.accessLogs.unshift({
      timestamp: new Date().toISOString(),
      actor: actor || 'Collaborator',
      action: 'access_verified',
    });
    share.accessLogs = share.accessLogs.slice(0, 50);
    saveStore(serverStore);

    // Add-only permission cannot view existing farm records
    const visibleData =
      share.permission === 'add' ? {} : share.snapshotData;

    res.json({
      code: share.code,
      farmId: share.farmId,
      farmName: share.farmName,
      permission: share.permission,
      mode: share.mode,
      sections: share.sections,
      excludeFinancials: share.excludeFinancials,
      data: visibleData,
      accessLogs: share.accessLogs,
    });
  });

  app.post('/api/shares/:code/submit', (req: Request, res: Response) => {
    const code = (req.params.code || '').trim().toUpperCase();
    const { pin, actor, actionType, collection, item } = (
      req.body && typeof req.body === 'object' ? req.body : {}
    ) as {
      pin?: string;
      actor?: string;
      actionType?: 'add' | 'edit';
      collection?: string;
      item?: Record<string, unknown>;
    };

    const share = serverStore.shares[code];
    if (!share || share.revoked) {
      res.status(403).json({ error: 'Share revoked or not found.' });
      return;
    }
    if (share.expiresAt) {
      const expMs = new Date(share.expiresAt).getTime();
      if (Number.isNaN(expMs) || expMs < Date.now()) {
        res.status(403).json({ error: 'Share expired.' });
        return;
      }
    }
    if (share.pinHash && share.pinSalt) {
      const ipKey = `${req.ip || 'unknown'}|${code}`;
      const curFail = sharePinFailures.get(ipKey);
      if (curFail && curFail.lockedUntil > Date.now()) {
        res.status(429).json({ error: 'Too many invalid PIN attempts. Try again later.' });
        return;
      }
      if (!pin || !verifySecret(pin.trim(), share.pinSalt, share.pinHash)) {
        const nextCount = (curFail?.count || 0) + 1;
        sharePinFailures.set(ipKey, {
          count: nextCount,
          lockedUntil: nextCount >= 5 ? Date.now() + 60_000 : 0,
        });
        res.status(nextCount >= 5 ? 429 : 401).json({ error: 'Invalid share PIN.' });
        return;
      }
      sharePinFailures.delete(ipKey);
    }
    if (share.permission === 'view') {
      res.status(403).json({ error: 'View-only permission cannot modify data.' });
      return;
    }
    if (
      actionType === 'edit' &&
      share.permission !== 'edit' &&
      share.permission !== 'full'
    ) {
      res.status(403).json({ error: 'Edit permission required.' });
      return;
    }
    if (!collection || !item) {
      res.status(400).json({ error: 'Collection and item are required.' });
      return;
    }
    if (
      share.sections.length > 0 &&
      !share.sections.includes(collection)
    ) {
      res.status(403).json({ error: `Section "${collection}" is not permitted.` });
      return;
    }

    const existingList = Array.isArray(share.snapshotData[collection])
      ? (share.snapshotData[collection] as Record<string, unknown>[])
      : [];
    const itemId = String(item.id || crypto.randomUUID());
    const nextItem = { ...item, id: itemId };
    share.snapshotData[collection] = [
      ...existingList.filter((r) => String(r.id) !== itemId),
      nextItem,
    ];
    share.accessLogs.unshift({
      timestamp: new Date().toISOString(),
      actor: actor || 'Collaborator',
      action: `${actionType || 'add'}:${collection}`,
    });
    saveStore(serverStore);
    res.json({ ok: true, item: nextItem });
  });

  app.post('/api/shares/:code/revoke', (req: Request, res: Response) => {
    const code = (req.params.code || '').trim().toUpperCase();
    const share = serverStore.shares[code];
    if (!share) {
      res.status(404).json({ error: 'Share not found.' });
      return;
    }
    const authUid = getAuthenticatedUid(req);
    const bodyToken =
      req.body && typeof req.body === 'object'
        ? String((req.body as { ownerToken?: string }).ownerToken || '')
        : '';
    const candidateToken = String(req.headers['x-share-owner-token'] || bodyToken || '').trim();
    const tokenOk =
      Boolean(candidateToken && share.ownerTokenHash && share.ownerTokenSalt) &&
      verifySecret(candidateToken, share.ownerTokenSalt!, share.ownerTokenHash!);
    const uidOk = Boolean(authUid && share.ownerUid === authUid);
    if (!tokenOk && !uidOk) {
      res.status(403).json({ error: 'Owner authorization required to revoke share.' });
      return;
    }

    share.revoked = true;
    share.accessLogs.unshift({
      timestamp: new Date().toISOString(),
      actor: 'Owner',
      action: 'revoked',
    });
    saveStore(serverStore);
    res.json({ ok: true });
  });

  // Vite / Static Middleware
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response, next: NextFunction) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const status =
      typeof err === 'object' && err !== null && 'status' in err && typeof (err as { status: unknown }).status === 'number'
        ? (err as { status: number }).status
        : 500;
    const message = err instanceof Error ? err.message : 'Internal server error';
    if (!res.headersSent) {
      res.status(status).json({ error: message });
    }
  });

  app.listen(PORT, HOST, () => {
    console.log(`Tushar Green Agro server running at http://${HOST}:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
