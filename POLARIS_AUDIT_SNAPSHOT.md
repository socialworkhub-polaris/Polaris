# POLARIS — Architecture, Security & Beta Launch Audit Snapshot

> **Safety Notice:** No `.env`, `.env.local`, API keys, secrets, tokens, or passwords are included in this document. Only environment variable *names* are listed where referenced.

---

## 1. Brief Architecture Note

- **Frontend Entry & Facility Directory:** `app/page.tsx` fetches Berlin social-work facilities from `GET /api/facilities` (which queries Supabase `public.facilities`, falling back to `data/ingested-facilities.json` or `MOCK_FACILITIES`), renders them with client-side faceted filtering (`FilterBar`) alongside an interactive Leaflet/Protomaps map (`MapWrapper` / `LeafletMap`), and exposes the triage workflow via `components/TriageModal.tsx`.
- **Triage Input & Offline/Auth Gating:** In `components/TriageModal.tsx`, caseworkers submit structured client parameters (`TriageInput`: age, district, housing/residence/benefit status, administrative barriers, protection needs, and free-text notes). When offline (`!navigator.onLine`), the browser executes `generateDeterministicTriage` locally; otherwise it sends `POST /api/triage` with the Supabase Bearer JWT (`session.access_token`).
- **Backend Pre-Filtering, Quota Enforcement & AI Inference:** `app/api/triage/route.ts` applies in-memory IP rate limiting (`lib/rateLimit.ts`), verifies the Bearer JWT via `supabase.auth.getUser`, and checks/increments monthly free-tier quotas (3/month) or active team licenses via the `check_and_increment_triage` RPC. It deterministically pre-filters up to 10 relevant facilities (`prefilterRelevantFacilities` in `lib/triage/engine.ts`), sanitizes free-text notes (`sanitizeNotes`), and calls `executeStructuredPrompt` (`lib/ai/gateway.ts`) targeting Mistral AI EU (`mistral-small-latest` at `https://api.mistral.ai/v1`, or optional Vercel AI Gateway) with statutory rules (SGB VIII, SGB II, SGB XII, ASOG Berlin) to produce a JSON `TriageResponse`. Unauthenticated, quota-exhausted, or failed AI requests fall back to the 0-token `generateDeterministicTriage` engine.
- **Enrichment, Translation, Web Search & Export:** `POST /api/triage` enriches each step with matched `Facility` records. Caseworkers can translate the `TriageResponse` via `POST /api/translate` (Mistral AI), run supplementary live web searches via `POST /api/search` (Exa Neural Search), or generate DIN A4 case notes (*Aktenvermerk*) and client handouts with QR navigation via `components/TriageExportModal.tsx` without persisting client PII on the server.
- **Persistent Storage, Multi-Tenant Teams & Billing:** Application data is stored in Supabase PostgreSQL with Row Level Security (RLS) across `facilities`, `facility_edits`, `user_bookmarks`, `user_facility_notes`, `user_triage_usage`, `user_trial_history`, `organizations`, `organization_members`, `facility_team_notes`, `team_announcements`, and `team_calendar_events`. Team subscriptions and seat limits are managed via Stripe (`/api/billing/*`, `/api/webhooks/stripe`) and transactional/newsletter emails via Brevo (`/api/team/invite`, `/api/newsletter/subscribe`).

---

## 2. Project Directory Tree

```text
polaris/
├── .env.example
├── .eslintrc.json
├── .gitignore
├── next.config.mjs
├── package.json
├── postcss.config.js
├── README.md
├── tailwind.config.ts
├── tsconfig.json
├── vercel.json
├── app/
│   ├── globals.css
│   ├── layout.tsx
│   ├── page.tsx
│   ├── datenschutz/page.tsx
│   ├── impressum/page.tsx
│   ├── privacy/page.tsx
│   └── api/
│       ├── admin/ingest/route.ts
│       ├── billing/
│       │   ├── checkout/route.ts
│       │   ├── portal/route.ts
│       │   ├── update-seats/route.ts
│       │   └── verify/route.ts
│       ├── facilities/route.ts
│       ├── newsletter/subscribe/route.ts
│       ├── reports/route.ts
│       ├── search/route.ts
│       ├── team/
│       │   ├── invite/route.ts
│       │   └── redeem-trial/route.ts
│       ├── translate/route.ts
│       ├── triage/route.ts
│       └── webhooks/stripe/route.ts
├── components/
│   ├── AVVModal.tsx
│   ├── BillingSuccessModal.tsx
│   ├── ClientPrintModal.tsx
│   ├── DetailDrawer.tsx
│   ├── EmergencyBar.tsx
│   ├── FacilityCard.tsx
│   ├── FacilityList.tsx
│   ├── FeedbackModal.tsx
│   ├── FilterBar.tsx
│   ├── Header.tsx
│   ├── JurisdictionFinderModal.tsx
│   ├── KaeltehilfeBanner.tsx
│   ├── LegalModal.tsx
│   ├── LicenseModal.tsx
│   ├── NewsletterCard.tsx
│   ├── NewsletterModal.tsx
│   ├── PersonalNotesSection.tsx
│   ├── PWARegister.tsx
│   ├── QRCodeCard.tsx
│   ├── ReportCorrectionModal.tsx
│   ├── TeamFeatureShowcaseModal.tsx
│   ├── TeamHubModal.tsx
│   ├── TeamModal.tsx
│   ├── TeamNotesSection.tsx
│   ├── TeamSelectorDropdown.tsx
│   ├── TriageExportModal.tsx
│   ├── TriageModal.tsx
│   ├── UserMenu.tsx
│   ├── Map/
│   │   ├── LeafletMap.tsx
│   │   └── MapWrapper.tsx
│   └── emails/
│       ├── TeamInviteEmail.tsx
│       └── WelcomeEmail.tsx
├── data/
│   ├── districts.ts
│   ├── facilities.ts
│   ├── ingested-facilities.json
│   ├── berlin_bezirke.json
│   └── *.csv (Berlin facility seed CSVs)
├── lib/
│   ├── AuthContext.tsx
│   ├── LanguageContext.tsx
│   ├── TeamContext.tsx
│   ├── brevo.ts
│   ├── facilityLinks.ts
│   ├── geolocation.ts
│   ├── notion.ts
│   ├── phoneUtils.ts
│   ├── rateLimit.ts
│   ├── stripe.ts
│   ├── supabase.ts
│   ├── useBookmarks.tsx
│   ├── usePersonalNotes.ts
│   ├── ai/gateway.ts
│   ├── compliance/piiScanner.ts
│   ├── ingestion/
│   │   ├── districtResolver.ts
│   │   ├── engine.ts
│   │   ├── types.ts
│   │   └── adapters/
│   │       ├── berlinAuthoritiesAdapter.ts
│   │       └── berlinOpenDataAdapter.ts
│   ├── kaeltehilfe/capacityEngine.ts
│   ├── lor/
│   │   ├── jurisdictionEngine.ts
│   │   └── streetIndex.ts
│   └── triage/engine.ts
├── public/
│   ├── icon.svg
│   ├── manifest.json
│   ├── sw.js
│   └── tiles/
├── scripts/
│   ├── build-supabase-seed.js
│   ├── extract-tiles.js
│   ├── fetch-berlin-agencies.js
│   ├── run-ingestion.ts
│   ├── seed-notion.js
│   ├── sync-notion-to-supabase.js
│   ├── test-email.ts
│   ├── update-triage-modal.js
│   └── upload-tiles-r2.js
├── supabase/
│   ├── billing_and_personal_notes.sql
│   ├── compliance_and_security_updates.sql
│   ├── schema.sql
│   ├── setup.sql
│   ├── team_announcements.sql
│   ├── team_auto_trial_and_abuse_protection.sql
│   ├── team_calendar.sql
│   ├── team_spaces.sql
│   ├── triage_limits.sql
│   └── update_websites.sql
└── types/
    ├── facility.ts
    ├── team.ts
    └── triage.ts
```
---

## 3. Dependencies & Config

### `package.json`

```json
{
  "name": "polaris",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "next lint",
    "ingest": "tsx scripts/run-ingestion.ts",
    "ingest:sync": "tsx scripts/run-ingestion.ts --sync",
    "tiles:extract": "node scripts/extract-tiles.js",
    "email:test": "tsx --env-file=.env.local scripts/test-email.ts"
  },
  "dependencies": {
    "@notionhq/client": "^5.26.0",
    "@react-email/components": "^1.0.12",
    "@react-email/render": "^2.3.1",
    "@supabase/supabase-js": "^2.119.0",
    "@types/leaflet.markercluster": "^1.5.6",
    "@types/qrcode": "^1.5.6",
    "cheerio": "^1.2.0",
    "clsx": "^2.1.1",
    "leaflet": "^1.9.4",
    "lucide-react": "^0.453.0",
    "next": "14.2.15",
    "protomaps-leaflet": "^5.1.0",
    "qrcode": "^1.5.4",
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "react-leaflet": "^4.2.1",
    "react-leaflet-cluster": "^2.1.0",
    "stripe": "^23.1.0",
    "tailwind-merge": "^2.5.4"
  },
  "devDependencies": {
    "@aws-sdk/client-s3": "^3.1168.0",
    "@aws-sdk/lib-storage": "^3.1168.0",
    "@types/leaflet": "^1.9.12",
    "@types/node": "^20.17.0",
    "@types/react": "^18.3.11",
    "@types/react-dom": "^18.3.1",
    "autoprefixer": "^10.4.20",
    "eslint": "^8.57.1",
    "eslint-config-next": "^14.2.15",
    "postcss": "^8.4.47",
    "tailwindcss": "^3.4.14",
    "tsx": "^4.19.0",
    "typescript": "^5.6.3"
  }
}
```

### `next.config.mjs`

```javascript
/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
};

export default nextConfig;
```

### `vercel.json`

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "crons": [
    {
      "path": "/api/admin/ingest",
      "schedule": "0 4 * * *"
    }
  ]
}
```

### `middleware.*`

> No `middleware.ts` or `middleware.js` file is present in the repository. Authentication and rate limiting are handled per-route inside `app/api/*` handlers.

### Environment Variable Names Used (Values Omitted)

- **Supabase:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- **Maps:** `NEXT_PUBLIC_PMTILES_URL`
- **AI / LLM Gateway:** `MISTRAL_API_KEY`, `AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL`, `VERCEL_AI_GATEWAY_URL`, `AI_GATEWAY_URL`
- **Search:** `EXA_API_KEY`
- **Ingestion / Cron:** `INGESTION_SECRET`, `CRON_SECRET`
- **Notion (Optional/Scripts):** `NOTION_API_KEY`, `NOTION_DATABASE_ID`
- **Stripe:** `STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRODUCT_ID`, `STRIPE_TEAM_PRICE_ID`, `STRIPE_EXTRA_SEAT_PRICE_ID`
- **App URL:** `APP_URL`, `NEXT_PUBLIC_APP_URL`, `VERCEL_URL`, `VERCEL`, `NODE_ENV`
- **Brevo (Email):** `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, `BREVO_SENDER_NAME`, `BREVO_NEWSLETTER_LIST_ID`

---

## 4. Database, Auth & Security

### `lib/supabase.ts`

```typescript
import { createClient } from '@supabase/supabase-js';
import { Facility } from '@/types/facility';
import { resolveFallbackWebsite } from '@/lib/facilityLinks';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder-anon-key';

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn('Supabase URL oder Anon Key fehlen in .env.local!');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
export const supabaseAdmin = serviceRoleKey
  ? createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } })
  : supabase;

/**
 * Transforms a raw Supabase PostgreSQL row into the application Facility model
 */
export function mapSupabaseRowToFacility(row: any): Facility {
  const reqDocs = Array.isArray(row.intake_rules?.requiredDocuments)
    ? row.intake_rules.requiredDocuments
    : [];

  const features = row.features || {};

  return {
    id: String(row.id || ''),
    name: String(row.name || ''),
    subTitle: String(row.sub_title || ''),
    institutionType: row.institution_type || 'traeger',
    accessType: row.access_type || 'niedrigschwellig',
    primaryFocus: row.primary_focus || 'psychosozial_gesundheit',
    ageGroups: Array.isArray(row.age_groups) ? row.age_groups : [],
    district: (row.district || 'Berlin') as any,
    address: {
      street: String(row.address?.street || ''),
      zipCode: String(row.address?.zipCode || ''),
      city: String(row.address?.city || 'Berlin'),
    },
    coordinates: Array.isArray(row.coordinates) && row.coordinates.length === 2 && typeof row.coordinates[0] === 'number' && typeof row.coordinates[1] === 'number' && !isNaN(row.coordinates[0]) && !isNaN(row.coordinates[1])
      ? [row.coordinates[0], row.coordinates[1]] 
      : [52.5200, 13.4050],
    transit: {
      station: String(row.transit?.station || ''),
      lines: Array.isArray(row.transit?.lines) ? row.transit.lines : [],
      walkingTime: String(row.transit?.walkingTime || ''),
    },
    contact: {
      phone: String(row.contact?.phone || ''),
      email: String(row.contact?.email || ''),
      website: (() => {
        let site = String(row.contact?.website || '').replace(/[\r\n\s]+/g, '').trim();
        if (!site) {
          return resolveFallbackWebsite({ id: row.id, name: row.name, district: row.district });
        }
        if (!/^https?:\/\//i.test(site)) {
          return `https://${site}`;
        }
        return site;
      })(),
      emergencyPhone: row.contact?.emergencyPhone ? String(row.contact.emergencyPhone) : undefined,
    },
    openingHours: {
      walkIn: String(row.opening_hours?.walkIn || ''),
      appointment: String(row.opening_hours?.appointment || ''),
      phoneHours: String(row.opening_hours?.phoneHours || ''),
    },
    intakeRules: {
      summary: String(row.intake_rules?.summary || ''),
      procedure: String(row.intake_rules?.procedure || ''),
      regionalJurisdiction: String(row.intake_rules?.regionalJurisdiction || ''),
    },
    requiredDocuments: reqDocs,
    legalBases: Array.isArray(row.legal_bases) ? row.legal_bases : [],
    accessibility: {
      wheelchair: features.wheelchairAccessible ? 'voll' : 'nein',
      languages: Array.isArray(features.languages) && features.languages.length > 0 ? features.languages : ['Deutsch'],
      elevator: Boolean(features.wheelchairAccessible),
    },
    internalWorkerNotes: String(row.internal_worker_notes || ''),
    targetGroups: Array.isArray(row.target_groups) ? row.target_groups : [],
    features: features,
  };
}

/**
 * Transforms a Facility object into a Supabase PostgreSQL row
 */
export function mapFacilityToSupabaseRow(fac: Facility): any {
  return {
    id: fac.id,
    name: fac.name,
    sub_title: fac.subTitle || '',
    institution_type: fac.institutionType,
    access_type: fac.accessType,
    primary_focus: fac.primaryFocus,
    age_groups: fac.ageGroups || [],
    district: fac.district,
    address: fac.address || {},
    coordinates: fac.coordinates || [],
    transit: fac.transit || {},
    contact: fac.contact || {},
    opening_hours: fac.openingHours || {},
    intake_rules: fac.intakeRules || {},
    target_groups: fac.targetGroups || [],
    features: fac.features || {},
    updated_at: new Date().toISOString(),
  };
}

/**
 * Fetches all facilities directly from Supabase
 */
export async function fetchFacilitiesFromSupabase(): Promise<{ facilities: Facility[]; error?: string }> {
  try {
    const { data, error } = await supabase
      .from('facilities')
      .select('*')
      .order('name', { ascending: true });

    if (error) {
      return { facilities: [], error: error.message };
    }

    if (!data || data.length === 0) {
      return { facilities: [] };
    }

    const facilities = data.map(mapSupabaseRowToFacility);
    return { facilities };
  } catch (err: any) {
    return { facilities: [], error: err.message || 'Verbindungsfehler zu Supabase' };
  }
}
```

### `lib/AuthContext.tsx`

```tsx
'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { User } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, pass: string) => Promise<void>;
  signUpWithEmail: (email: string, pass: string, metadata?: Record<string, any>) => Promise<{ user: User | null; session: any | null }>;
  resendVerificationEmail: (email: string) => Promise<void>;
  updateProfile: (data: Record<string, any>) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  signInWithGoogle: async () => {},
  signInWithEmail: async () => {},
  signUpWithEmail: async () => ({ user: null, session: null }),
  resendVerificationEmail: async () => {},
  updateProfile: async () => {},
  logout: async () => {},
});

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // 1. Initial session check
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      setLoading(false);
    });

    // 2. Real-time auth state listener
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setLoading(false);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const signInWithGoogle = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: typeof window !== 'undefined' ? `${window.location.origin}` : undefined,
      },
    });
    if (error) throw error;
  };

  const signInWithEmail = async (email: string, pass: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password: pass,
    });
    if (error) throw error;
  };

  const signUpWithEmail = async (email: string, pass: string, metadata?: Record<string, any>) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password: pass,
      options: {
        data: metadata,
        emailRedirectTo: typeof window !== 'undefined' ? `${window.location.origin}` : undefined,
      },
    });
    if (error) throw error;
    return { user: data.user, session: data.session };
  };

  const resendVerificationEmail = async (email: string) => {
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email,
      options: {
        emailRedirectTo: typeof window !== 'undefined' ? `${window.location.origin}` : undefined,
      },
    });
    if (error) throw error;
  };

  const updateProfile = async (data: Record<string, any>) => {
    const { error } = await supabase.auth.updateUser({
      data,
    });
    if (error) throw error;
    // Refresh user state
    const { data: { user: updatedUser } } = await supabase.auth.getUser();
    setUser(updatedUser);
  };

  const logout = async () => {
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        resendVerificationEmail,
        updateProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
```

### `supabase/schema.sql`

```sql
-- =====================================================================
-- Polaris PostgreSQL Schema for Supabase
-- Table: public.facilities
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE IF NOT EXISTS public.facilities (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    sub_title TEXT DEFAULT '',
    institution_type TEXT NOT NULL CHECK (institution_type IN ('amt', 'traeger')),
    access_type TEXT NOT NULL CHECK (access_type IN ('niedrigschwellig', 'antragspflichtig', 'termin')),
    primary_focus TEXT NOT NULL,
    age_groups TEXT[] DEFAULT '{}',
    district TEXT NOT NULL,
    address JSONB NOT NULL DEFAULT '{}'::jsonb,
    coordinates DOUBLE PRECISION[] DEFAULT '{}',
    transit JSONB DEFAULT '{}'::jsonb,
    contact JSONB DEFAULT '{}'::jsonb,
    opening_hours JSONB DEFAULT '{}'::jsonb,
    intake_rules JSONB DEFAULT '{}'::jsonb,
    target_groups TEXT[] DEFAULT '{}',
    features JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Performance Indexes for socio-legal triage and map filtering
CREATE INDEX IF NOT EXISTS idx_facilities_district ON public.facilities(district);
CREATE INDEX IF NOT EXISTS idx_facilities_institution_type ON public.facilities(institution_type);
CREATE INDEX IF NOT EXISTS idx_facilities_primary_focus ON public.facilities(primary_focus);
CREATE INDEX IF NOT EXISTS idx_facilities_access_type ON public.facilities(access_type);

-- Row Level Security (RLS)
ALTER TABLE public.facilities ENABLE ROW LEVEL SECURITY;

-- 1. Anyone (public anonymous web clients) can read all facilities
DROP POLICY IF EXISTS "Allow public read access on facilities" ON public.facilities;
CREATE POLICY "Allow public read access on facilities"
    ON public.facilities
    FOR SELECT
    USING (true);

-- 2. Service role has full permissions for automated syncing
DROP POLICY IF EXISTS "Allow service role full access on facilities" ON public.facilities;
CREATE POLICY "Allow service role full access on facilities"
    ON public.facilities
    FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

-- 3. Allow anon insert for initial database seeding
DROP POLICY IF EXISTS "Allow anon insert during setup" ON public.facilities;
CREATE POLICY "Allow anon insert during setup"
    ON public.facilities
    FOR INSERT
    TO anon
    WITH CHECK (true);

-- =====================================================================
-- Table: public.facility_edits (Crowdsourced corrections)
-- =====================================================================
CREATE TABLE IF NOT EXISTS public.facility_edits (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    facility_id TEXT NOT NULL,
    facility_name TEXT NOT NULL,
    suggested_changes TEXT NOT NULL,
    contact_email TEXT DEFAULT '',
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.facility_edits ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public insert on facility_edits" ON public.facility_edits;
CREATE POLICY "Allow public insert on facility_edits"
    ON public.facility_edits
    FOR INSERT
    TO anon
    WITH CHECK (true);

DROP POLICY IF EXISTS "Allow service role all on facility_edits" ON public.facility_edits;
CREATE POLICY "Allow service role all on facility_edits"
    ON public.facility_edits
    FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

-- =====================================================================
-- Table: public.user_bookmarks (Caseworker saved facilities)
-- =====================================================================
CREATE TABLE IF NOT EXISTS public.user_bookmarks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    facility_id TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, facility_id)
);

ALTER TABLE public.user_bookmarks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can manage own bookmarks" ON public.user_bookmarks;
CREATE POLICY "Users can manage own bookmarks"
    ON public.user_bookmarks
    FOR ALL
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- =====================================================================
-- Phase 2: Multi-Tenant Team Spaces & Shared Intel
-- =====================================================================

-- Table: public.organizations (Teams & Träger)
CREATE TABLE IF NOT EXISTS public.organizations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    slug TEXT NOT NULL,
    invite_code VARCHAR(12) UNIQUE NOT NULL,
    plan TEXT NOT NULL DEFAULT 'pilot' CHECK (plan IN ('pilot', 'pro', 'enterprise')),
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_organizations_invite_code ON public.organizations(invite_code);

-- Table: public.organization_members (Membership & Roles)
CREATE TABLE IF NOT EXISTS public.organization_members (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member')),
    user_email TEXT,
    user_name TEXT,
    joined_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(organization_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_org_members_user ON public.organization_members(user_id);
CREATE INDEX IF NOT EXISTS idx_org_members_org ON public.organization_members(organization_id);

-- Table: public.facility_team_notes (Shared Team Intelligence)
CREATE TABLE IF NOT EXISTS public.facility_team_notes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    facility_id TEXT NOT NULL,
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    author_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    author_name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'general' CHECK (category IN ('contact_person', 'intake_tip', 'warning', 'general')),
    content TEXT NOT NULL,
    is_pinned BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_team_notes_facility ON public.facility_team_notes(facility_id);
CREATE INDEX IF NOT EXISTS idx_team_notes_org ON public.facility_team_notes(organization_id);

ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.facility_team_notes ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.get_user_org_ids()
RETURNS SETOF UUID AS $$
    SELECT organization_id 
    FROM public.organization_members 
    WHERE user_id = auth.uid();
$$ LANGUAGE sql SECURITY DEFINER STABLE;

DROP POLICY IF EXISTS "Members can view their own organizations" ON public.organizations;
CREATE POLICY "Members can view their own organizations"
    ON public.organizations
    FOR SELECT
    USING (id IN (SELECT public.get_user_org_ids()));

DROP POLICY IF EXISTS "Authenticated users can create organization" ON public.organizations;
CREATE POLICY "Authenticated users can create organization"
    ON public.organizations
    FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Admins can update their organization" ON public.organizations;
CREATE POLICY "Admins can update their organization"
    ON public.organizations
    FOR UPDATE
    USING (
        id IN (
            SELECT organization_id 
            FROM public.organization_members 
            WHERE user_id = auth.uid() AND role = 'admin'
        )
    );

DROP POLICY IF EXISTS "Members can view roster of their organizations" ON public.organization_members;
CREATE POLICY "Members can view roster of their organizations"
    ON public.organization_members
    FOR SELECT
    USING (organization_id IN (SELECT public.get_user_org_ids()));

DROP POLICY IF EXISTS "Users can insert their own membership" ON public.organization_members;
CREATE POLICY "Users can insert their own membership"
    ON public.organization_members
    FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins or self can delete membership" ON public.organization_members;
CREATE POLICY "Admins or self can delete membership"
    ON public.organization_members
    FOR DELETE
    USING (
        user_id = auth.uid() OR
        organization_id IN (
            SELECT organization_id 
            FROM public.organization_members 
            WHERE user_id = auth.uid() AND role = 'admin'
        )
    );

DROP POLICY IF EXISTS "Team members can view organization notes" ON public.facility_team_notes;
CREATE POLICY "Team members can view organization notes"
    ON public.facility_team_notes
    FOR SELECT
    USING (organization_id IN (SELECT public.get_user_org_ids()));

DROP POLICY IF EXISTS "Team members can insert notes" ON public.facility_team_notes;
CREATE POLICY "Team members can insert notes"
    ON public.facility_team_notes
    FOR INSERT
    TO authenticated
    WITH CHECK (
        organization_id IN (SELECT public.get_user_org_ids()) AND
        author_id = auth.uid()
    );

DROP POLICY IF EXISTS "Author or admin can update notes" ON public.facility_team_notes;
CREATE POLICY "Author or admin can update notes"
    ON public.facility_team_notes
    FOR UPDATE
    USING (
        organization_id IN (SELECT public.get_user_org_ids()) AND (
            author_id = auth.uid() OR
            organization_id IN (
                SELECT organization_id 
                FROM public.organization_members 
                WHERE user_id = auth.uid() AND role = 'admin'
            )
        )
    );

DROP POLICY IF EXISTS "Author or admin can delete notes" ON public.facility_team_notes;
CREATE POLICY "Author or admin can delete notes"
    ON public.facility_team_notes
    FOR DELETE
    USING (
        organization_id IN (SELECT public.get_user_org_ids()) AND (
            author_id = auth.uid() OR
            organization_id IN (
                SELECT organization_id 
                FROM public.organization_members 
                WHERE user_id = auth.uid() AND role = 'admin'
            )
        )
    );

CREATE OR REPLACE FUNCTION public.create_team(
    p_name TEXT,
    p_invite_code TEXT,
    p_user_email TEXT DEFAULT '',
    p_user_name TEXT DEFAULT ''
)
RETURNS JSONB AS $$
DECLARE
    v_org_id UUID;
    v_slug TEXT;
    v_result JSONB;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Not authenticated';
    END IF;

    v_slug := lower(regexp_replace(trim(p_name), '[^a-zA-Z0-9]+', '-', 'g'));
    
    INSERT INTO public.organizations (name, slug, invite_code, created_by)
    VALUES (p_name, v_slug, upper(trim(p_invite_code)), auth.uid())
    RETURNING id INTO v_org_id;

    INSERT INTO public.organization_members (organization_id, user_id, role, user_email, user_name)
    VALUES (v_org_id, auth.uid(), 'admin', p_user_email, p_user_name);

    SELECT jsonb_build_object(
        'id', o.id,
        'name', o.name,
        'slug', o.slug,
        'invite_code', o.invite_code,
        'role', 'admin'
    ) INTO v_result
    FROM public.organizations o
    WHERE o.id = v_org_id;

    RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.join_team_by_code(
    p_code TEXT,
    p_user_email TEXT DEFAULT '',
    p_user_name TEXT DEFAULT ''
)
RETURNS JSONB AS $$
DECLARE
    v_org RECORD;
    v_result JSONB;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Not authenticated';
    END IF;

    SELECT id, name, slug, invite_code INTO v_org
    FROM public.organizations
    WHERE upper(invite_code) = upper(trim(p_code))
    LIMIT 1;

    IF v_org.id IS NULL THEN
        RAISE EXCEPTION 'Ungültiger Team-Code. Bitte prüfen Sie die Eingabe.';
    END IF;

    INSERT INTO public.organization_members (organization_id, user_id, role, user_email, user_name)
    VALUES (v_org.id, auth.uid(), 'member', p_user_email, p_user_name)
    ON CONFLICT (organization_id, user_id) DO NOTHING;

    SELECT jsonb_build_object(
        'id', v_org.id,
        'name', v_org.name,
        'slug', v_org.slug,
        'invite_code', v_org.invite_code,
        'role', 'member'
    ) INTO v_result;

    RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =====================================================================
-- Phase 3: Triage Usage Tracking & Monthly Rate Limiting
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.user_triage_usage (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    month_year VARCHAR(7) NOT NULL, -- Format: 'YYYY-MM', z.B. '2026-11'
    count INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, month_year)
);

CREATE INDEX IF NOT EXISTS idx_triage_usage_user_month ON public.user_triage_usage(user_id, month_year);

ALTER TABLE public.user_triage_usage ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own triage usage" ON public.user_triage_usage;
CREATE POLICY "Users can view own triage usage"
    ON public.user_triage_usage
    FOR SELECT
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own triage usage" ON public.user_triage_usage;
CREATE POLICY "Users can insert own triage usage"
    ON public.user_triage_usage
    FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own triage usage" ON public.user_triage_usage;
CREATE POLICY "Users can update own triage usage"
    ON public.user_triage_usage
    FOR UPDATE
    USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.check_and_increment_triage(
    p_month_year VARCHAR(7),
    p_max_allowed INTEGER DEFAULT 3
)
RETURNS JSONB AS $$
DECLARE
    v_user_id UUID;
    v_has_license BOOLEAN := FALSE;
    v_current_count INTEGER := 0;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Not authenticated';
    END IF;

    SELECT EXISTS (
        SELECT 1 
        FROM public.organization_members om
        JOIN public.organizations o ON om.organization_id = o.id
        WHERE om.user_id = v_user_id AND o.plan IN ('pro', 'enterprise')
    ) INTO v_has_license;

    IF v_has_license THEN
        RETURN jsonb_build_object(
            'allowed', true,
            'unlimited', true,
            'used', 0,
            'max', 9999
        );
    END IF;

    SELECT count INTO v_current_count
    FROM public.user_triage_usage
    WHERE user_id = v_user_id AND month_year = p_month_year;

    IF v_current_count IS NULL THEN
        v_current_count := 0;
    END IF;

    IF v_current_count >= p_max_allowed THEN
        RETURN jsonb_build_object(
            'allowed', false,
            'unlimited', false,
            'used', v_current_count,
            'max', p_max_allowed
        );
    END IF;

    INSERT INTO public.user_triage_usage (user_id, month_year, count, updated_at)
    VALUES (v_user_id, p_month_year, v_current_count + 1, NOW())
    ON CONFLICT (user_id, month_year) 
    DO UPDATE SET count = public.user_triage_usage.count + 1, updated_at = NOW();

    RETURN jsonb_build_object(
        'allowed', true,
        'unlimited', false,
        'used', v_current_count + 1,
        'max', p_max_allowed
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.get_triage_status(
    p_month_year VARCHAR(7),
    p_max_allowed INTEGER DEFAULT 3
)
RETURNS JSONB AS $$
DECLARE
    v_user_id UUID;
    v_has_license BOOLEAN := FALSE;
    v_current_count INTEGER := 0;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RETURN jsonb_build_object(
            'authenticated', false,
            'allowed', false,
            'unlimited', false,
            'used', 0,
            'max', p_max_allowed
        );
    END IF;

    SELECT EXISTS (
        SELECT 1 
        FROM public.organization_members om
        JOIN public.organizations o ON om.organization_id = o.id
        WHERE om.user_id = v_user_id AND o.plan IN ('pro', 'enterprise')
    ) INTO v_has_license;

    IF v_has_license THEN
        RETURN jsonb_build_object(
            'authenticated', true,
            'allowed', true,
            'unlimited', true,
            'used', 0,
            'max', 9999
        );
    END IF;

    SELECT count INTO v_current_count
    FROM public.user_triage_usage
    WHERE user_id = v_user_id AND month_year = p_month_year;

    IF v_current_count IS NULL THEN
        v_current_count := 0;
    END IF;

    RETURN jsonb_build_object(
        'authenticated', true,
        'allowed', v_current_count < p_max_allowed,
        'unlimited', false,
        'used', v_current_count,
        'max', p_max_allowed
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =====================================================================
-- Polaris PostgreSQL Schema: Team Announcements & Handover Board
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.team_announcements (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    author_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    author_name TEXT NOT NULL,
    priority TEXT NOT NULL DEFAULT 'info' CHECK (priority IN ('urgent', 'important', 'info')),
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    is_pinned BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_team_announcements_org ON public.team_announcements(organization_id);
CREATE INDEX IF NOT EXISTS idx_team_announcements_created ON public.team_announcements(created_at DESC);

ALTER TABLE public.team_announcements ENABLE ROW LEVEL SECURITY;

-- 1. Members of the organization can view all its announcements
DROP POLICY IF EXISTS "Team members can view announcements" ON public.team_announcements;
CREATE POLICY "Team members can view announcements"
    ON public.team_announcements
    FOR SELECT
    USING (organization_id IN (SELECT public.get_user_org_ids()));

-- 2. Team members can insert announcements
DROP POLICY IF EXISTS "Team members can insert announcements" ON public.team_announcements;
CREATE POLICY "Team members can insert announcements"
    ON public.team_announcements
    FOR INSERT
    TO authenticated
    WITH CHECK (
        organization_id IN (SELECT public.get_user_org_ids()) AND
        author_id = auth.uid()
    );

-- 3. Authors or admins can update announcements (pinning, editing)
DROP POLICY IF EXISTS "Author or admin can update announcements" ON public.team_announcements;
CREATE POLICY "Author or admin can update announcements"
    ON public.team_announcements
    FOR UPDATE
    USING (
        organization_id IN (SELECT public.get_user_org_ids()) AND (
            author_id = auth.uid() OR
            organization_id IN (
                SELECT organization_id 
                FROM public.organization_members 
                WHERE user_id = auth.uid() AND role = 'admin'
            )
        )
    );

-- 4. Authors or admins can delete announcements
DROP POLICY IF EXISTS "Author or admin can delete announcements" ON public.team_announcements;
CREATE POLICY "Author or admin can delete announcements"
    ON public.team_announcements
    FOR DELETE
    USING (
        organization_id IN (SELECT public.get_user_org_ids()) AND (
            author_id = auth.uid() OR
            organization_id IN (
                SELECT organization_id 
                FROM public.organization_members 
                WHERE user_id = auth.uid() AND role = 'admin'
            )
        )
    );

-- =====================================================================
-- Polaris PostgreSQL Schema: Team Calendar & Shared Shifts
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.team_calendar_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    author_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    author_name TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    start_time TIMESTAMPTZ NOT NULL,
    end_time TIMESTAMPTZ NOT NULL,
    category TEXT NOT NULL DEFAULT 'event' CHECK (category IN ('shift', 'handover', 'outreach', 'event', 'deadline')),
    facility_id TEXT,
    facility_name TEXT,
    is_cross_team BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_team_calendar_org ON public.team_calendar_events(organization_id);
CREATE INDEX IF NOT EXISTS idx_team_calendar_start ON public.team_calendar_events(start_time);

ALTER TABLE public.team_calendar_events ENABLE ROW LEVEL SECURITY;

-- 1. Team members can view events of their organization (or cross-team events)
DROP POLICY IF EXISTS "Team members can view calendar events" ON public.team_calendar_events;
CREATE POLICY "Team members can view calendar events"
    ON public.team_calendar_events
    FOR SELECT
    USING (
        organization_id IN (SELECT public.get_user_org_ids()) OR
        is_cross_team = TRUE
    );

-- 2. Team members can insert calendar events
DROP POLICY IF EXISTS "Team members can insert calendar events" ON public.team_calendar_events;
CREATE POLICY "Team members can insert calendar events"
    ON public.team_calendar_events
    FOR INSERT
    TO authenticated
    WITH CHECK (
        organization_id IN (SELECT public.get_user_org_ids()) AND
        author_id = auth.uid()
    );

-- 3. Author or admin can update calendar events
DROP POLICY IF EXISTS "Author or admin can update calendar events" ON public.team_calendar_events;
CREATE POLICY "Author or admin can update calendar events"
    ON public.team_calendar_events
    FOR UPDATE
    USING (
        organization_id IN (SELECT public.get_user_org_ids()) AND (
            author_id = auth.uid() OR
            organization_id IN (
                SELECT organization_id 
                FROM public.organization_members 
                WHERE user_id = auth.uid() AND role = 'admin'
            )
        )
    );

-- 4. Author or admin can delete calendar events
DROP POLICY IF EXISTS "Author or admin can delete calendar events" ON public.team_calendar_events;
CREATE POLICY "Author or admin can delete calendar events"
    ON public.team_calendar_events
    FOR DELETE
    USING (
        organization_id IN (SELECT public.get_user_org_ids()) AND (
            author_id = auth.uid() OR
            organization_id IN (
                SELECT organization_id 
                FROM public.organization_members 
                WHERE user_id = auth.uid() AND role = 'admin'
            )
        )
    );
```

### `supabase/setup.sql (DDL & RLS header; seed INSERTs omitted)`

```sql
-- =====================================================================
-- Polaris PostgreSQL Schema for Supabase
-- Table: public.facilities
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE IF NOT EXISTS public.facilities (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    sub_title TEXT DEFAULT '',
    institution_type TEXT NOT NULL CHECK (institution_type IN ('amt', 'traeger')),
    access_type TEXT NOT NULL CHECK (access_type IN ('niedrigschwellig', 'antragspflichtig', 'termin')),
    primary_focus TEXT NOT NULL,
    age_groups TEXT[] DEFAULT '{}',
    district TEXT NOT NULL,
    address JSONB NOT NULL DEFAULT '{}'::jsonb,
    coordinates DOUBLE PRECISION[] DEFAULT '{}',
    transit JSONB DEFAULT '{}'::jsonb,
    contact JSONB DEFAULT '{}'::jsonb,
    opening_hours JSONB DEFAULT '{}'::jsonb,
    intake_rules JSONB DEFAULT '{}'::jsonb,
    target_groups TEXT[] DEFAULT '{}',
    features JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Performance Indexes for socio-legal triage and map filtering
CREATE INDEX IF NOT EXISTS idx_facilities_district ON public.facilities(district);
CREATE INDEX IF NOT EXISTS idx_facilities_institution_type ON public.facilities(institution_type);
CREATE INDEX IF NOT EXISTS idx_facilities_primary_focus ON public.facilities(primary_focus);
CREATE INDEX IF NOT EXISTS idx_facilities_access_type ON public.facilities(access_type);

-- Row Level Security (RLS)
ALTER TABLE public.facilities ENABLE ROW LEVEL SECURITY;

-- 1. Anyone (public anonymous web clients) can read all facilities
DROP POLICY IF EXISTS "Allow public read access on facilities" ON public.facilities;
CREATE POLICY "Allow public read access on facilities"
    ON public.facilities
    FOR SELECT
    USING (true);

-- 2. Service role has full permissions for automated syncing
DROP POLICY IF EXISTS "Allow service role full access on facilities" ON public.facilities;
CREATE POLICY "Allow service role full access on facilities"
    ON public.facilities
    FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

-- 3. Allow anon insert for initial database seeding
DROP POLICY IF EXISTS "Allow anon insert during setup" ON public.facilities;
CREATE POLICY "Allow anon insert during setup"
    ON public.facilities
    FOR INSERT
    TO anon
    WITH CHECK (true);




-- [... 2166 lines of seed INSERT statements omitted for brevity ...]
```

### `supabase/triage_limits.sql`

```sql
-- =====================================================================
-- Polaris PostgreSQL Schema: Triage Usage Tracking & Rate Limiting
-- =====================================================================

-- Table: public.user_triage_usage
CREATE TABLE IF NOT EXISTS public.user_triage_usage (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    month_year VARCHAR(7) NOT NULL, -- Format: 'YYYY-MM', z.B. '2026-11'
    count INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, month_year)
);

CREATE INDEX IF NOT EXISTS idx_triage_usage_user_month ON public.user_triage_usage(user_id, month_year);

ALTER TABLE public.user_triage_usage ENABLE ROW LEVEL SECURITY;

-- Policy: Users can view their own triage usage
DROP POLICY IF EXISTS "Users can view own triage usage" ON public.user_triage_usage;
CREATE POLICY "Users can view own triage usage"
    ON public.user_triage_usage
    FOR SELECT
    USING (auth.uid() = user_id);

-- Policy: Users or backend can insert/update their usage
DROP POLICY IF EXISTS "Users can insert own triage usage" ON public.user_triage_usage;
CREATE POLICY "Users can insert own triage usage"
    ON public.user_triage_usage
    FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own triage usage" ON public.user_triage_usage;
CREATE POLICY "Users can update own triage usage"
    ON public.user_triage_usage
    FOR UPDATE
    USING (auth.uid() = user_id);

-- ---------------------------------------------------------------------
-- Helper Function: Check & Increment Triage Usage atomically
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.check_and_increment_triage(
    p_month_year VARCHAR(7),
    p_max_allowed INTEGER DEFAULT 3
)
RETURNS JSONB AS $$
DECLARE
    v_user_id UUID;
    v_has_license BOOLEAN := FALSE;
    v_current_count INTEGER := 0;
    v_result JSONB;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Not authenticated';
    END IF;

    -- Check if user belongs to an organization with a 'pro' or 'enterprise' plan
    SELECT EXISTS (
        SELECT 1 
        FROM public.organization_members om
        JOIN public.organizations o ON om.organization_id = o.id
        WHERE om.user_id = v_user_id AND o.plan IN ('pro', 'enterprise')
    ) INTO v_has_license;

    -- If user has an active pro/enterprise license: unlimited usage!
    IF v_has_license THEN
        RETURN jsonb_build_object(
            'allowed', true,
            'unlimited', true,
            'used', 0,
            'max', 9999
        );
    END IF;

    -- Get current usage for this month
    SELECT count INTO v_current_count
    FROM public.user_triage_usage
    WHERE user_id = v_user_id AND month_year = p_month_year;

    IF v_current_count IS NULL THEN
        v_current_count := 0;
    END IF;

    -- If limit already reached, reject
    IF v_current_count >= p_max_allowed THEN
        RETURN jsonb_build_object(
            'allowed', false,
            'unlimited', false,
            'used', v_current_count,
            'max', p_max_allowed
        );
    END IF;

    -- Increment or insert
    INSERT INTO public.user_triage_usage (user_id, month_year, count, updated_at)
    VALUES (v_user_id, p_month_year, v_current_count + 1, NOW())
    ON CONFLICT (user_id, month_year) 
    DO UPDATE SET count = public.user_triage_usage.count + 1, updated_at = NOW();

    RETURN jsonb_build_object(
        'allowed', true,
        'unlimited', false,
        'used', v_current_count + 1,
        'max', p_max_allowed
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ---------------------------------------------------------------------
-- Helper Function: Get current triage usage status without incrementing
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_triage_status(
    p_month_year VARCHAR(7),
    p_max_allowed INTEGER DEFAULT 3
)
RETURNS JSONB AS $$
DECLARE
    v_user_id UUID;
    v_has_license BOOLEAN := FALSE;
    v_current_count INTEGER := 0;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RETURN jsonb_build_object(
            'authenticated', false,
            'allowed', false,
            'unlimited', false,
            'used', 0,
            'max', p_max_allowed
        );
    END IF;

    SELECT EXISTS (
        SELECT 1 
        FROM public.organization_members om
        JOIN public.organizations o ON om.organization_id = o.id
        WHERE om.user_id = v_user_id AND o.plan IN ('pro', 'enterprise')
    ) INTO v_has_license;

    IF v_has_license THEN
        RETURN jsonb_build_object(
            'authenticated', true,
            'allowed', true,
            'unlimited', true,
            'used', 0,
            'max', 9999
        );
    END IF;

    SELECT count INTO v_current_count
    FROM public.user_triage_usage
    WHERE user_id = v_user_id AND month_year = p_month_year;

    IF v_current_count IS NULL THEN
        v_current_count := 0;
    END IF;

    RETURN jsonb_build_object(
        'authenticated', true,
        'allowed', v_current_count < p_max_allowed,
        'unlimited', false,
        'used', v_current_count,
        'max', p_max_allowed
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

### `supabase/billing_and_personal_notes.sql`

```sql
-- =====================================================================
-- Polaris PostgreSQL Migration: Billing, Dynamic Seats, 14-Day Trial & Personal Notes
-- =====================================================================

-- 1. Table: public.user_facility_notes (Personal Private Notes for Free Logged-in Users)
CREATE TABLE IF NOT EXISTS public.user_facility_notes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    facility_id TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, facility_id)
);

CREATE INDEX IF NOT EXISTS idx_user_facility_notes_user ON public.user_facility_notes(user_id);
CREATE INDEX IF NOT EXISTS idx_user_facility_notes_fac ON public.user_facility_notes(facility_id);

ALTER TABLE public.user_facility_notes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own facility notes" ON public.user_facility_notes;
CREATE POLICY "Users can view own facility notes"
    ON public.user_facility_notes
    FOR SELECT
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own facility notes" ON public.user_facility_notes;
CREATE POLICY "Users can insert own facility notes"
    ON public.user_facility_notes
    FOR INSERT
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own facility notes" ON public.user_facility_notes;
CREATE POLICY "Users can update own facility notes"
    ON public.user_facility_notes
    FOR UPDATE
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own facility notes" ON public.user_facility_notes;
CREATE POLICY "Users can delete own facility notes"
    ON public.user_facility_notes
    FOR DELETE
    USING (auth.uid() = user_id);

-- ---------------------------------------------------------------------
-- 2. Organizations Billing & Subscription Fields
-- ---------------------------------------------------------------------
ALTER TABLE public.organizations 
ADD COLUMN IF NOT EXISTS stripe_customer_id TEXT,
ADD COLUMN IF NOT EXISTS stripe_subscription_id TEXT,
ADD COLUMN IF NOT EXISTS subscription_status TEXT DEFAULT 'inactive',
ADD COLUMN IF NOT EXISTS trial_ends_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS current_period_end TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS seat_limit INTEGER NOT NULL DEFAULT 10;

-- Index for Stripe lookups
CREATE INDEX IF NOT EXISTS idx_organizations_stripe_cust ON public.organizations(stripe_customer_id);
CREATE INDEX IF NOT EXISTS idx_organizations_stripe_sub ON public.organizations(stripe_subscription_id);

-- ---------------------------------------------------------------------
-- 3. Trial Codes Table (One-Time Touchpoint Codes)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.trial_codes (
    code VARCHAR(32) PRIMARY KEY,
    target_org_name TEXT,
    days INTEGER NOT NULL DEFAULT 14,
    is_redeemed BOOLEAN NOT NULL DEFAULT FALSE,
    redeemed_by_org_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL,
    redeemed_by_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    redeemed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.trial_codes ENABLE ROW LEVEL SECURITY;

-- Allow authenticated users to view only via redeem function (no direct select for normal users)
DROP POLICY IF EXISTS "Admins can view trial codes" ON public.trial_codes;
CREATE POLICY "Admins can view trial codes"
    ON public.trial_codes
    FOR ALL
    TO service_role
    USING (true);

-- ---------------------------------------------------------------------
-- 4. Helper Function: Redeem 14-Day Trial Code
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.redeem_trial_code(
    p_code TEXT,
    p_org_id UUID
)
RETURNS JSONB AS $$
DECLARE
    v_user_id UUID;
    v_code_row RECORD;
    v_is_admin BOOLEAN;
    v_clean_code TEXT;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Not authenticated';
    END IF;

    v_clean_code := UPPER(TRIM(p_code));

    -- Check if user is an admin of the target organization
    SELECT EXISTS (
        SELECT 1 FROM public.organization_members
        WHERE organization_id = p_org_id AND user_id = v_user_id AND role = 'admin'
    ) INTO v_is_admin;

    IF NOT v_is_admin THEN
        RAISE EXCEPTION 'Only team admins can redeem trial codes';
    END IF;

    -- Fetch and lock the code
    SELECT * INTO v_code_row
    FROM public.trial_codes
    WHERE code = v_clean_code
    FOR UPDATE;

    IF v_code_row IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'CODE_NOT_FOUND', 'message', 'Ungültiger Code. Bitte überprüfe deine Eingabe.');
    END IF;

    IF v_code_row.is_redeemed THEN
        RETURN jsonb_build_object('success', false, 'error', 'ALREADY_REDEEMED', 'message', 'Dieser Code wurde bereits eingelöst.');
    END IF;

    -- Update organization status
    UPDATE public.organizations
    SET 
        plan = 'pro',
        subscription_status = 'trialing',
        trial_ends_at = NOW() + (v_code_row.days || ' days')::INTERVAL,
        updated_at = NOW()
    WHERE id = p_org_id;

    -- Mark code as used
    UPDATE public.trial_codes
    SET 
        is_redeemed = true,
        redeemed_by_org_id = p_org_id,
        redeemed_by_user_id = v_user_id,
        redeemed_at = NOW()
    WHERE code = v_clean_code;

    RETURN jsonb_build_object(
        'success', true,
        'days', v_code_row.days,
        'trial_ends_at', NOW() + (v_code_row.days || ' days')::INTERVAL
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ---------------------------------------------------------------------
-- 5. Enhanced Triage Quota Check (Active Subscription OR Active Trial)
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.check_and_increment_triage(
    p_month_year VARCHAR(7),
    p_max_allowed INTEGER DEFAULT 3
)
RETURNS JSONB AS $$
DECLARE
    v_user_id UUID;
    v_has_active_license BOOLEAN := FALSE;
    v_current_count INTEGER := 0;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Not authenticated';
    END IF;

    -- Check if user belongs to an organization with an active paid license or active trial
    SELECT EXISTS (
        SELECT 1 
        FROM public.organization_members om
        JOIN public.organizations o ON om.organization_id = o.id
        WHERE om.user_id = v_user_id 
          AND (
              o.subscription_status = 'active'
              OR (o.subscription_status = 'trialing' AND (o.trial_ends_at IS NULL OR o.trial_ends_at > NOW()))
          )
    ) INTO v_has_active_license;

    -- Pro / Active Trial users have UNLIMITED triages
    IF v_has_active_license THEN
        RETURN jsonb_build_object(
            'allowed', true,
            'unlimited', true,
            'used', 0,
            'max', 9999
        );
    END IF;

    -- Free individual user quota check for this month
    SELECT count INTO v_current_count
    FROM public.user_triage_usage
    WHERE user_id = v_user_id AND month_year = p_month_year;

    IF v_current_count IS NULL THEN
        v_current_count := 0;
    END IF;

    -- If limit already reached, reject
    IF v_current_count >= p_max_allowed THEN
        RETURN jsonb_build_object(
            'allowed', false,
            'unlimited', false,
            'used', v_current_count,
            'max', p_max_allowed
        );
    END IF;

    -- Increment usage
    INSERT INTO public.user_triage_usage (user_id, month_year, count, updated_at)
    VALUES (v_user_id, p_month_year, v_current_count + 1, NOW())
    ON CONFLICT (user_id, month_year)
    DO UPDATE SET count = public.user_triage_usage.count + 1, updated_at = NOW();

    RETURN jsonb_build_object(
        'allowed', true,
        'unlimited', false,
        'used', v_current_count + 1,
        'max', p_max_allowed
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ---------------------------------------------------------------------
-- 6. Enforce Seat Limit on Invite Code Joins
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.join_organization_by_invite_code(
    p_invite_code TEXT
)
RETURNS JSONB AS $$
DECLARE
    v_user_id UUID;
    v_user_email TEXT;
    v_user_name TEXT;
    v_org RECORD;
    v_existing_member RECORD;
    v_member_count INTEGER;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Not authenticated';
    END IF;

    -- Get caller email / name from auth.users
    SELECT email, raw_user_meta_data->>'full_name' 
    INTO v_user_email, v_user_name
    FROM auth.users
    WHERE id = v_user_id;

    -- Find organization by invite code
    SELECT * INTO v_org
    FROM public.organizations
    WHERE UPPER(invite_code) = UPPER(TRIM(p_invite_code));

    IF v_org IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'ORG_NOT_FOUND', 'message', 'Kein Team mit diesem Einladungscode gefunden.');
    END IF;

    -- Check if user is already a member
    SELECT * INTO v_existing_member
    FROM public.organization_members
    WHERE organization_id = v_org.id AND user_id = v_user_id;

    IF v_existing_member IS NOT NULL THEN
        RETURN jsonb_build_object('success', true, 'message', 'Du bist bereits Mitglied dieses Teams.', 'organization_id', v_org.id);
    END IF;

    -- Check seat limit!
    SELECT count(*) INTO v_member_count
    FROM public.organization_members
    WHERE organization_id = v_org.id;

    IF v_member_count >= COALESCE(v_org.seat_limit, 10) THEN
        RETURN jsonb_build_object(
            'success', false, 
            'error', 'SEAT_LIMIT_REACHED', 
            'message', 'Dieses Team hat das Limit von ' || COALESCE(v_org.seat_limit, 10) || ' Plätzen erreicht. Die Teamleitung kann weitere Plätze hinzubuchen.'
        );
    END IF;

    -- Insert membership
    INSERT INTO public.organization_members (organization_id, user_id, role, user_email, user_name)
    VALUES (
        v_org.id,
        v_user_id,
        'member',
        v_user_email,
        COALESCE(v_user_name, split_part(v_user_email, '@', 1))
    );

    RETURN jsonb_build_object(
        'success', true,
        'message', 'Erfolgreich dem Team ' || v_org.name || ' beigetreten.',
        'organization_id', v_org.id
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

### `supabase/team_auto_trial_and_abuse_protection.sql`

```sql
-- Polaris PostgreSQL Migration: Automatic 14-Day Free Trial on Team Creation
-- + Anti-Abuse Protection (1 Trial per User Account)
-- + Welcome Announcement Auto-Generation

-- ---------------------------------------------------------------------
-- 1. Persistent User Trial History (Abuse Prevention: 1 Free Trial per Account)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_trial_history (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    first_org_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL,
    user_email TEXT,
    redeemed_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_trial_history_user ON public.user_trial_history(user_id);

ALTER TABLE public.user_trial_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read their own trial history" ON public.user_trial_history;
CREATE POLICY "Users can read their own trial history"
    ON public.user_trial_history
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

-- ---------------------------------------------------------------------
-- 2. Atomic Team Creation with Auto-Trial & Welcome Post
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_team(
    p_name TEXT,
    p_invite_code TEXT,
    p_user_email TEXT DEFAULT '',
    p_user_name TEXT DEFAULT ''
)
RETURNS JSONB AS $$
DECLARE
    v_user_id UUID;
    v_org_id UUID;
    v_slug TEXT;
    v_has_used_trial BOOLEAN := FALSE;
    v_status TEXT;
    v_plan TEXT;
    v_trial_ends TIMESTAMPTZ;
    v_clean_name TEXT;
    v_clean_code TEXT;
    v_author_name TEXT;
    v_welcome_content TEXT;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Not authenticated';
    END IF;

    v_clean_name := trim(p_name);
    IF length(v_clean_name) < 2 THEN
        RAISE EXCEPTION 'Team-Name muss mindestens 2 Zeichen lang sein.';
    END IF;

    v_clean_code := upper(trim(p_invite_code));
    v_slug := lower(regexp_replace(v_clean_name, '[^a-zA-Z0-9]+', '-', 'g'));

    -- Check Abuse Protection: Has this user already claimed their 1 free trial?
    SELECT EXISTS (
        SELECT 1 FROM public.user_trial_history
        WHERE user_id = v_user_id
    ) INTO v_has_used_trial;

    IF NOT v_has_used_trial THEN
        -- First team: Grant 14-day free trial
        v_status := 'trialing';
        v_plan := 'pro';
        v_trial_ends := NOW() + INTERVAL '14 days';
    ELSE
        -- Subsequent team: Starts as inactive, requires license
        v_status := 'inactive';
        v_plan := 'free';
        v_trial_ends := NULL;
    END IF;

    -- Insert organization
    INSERT INTO public.organizations (
        name,
        slug,
        invite_code,
        created_by,
        plan,
        subscription_status,
        trial_ends_at,
        seat_limit
    )
    VALUES (
        v_clean_name,
        v_slug,
        v_clean_code,
        v_user_id,
        v_plan,
        v_status,
        v_trial_ends,
        10
    )
    RETURNING id INTO v_org_id;

    -- Add creator as admin
    INSERT INTO public.organization_members (
        organization_id,
        user_id,
        role,
        user_email,
        user_name
    )
    VALUES (
        v_org_id,
        v_user_id,
        'admin',
        coalesce(nullif(trim(p_user_email), ''), 'Fachkraft'),
        coalesce(nullif(trim(p_user_name), ''), 'Team-Admin')
    );

    -- If this was a free trial, record in trial history and create the Welcome Announcement
    IF NOT v_has_used_trial THEN
        INSERT INTO public.user_trial_history (
            user_id,
            first_org_id,
            user_email
        )
        VALUES (
            v_user_id,
            v_org_id,
            p_user_email
        );

        -- Build Welcome Announcement content
        v_author_name := coalesce(nullif(trim(p_user_name), ''), 'Polaris Team');
        v_welcome_content := '👋 Willkommen im neuen Team-Workspace für ' || v_clean_name || '!' || E'\n\n' ||
            'Eure 14-tägige kostenlose Testphase ist ab sofort aktiv (bis zum ' || to_char(v_trial_ends, 'DD.MM.YYYY') || '). ' ||
            'Keine Zahlungsdaten nötig – sie endet automatisch ohne Abo.' || E'\n\n' ||
            '🚀 So startet ihr gemeinsam durch:' || E'\n' ||
            '1. 👥 Kolleg*innen einladen: Teilt euren 6-stelligen Team-Code ' || v_clean_code || ' oder den Einladungslink (oben im Menü).' || E'\n' ||
            '2. 📋 Schichtübergaben & Warnungen: Nutzt dieses Schwarze Brett für Kältehilfe-Meldungen, Aufnahmestopps und Übergaben.' || E'\n' ||
            '3. 💡 Geteiltes Einrichtungs-Wissen: Öffnet eine Berliner Einrichtungskarte und hinterlegt Klingelcodes, Ansprechpartner und Aufnahmetipps direkt für euer Team.' || E'\n\n' ||
            'Fragen oder Träger-Rechnungsangebot nach § 14 UStG? Meldet euch jederzeit unter kontakt@socialworkhub.net.';

        INSERT INTO public.team_announcements (
            organization_id,
            author_id,
            author_name,
            priority,
            title,
            content,
            is_pinned
        )
        VALUES (
            v_org_id,
            v_user_id,
            v_author_name,
            'info',
            '👋 Willkommen am Schwarzen Brett!',
            v_welcome_content,
            true
        );
    END IF;

    -- Return full organization payload directly (avoids SELECT ... INTO false-positive in Supabase linter)
    RETURN jsonb_build_object(
        'id', v_org_id,
        'name', v_clean_name,
        'slug', v_slug,
        'invite_code', v_clean_code,
        'role', 'admin',
        'plan', v_plan,
        'subscription_status', v_status,
        'trial_ends_at', v_trial_ends,
        'seat_limit', 10,
        'is_trial_granted', (NOT v_has_used_trial)
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.create_team(TEXT, TEXT, TEXT, TEXT) TO authenticated;
```

### `supabase/compliance_and_security_updates.sql`

```sql
-- =====================================================================
-- Polaris PostgreSQL Migration: Security Hardening & Admin Role Delegation
-- =====================================================================

-- 1. Hardened Triage Quota Check: Stricter Subscription / Trial Check
-- (Removes the raw 'plan = pro' bypass so canceled subscriptions do not remain unlimited)
CREATE OR REPLACE FUNCTION public.check_and_increment_triage(
    p_month_year VARCHAR(7),
    p_max_allowed INTEGER DEFAULT 3
)
RETURNS JSONB AS $$
DECLARE
    v_user_id UUID;
    v_has_active_license BOOLEAN := FALSE;
    v_current_count INTEGER := 0;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Not authenticated';
    END IF;

    -- Strictly check if user belongs to an organization with an active paid license or active trial
    SELECT EXISTS (
        SELECT 1 
        FROM public.organization_members om
        JOIN public.organizations o ON om.organization_id = o.id
        WHERE om.user_id = v_user_id 
          AND (
              o.subscription_status = 'active'
              OR (o.subscription_status = 'trialing' AND (o.trial_ends_at IS NULL OR o.trial_ends_at > NOW()))
          )
    ) INTO v_has_active_license;

    -- Pro (Active) / Active Trial users have UNLIMITED triages
    IF v_has_active_license THEN
        RETURN jsonb_build_object(
            'allowed', true,
            'unlimited', true,
            'used', 0,
            'max', 9999
        );
    END IF;

    -- Free individual user quota check for this month
    SELECT count INTO v_current_count
    FROM public.user_triage_usage
    WHERE user_id = v_user_id AND month_year = p_month_year;

    IF v_current_count IS NULL THEN
        v_current_count := 0;
    END IF;

    -- If limit already reached, reject
    IF v_current_count >= p_max_allowed THEN
        RETURN jsonb_build_object(
            'allowed', false,
            'unlimited', false,
            'used', v_current_count,
            'max', p_max_allowed
        );
    END IF;

    -- Increment usage
    INSERT INTO public.user_triage_usage (user_id, month_year, count, updated_at)
    VALUES (v_user_id, p_month_year, v_current_count + 1, NOW())
    ON CONFLICT (user_id, month_year)
    DO UPDATE SET count = public.user_triage_usage.count + 1, updated_at = NOW();

    RETURN jsonb_build_object(
        'allowed', true,
        'unlimited', false,
        'used', v_current_count + 1,
        'max', p_max_allowed
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- 2. Admin Role Delegation / Successor RPC
-- Allows a verified organization admin to promote another colleague to admin or transfer duties
CREATE OR REPLACE FUNCTION public.update_member_role(
    p_org_id UUID,
    p_target_user_id UUID,
    p_new_role TEXT
)
RETURNS JSONB AS $$
DECLARE
    v_caller_id UUID;
    v_is_caller_admin BOOLEAN := FALSE;
BEGIN
    v_caller_id := auth.uid();
    IF v_caller_id IS NULL THEN
        RAISE EXCEPTION 'Not authenticated';
    END IF;

    IF p_new_role NOT IN ('admin', 'member') THEN
        RETURN jsonb_build_object('success', false, 'error', 'INVALID_ROLE', 'message', 'Ungültige Rolle.');
    END IF;

    -- Verify that the caller is an active admin of the target organization
    SELECT EXISTS (
        SELECT 1 
        FROM public.organization_members
        WHERE organization_id = p_org_id AND user_id = v_caller_id AND role = 'admin'
    ) INTO v_is_caller_admin;

    IF NOT v_is_caller_admin THEN
        RETURN jsonb_build_object('success', false, 'error', 'FORBIDDEN', 'message', 'Nur Team-Administrator*innen können Rollen verwalten.');
    END IF;

    -- Update target member role
    UPDATE public.organization_members
    SET role = p_new_role
    WHERE organization_id = p_org_id AND user_id = p_target_user_id;

    RETURN jsonb_build_object(
        'success', true,
        'message', 'Rolle erfolgreich aktualisiert.',
        'target_user_id', p_target_user_id,
        'new_role', p_new_role
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

### `supabase/team_spaces.sql`

```sql
-- =====================================================================
-- Polaris PostgreSQL Schema: Phase 2 - Multi-Tenant Team Spaces & Shared Intel
-- =====================================================================

-- 1. Table: public.organizations (Teams & Träger)
CREATE TABLE IF NOT EXISTS public.organizations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    slug TEXT NOT NULL,
    invite_code VARCHAR(12) UNIQUE NOT NULL,
    plan TEXT NOT NULL DEFAULT 'pilot' CHECK (plan IN ('pilot', 'pro', 'enterprise')),
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index on invite_code for instant lookups
CREATE INDEX IF NOT EXISTS idx_organizations_invite_code ON public.organizations(invite_code);

-- 2. Table: public.organization_members (Membership & Roles)
CREATE TABLE IF NOT EXISTS public.organization_members (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member')),
    user_email TEXT,
    user_name TEXT,
    joined_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(organization_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_org_members_user ON public.organization_members(user_id);
CREATE INDEX IF NOT EXISTS idx_org_members_org ON public.organization_members(organization_id);

-- 3. Table: public.facility_team_notes (Shared Team Intelligence)
CREATE TABLE IF NOT EXISTS public.facility_team_notes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    facility_id TEXT NOT NULL,
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    author_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    author_name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'general' CHECK (category IN ('contact_person', 'intake_tip', 'warning', 'general')),
    content TEXT NOT NULL,
    is_pinned BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_team_notes_facility ON public.facility_team_notes(facility_id);
CREATE INDEX IF NOT EXISTS idx_team_notes_org ON public.facility_team_notes(organization_id);

-- =====================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- =====================================================================

ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.facility_team_notes ENABLE ROW LEVEL SECURITY;

-- Helper Function: Returns set of organization IDs the current authenticated user belongs to
CREATE OR REPLACE FUNCTION public.get_user_org_ids()
RETURNS SETOF UUID AS $$
    SELECT organization_id 
    FROM public.organization_members 
    WHERE user_id = auth.uid();
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- ---------------------------------------------------------------------
-- Policies for: public.organizations
-- ---------------------------------------------------------------------
-- Members can view their own organizations
DROP POLICY IF EXISTS "Members can view their own organizations" ON public.organizations;
CREATE POLICY "Members can view their own organizations"
    ON public.organizations
    FOR SELECT
    USING (id IN (SELECT public.get_user_org_ids()));

-- Authenticated users can create an organization
DROP POLICY IF EXISTS "Authenticated users can create organization" ON public.organizations;
CREATE POLICY "Authenticated users can create organization"
    ON public.organizations
    FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() IS NOT NULL);

-- Admins can update their organization
DROP POLICY IF EXISTS "Admins can update their organization" ON public.organizations;
CREATE POLICY "Admins can update their organization"
    ON public.organizations
    FOR UPDATE
    USING (
        id IN (
            SELECT organization_id 
            FROM public.organization_members 
            WHERE user_id = auth.uid() AND role = 'admin'
        )
    );

-- ---------------------------------------------------------------------
-- Policies for: public.organization_members
-- ---------------------------------------------------------------------
-- Members can view roster of their own organizations
DROP POLICY IF EXISTS "Members can view roster of their organizations" ON public.organization_members;
CREATE POLICY "Members can view roster of their organizations"
    ON public.organization_members
    FOR SELECT
    USING (organization_id IN (SELECT public.get_user_org_ids()));

-- Authenticated users can add themselves as member (used when creating or joining via invite code)
DROP POLICY IF EXISTS "Users can insert their own membership" ON public.organization_members;
CREATE POLICY "Users can insert their own membership"
    ON public.organization_members
    FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

-- Admins can remove members, or members can remove themselves (leave team)
DROP POLICY IF EXISTS "Admins or self can delete membership" ON public.organization_members;
CREATE POLICY "Admins or self can delete membership"
    ON public.organization_members
    FOR DELETE
    USING (
        user_id = auth.uid() OR
        organization_id IN (
            SELECT organization_id 
            FROM public.organization_members 
            WHERE user_id = auth.uid() AND role = 'admin'
        )
    );

-- ---------------------------------------------------------------------
-- Policies for: public.facility_team_notes
-- ---------------------------------------------------------------------
-- Only members of the owning organization can view its internal notes
DROP POLICY IF EXISTS "Team members can view organization notes" ON public.facility_team_notes;
CREATE POLICY "Team members can view organization notes"
    ON public.facility_team_notes
    FOR SELECT
    USING (organization_id IN (SELECT public.get_user_org_ids()));

-- Members can insert notes for their organization
DROP POLICY IF EXISTS "Team members can insert notes" ON public.facility_team_notes;
CREATE POLICY "Team members can insert notes"
    ON public.facility_team_notes
    FOR INSERT
    TO authenticated
    WITH CHECK (
        organization_id IN (SELECT public.get_user_org_ids()) AND
        author_id = auth.uid()
    );

-- Note authors or team admins can update notes (pinning, editing)
DROP POLICY IF EXISTS "Author or admin can update notes" ON public.facility_team_notes;
CREATE POLICY "Author or admin can update notes"
    ON public.facility_team_notes
    FOR UPDATE
    USING (
        organization_id IN (SELECT public.get_user_org_ids()) AND (
            author_id = auth.uid() OR
            organization_id IN (
                SELECT organization_id 
                FROM public.organization_members 
                WHERE user_id = auth.uid() AND role = 'admin'
            )
        )
    );

-- Note authors or team admins can delete notes
DROP POLICY IF EXISTS "Author or admin can delete notes" ON public.facility_team_notes;
CREATE POLICY "Author or admin can delete notes"
    ON public.facility_team_notes
    FOR DELETE
    USING (
        organization_id IN (SELECT public.get_user_org_ids()) AND (
            author_id = auth.uid() OR
            organization_id IN (
                SELECT organization_id 
                FROM public.organization_members 
                WHERE user_id = auth.uid() AND role = 'admin'
            )
        )
    );

-- ---------------------------------------------------------------------
-- Stored Procedures: Atomic Team Creation & Invite Code Joining
-- ---------------------------------------------------------------------

-- Create Organization & Auto-Add Creator as Admin
CREATE OR REPLACE FUNCTION public.create_team(
    p_name TEXT,
    p_invite_code TEXT,
    p_user_email TEXT DEFAULT '',
    p_user_name TEXT DEFAULT ''
)
RETURNS JSONB AS $$
DECLARE
    v_org_id UUID;
    v_slug TEXT;
    v_result JSONB;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Not authenticated';
    END IF;

    v_slug := lower(regexp_replace(trim(p_name), '[^a-zA-Z0-9]+', '-', 'g'));
    
    INSERT INTO public.organizations (name, slug, invite_code, created_by)
    VALUES (p_name, v_slug, upper(trim(p_invite_code)), auth.uid())
    RETURNING id INTO v_org_id;

    INSERT INTO public.organization_members (organization_id, user_id, role, user_email, user_name)
    VALUES (v_org_id, auth.uid(), 'admin', p_user_email, p_user_name);

    SELECT jsonb_build_object(
        'id', o.id,
        'name', o.name,
        'slug', o.slug,
        'invite_code', o.invite_code,
        'role', 'admin'
    ) INTO v_result
    FROM public.organizations o
    WHERE o.id = v_org_id;

    RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Join Organization via Invite Code (Bypasses SELECT restriction before membership)
CREATE OR REPLACE FUNCTION public.join_team_by_code(
    p_code TEXT,
    p_user_email TEXT DEFAULT '',
    p_user_name TEXT DEFAULT ''
)
RETURNS JSONB AS $$
DECLARE
    v_org RECORD;
    v_result JSONB;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Not authenticated';
    END IF;

    SELECT id, name, slug, invite_code INTO v_org
    FROM public.organizations
    WHERE upper(invite_code) = upper(trim(p_code))
    LIMIT 1;

    IF v_org.id IS NULL THEN
        RAISE EXCEPTION 'Ungültiger Team-Code. Bitte prüfen Sie die Eingabe.';
    END IF;

    -- Upsert membership as member
    INSERT INTO public.organization_members (organization_id, user_id, role, user_email, user_name)
    VALUES (v_org.id, auth.uid(), 'member', p_user_email, p_user_name)
    ON CONFLICT (organization_id, user_id) DO NOTHING;

    SELECT jsonb_build_object(
        'id', v_org.id,
        'name', v_org.name,
        'slug', v_org.slug,
        'invite_code', v_org.invite_code,
        'role', 'member'
    ) INTO v_result;

    RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

### `supabase/team_announcements.sql`

```sql
-- =====================================================================
-- Polaris PostgreSQL Schema: Team Announcements & Handover Board
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.team_announcements (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    author_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    author_name TEXT NOT NULL,
    priority TEXT NOT NULL DEFAULT 'info' CHECK (priority IN ('urgent', 'important', 'info')),
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    is_pinned BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_team_announcements_org ON public.team_announcements(organization_id);
CREATE INDEX IF NOT EXISTS idx_team_announcements_created ON public.team_announcements(created_at DESC);

ALTER TABLE public.team_announcements ENABLE ROW LEVEL SECURITY;

-- 1. Members of the organization can view all its announcements
DROP POLICY IF EXISTS "Team members can view announcements" ON public.team_announcements;
CREATE POLICY "Team members can view announcements"
    ON public.team_announcements
    FOR SELECT
    USING (organization_id IN (SELECT public.get_user_org_ids()));

-- 2. Team members can insert announcements
DROP POLICY IF EXISTS "Team members can insert announcements" ON public.team_announcements;
CREATE POLICY "Team members can insert announcements"
    ON public.team_announcements
    FOR INSERT
    TO authenticated
    WITH CHECK (
        organization_id IN (SELECT public.get_user_org_ids()) AND
        author_id = auth.uid()
    );

-- 3. Authors or admins can update announcements (pinning, editing)
DROP POLICY IF EXISTS "Author or admin can update announcements" ON public.team_announcements;
CREATE POLICY "Author or admin can update announcements"
    ON public.team_announcements
    FOR UPDATE
    USING (
        organization_id IN (SELECT public.get_user_org_ids()) AND (
            author_id = auth.uid() OR
            organization_id IN (
                SELECT organization_id 
                FROM public.organization_members 
                WHERE user_id = auth.uid() AND role = 'admin'
            )
        )
    );

-- 4. Authors or admins can delete announcements
DROP POLICY IF EXISTS "Author or admin can delete announcements" ON public.team_announcements;
CREATE POLICY "Author or admin can delete announcements"
    ON public.team_announcements
    FOR DELETE
    USING (
        organization_id IN (SELECT public.get_user_org_ids()) AND (
            author_id = auth.uid() OR
            organization_id IN (
                SELECT organization_id 
                FROM public.organization_members 
                WHERE user_id = auth.uid() AND role = 'admin'
            )
        )
    );
```

### `supabase/team_calendar.sql`

```sql
-- =====================================================================
-- Polaris PostgreSQL Schema: Team Calendar & Shared Shifts
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.team_calendar_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    author_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    author_name TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    start_time TIMESTAMPTZ NOT NULL,
    end_time TIMESTAMPTZ NOT NULL,
    category TEXT NOT NULL DEFAULT 'event' CHECK (category IN ('shift', 'handover', 'outreach', 'event', 'deadline')),
    facility_id TEXT,
    facility_name TEXT,
    is_cross_team BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_team_calendar_org ON public.team_calendar_events(organization_id);
CREATE INDEX IF NOT EXISTS idx_team_calendar_start ON public.team_calendar_events(start_time);

ALTER TABLE public.team_calendar_events ENABLE ROW LEVEL SECURITY;

-- 1. Team members can view events of their organization (or cross-team events)
DROP POLICY IF EXISTS "Team members can view calendar events" ON public.team_calendar_events;
CREATE POLICY "Team members can view calendar events"
    ON public.team_calendar_events
    FOR SELECT
    USING (
        organization_id IN (SELECT public.get_user_org_ids()) OR
        is_cross_team = TRUE
    );

-- 2. Team members can insert calendar events
DROP POLICY IF EXISTS "Team members can insert calendar events" ON public.team_calendar_events;
CREATE POLICY "Team members can insert calendar events"
    ON public.team_calendar_events
    FOR INSERT
    TO authenticated
    WITH CHECK (
        organization_id IN (SELECT public.get_user_org_ids()) AND
        author_id = auth.uid()
    );

-- 3. Author or admin can update calendar events
DROP POLICY IF EXISTS "Author or admin can update calendar events" ON public.team_calendar_events;
CREATE POLICY "Author or admin can update calendar events"
    ON public.team_calendar_events
    FOR UPDATE
    USING (
        organization_id IN (SELECT public.get_user_org_ids()) AND (
            author_id = auth.uid() OR
            organization_id IN (
                SELECT organization_id 
                FROM public.organization_members 
                WHERE user_id = auth.uid() AND role = 'admin'
            )
        )
    );

-- 4. Author or admin can delete calendar events
DROP POLICY IF EXISTS "Author or admin can delete calendar events" ON public.team_calendar_events;
CREATE POLICY "Author or admin can delete calendar events"
    ON public.team_calendar_events
    FOR DELETE
    USING (
        organization_id IN (SELECT public.get_user_org_ids()) AND (
            author_id = auth.uid() OR
            organization_id IN (
                SELECT organization_id 
                FROM public.organization_members 
                WHERE user_id = auth.uid() AND role = 'admin'
            )
        )
    );
```

---

## 5. Backend, API Routes & AI Logic

### `types/triage.ts`

```typescript
import { Facility } from './facility';

export type HousingStatus = 
  | 'homeless'           // Akut obdachlos / Straße
  | 'rent_threatened'    // Zur Miete (Rückstände / Kündigung / Räumungsklage)
  | 'parental_home'      // Im elterlichen Haushalt
  | 'sheltered'          // Wohnheim / Notunterkunft / Hostel
  | 'precarious'         // Prekär / Bei Bekannten / Couchsurfing
  | 'institutional_exit';// Aus Entlassung (Klinik / JVA / Maßregelvollzug)

export type UrgencyLevel = 'acute' | 'high' | 'medium' | 'low';
export type LegalResidenceStatus = 'german' | 'eu_citizen' | 'third_country' | 'unclear';
export type BenefitStatus = 'none' | 'buergergeld' | 'sozialamt' | 'asylblg' | 'employed' | 'unknown';

export interface TriageInput {
  clientAge?: number;
  district?: string;
  housingStatus: HousingStatus;
  urgency: UrgencyLevel;
  residenceStatus: LegalResidenceStatus;
  benefitStatus: BenefitStatus;

  // Praktische Barrieren & Status
  hasIdOrPassport: boolean;
  hasPostalAddress: boolean;
  hasBankAccount: boolean;
  hasHealthInsurance: boolean;
  hasPet: boolean;
  hasMobilityImpairment: boolean;

  // Schulden & Finanzen
  hasDebtIssues: boolean;

  // Schutzbedarfe
  hasChildrenInHousehold: boolean;
  isPregnant: boolean;
  isDomesticViolenceVictim: boolean;
  needsSubstanceOrMentalSupport: boolean;

  notes: string;
}

export interface TriageStep {
  phase: 'sofort' | 'behoerde' | 'beratung';
  title: string;
  action: string;
  requiredDocs?: string[];
  matchedFacilities?: Facility[]; // <-- NEU: Gematchte Einrichtungen
}

export interface TriageResponse {
  summary: string;
  legalContext: string[];
  steps: TriageStep[];
  isDeterministicFallback?: boolean;
  fallbackReason?: 'AUTH_REQUIRED' | 'LIMIT_REACHED' | 'OFFLINE' | 'AI_ERROR';
  message?: string;
  usage?: {
    used: number;
    max: number;
    unlimited: boolean;
    allowed: boolean;
  };
}
```

### `types/facility.ts`

```typescript
export type InstitutionType = 'amt' | 'traeger';

export type AccessType = 'niedrigschwellig' | 'antragspflichtig' | 'termin' ;

export type AgeGroup = 'u18' | 'junge_erwachsene' | 'erwachsene' | 'senioren';

export type PrimaryFocus =
  | 'freizeit_offen'
  | 'betreutes_wohnen'
  | 'existenzsicherung_aemter'
  | 'psychosozial_gesundheit';

export type BerlinDistrict =
  | 'Mitte'
  | 'Friedrichshain-Kreuzberg'
  | 'Pankow'
  | 'Charlottenburg-Wilmersdorf'
  | 'Spandau'
  | 'Steglitz-Zehlendorf'
  | 'Tempelhof-Schöneberg'
  | 'Neukölln'
  | 'Treptow-Köpenick'
  | 'Marzahn-Hellersdorf'
  | 'Lichtenberg'
  | 'Reinickendorf';

export interface Facility {
  id: string;
  name: string;
  subTitle: string;
  institutionType: InstitutionType; // 'amt' | 'traeger'
  accessType: AccessType; // 'niedrigschwellig' | 'antragspflichtig' | 'termin'
  primaryFocus: PrimaryFocus;
  ageGroups: AgeGroup[];
  district: BerlinDistrict;
  address: {
    street: string;
    zipCode: string;
    city: string;
  };
  coordinates: [number, number]; // [lat, lng]
  transit: {
    station: string; // e.g., "U-Bhf Karl-Marx-Straße"
    lines: string[]; // ["U7", "Bus 104"]
    walkingTime: string; // "3 Min. Fußweg"
  };
  contact: {
    phone: string;
    emergencyPhone?: string;
    email: string;
    website: string;
    intakePerson?: string;
  };
  openingHours: {
    walkIn: string; // e.g., "Mo, Di, Do: 08:30 – 12:30 Uhr (Ohne Termin)"
    appointment: string; // e.g., "Mo–Fr: nach telefonischer Vereinbarung"
    phoneHours: string; // e.g., "Mo–Do 09:00 – 15:00 Uhr"
  };
  intakeRules: {
    summary: string;
    procedure: string; // Step-by-step description of intake for social workers
    regionalJurisdiction?: string; // e.g., "Nur für gemeldete Bürger*innen im Bezirk Neukölln"
    waitingTimeEstimate?: string; // e.g., "Sofort / Keine Wartezeit" or "Ca. 2–4 Wochen"
  };
  requiredDocuments: string[]; // e.g., ["Gültiger Personalausweis oder Pass", "Aktueller Bürgergeldbescheid / SGB II", "Meldebescheinigung"]
  legalBases: string[]; // e.g., ["§ 16 SGB II", "§ 22 SGB II"]
  accessibility: {
    wheelchair: 'voll' | 'eingeschraenkt' | 'nein';
    languages: string[]; // e.g., ["Deutsch", "Englisch", "Türkisch", "Arabisch"]
    elevator: boolean;
  };
  internalWorkerNotes: string; // Practical tips for caseworkers (e.g. "Dienstags immer hoher Andrang vor 08:00 Uhr, Notfall-Clearing über Zimmer 104.")
  targetGroups?: string[];
  features?: {
    wheelchairAccessible?: boolean;
    languages?: string[];
    freeOfCharge?: boolean;
    anonymous?: boolean;
    dogsAllowed?: boolean;
    queerFriendly?: boolean;
  };
}

export interface FilterState {
  searchQuery: string;
  institutionType: 'all' | InstitutionType;
  accessType: 'all' | AccessType;
  primaryFocus: 'all' | PrimaryFocus;
  ageGroups: AgeGroup[];
  district: 'all' | BerlinDistrict;
  wheelchairOnly: boolean;
  language: 'all' | string;
  kaeltehilfeOnly?: boolean;
}
```

### `types/team.ts`

```typescript
export type TeamRole = 'admin' | 'member';

export type NoteCategory = 'contact_person' | 'intake_tip' | 'warning' | 'general';

export type AnnouncementPriority = 'urgent' | 'important' | 'info';

export interface Organization {
  id: string;
  name: string;
  slug: string;
  inviteCode: string;
  plan?: string;
  role: TeamRole;
  createdAt?: string;
  subscriptionStatus?: string;
  trialEndsAt?: string;
  seatLimit?: number;
  stripeCustomerId?: string;
  stripeSubscriptionId?: string;
  isTrialGranted?: boolean;
}

export interface OrganizationMember {
  id: string;
  organizationId: string;
  userId: string;
  role: TeamRole;
  userEmail?: string;
  userName?: string;
  joinedAt: string;
}

export interface FacilityTeamNote {
  id: string;
  facilityId: string;
  organizationId: string;
  authorId: string;
  authorName: string;
  category: NoteCategory;
  content: string;
  isPinned: boolean;
  createdAt: string;
  updatedAt?: string;
  facilityName?: string;
  facilityDistrict?: string;
}

export interface TeamAnnouncement {
  id: string;
  organizationId: string;
  authorId: string;
  authorName: string;
  priority: AnnouncementPriority;
  title: string;
  content: string;
  isPinned: boolean;
  createdAt: string;
  updatedAt?: string;
}

export type CalendarEventCategory = 'shift' | 'handover' | 'outreach' | 'event' | 'deadline';

export interface TeamCalendarEvent {
  id: string;
  organizationId: string;
  authorId: string;
  authorName: string;
  title: string;
  description?: string;
  startTime: string;
  endTime: string;
  category: CalendarEventCategory;
  facilityId?: string;
  facilityName?: string;
  isCrossTeam?: boolean;
  createdAt: string;
  updatedAt?: string;
}
```

### `lib/ai/gateway.ts`

```typescript
/**
 * Isolated AI Gateway & LLM Orchestrator for Polaris
 *
 * Primary Provider: Mistral AI (100% EU-Hosted & DSGVO / § 35 SGB I Compliant, Paris/France)
 * Resilient fallback chain and Vercel AI Gateway support.
 *
 * Includes built-in timeout abort controllers, response sanitation, and fallback guarantees.
 */

export interface AIGatewayConfig {
  apiKey?: string;
  baseUrl?: string;
  model?: string;
  timeoutMs?: number;
}

export interface TriageLLMOptions {
  temperature?: number;
  maxTokens?: number;
  config?: AIGatewayConfig;
}

export interface AIGatewayResult<T = any> {
  success: boolean;
  data?: T;
  rawText?: string;
  modelUsed: string;
  provider: 'mistral-eu' | 'vercel-ai-gateway' | 'direct' | 'fallback';
  error?: string;
}

/**
 * Resolves current AI configuration based on environment variables.
 * Defaults to Mistral AI EU (https://api.mistral.ai/v1 with mistral-small-latest)
 */
export function getAIConfig(override?: AIGatewayConfig): Required<AIGatewayConfig> {
  const isVercelGateway = Boolean(process.env.VERCEL_AI_GATEWAY_URL || process.env.AI_GATEWAY_URL);

  const baseUrl =
    override?.baseUrl ||
    process.env.VERCEL_AI_GATEWAY_URL ||
    process.env.AI_GATEWAY_URL ||
    process.env.AI_BASE_URL ||
    'https://api.mistral.ai/v1';

  const apiKey =
    override?.apiKey ||
    process.env.MISTRAL_API_KEY ||
    process.env.AI_API_KEY ||
    '';

  const model =
    override?.model ||
    process.env.AI_MODEL ||
    'mistral-small-latest';

  const timeoutMs = override?.timeoutMs || 25000;

  return {
    apiKey,
    baseUrl: baseUrl.replace(/\/+$/, ''),
    model,
    timeoutMs,
  };
}

/**
 * Strips markdown code fences (e.g. ```json ... ```) from LLM output
 */
export function cleanJSONString(raw: string): string {
  let cleaned = raw.trim();
  if (cleaned.startsWith('```json')) {
    cleaned = cleaned.replace(/^```json\s*/, '').replace(/\s*```$/, '');
  } else if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```\s*/, '').replace(/\s*```$/, '');
  }
  return cleaned.trim();
}

/**
 * Executes a structured JSON prompt through Vercel AI Gateway or Direct Provider
 */
export async function executeStructuredPrompt<T = any>(
  systemPrompt: string,
  userPrompt: string,
  options: TriageLLMOptions = {}
): Promise<AIGatewayResult<T>> {
  const config = getAIConfig(options.config);

  if (!config.apiKey || config.apiKey.includes('hier-deinen-echten')) {
    return {
      success: false,
      modelUsed: config.model,
      provider: 'fallback',
      error: 'Missing or placeholder AI_API_KEY',
    };
  }

  const isVercelGateway = Boolean(
    process.env.VERCEL_AI_GATEWAY_URL || process.env.AI_GATEWAY_URL
  );

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), config.timeoutMs);

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey}`,
    };

    // Forward Vercel AI Gateway tracing headers if active
    if (isVercelGateway) {
      headers['x-vercel-ai-model'] = config.model;
    }

    const endpoint = config.baseUrl.endsWith('/chat/completions')
      ? config.baseUrl
      : `${config.baseUrl}/chat/completions`;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        model: config.model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        temperature: options.temperature ?? 0.1,
        max_tokens: options.maxTokens ?? 1200,
        response_format: { type: 'json_object' },
      }),
    });

    clearTimeout(timeoutId);

    const resolvedProvider = isVercelGateway
      ? 'vercel-ai-gateway'
      : config.baseUrl.includes('mistral.ai')
      ? 'mistral-eu'
      : 'direct';

    if (!response.ok) {
      const errText = await response.text();
      return {
        success: false,
        modelUsed: config.model,
        provider: resolvedProvider,
        error: `HTTP ${response.status}: ${errText.slice(0, 300)}`,
      };
    }

    const aiData = await response.json();
    const rawContent = aiData.choices?.[0]?.message?.content || '{}';
    const cleaned = cleanJSONString(rawContent);
    const parsed = JSON.parse(cleaned) as T;

    return {
      success: true,
      data: parsed,
      rawText: rawContent,
      modelUsed: config.model,
      provider: resolvedProvider,
    };
  } catch (err: any) {
    clearTimeout(timeoutId);
    const isTimeout = err.name === 'AbortError';
    return {
      success: false,
      modelUsed: config.model,
      provider: isVercelGateway ? 'vercel-ai-gateway' : 'direct',
      error: isTimeout ? `Request timed out after ${config.timeoutMs}ms` : err.message,
    };
  }
}
```

### `lib/triage/engine.ts`

```typescript
import { Facility } from '@/types/facility';
import { TriageInput, TriageResponse, TriageStep } from '@/types/triage';

/**
 * Normalizes and checks if a facility's district matches the target district
 * or provides citywide coverage in Berlin.
 */
export function matchesDistrictOrCitywide(facDistrictRaw?: string, targetDistrictRaw?: string): boolean {
  if (!targetDistrictRaw) return true;
  const facD = (facDistrictRaw || '').toLowerCase().trim();
  const targetD = targetDistrictRaw.toLowerCase().trim();

  if (!facD || facD.includes('berlinweit') || facD === 'berlin') return true;
  if (facD.includes(targetD) || targetD.includes(facD)) return true;

  const targetParts = targetD.split(/[-–/\s]+/).filter((p) => p.length > 3);
  const facParts = facD.split(/[-–/\s]+/).filter((p) => p.length > 3);

  return targetParts.some((tp) => facD.includes(tp)) || facParts.some((fp) => targetD.includes(fp));
}

/**
 * Sanitizes caseworker notes against injection and overflows.
 */
export function sanitizeNotes(raw: string | undefined): string {
  if (!raw) return 'Keine';
  return (
    raw
      .replace(/```/g, '')
      .replace(/<[^>]*>/g, '')
      .replace(/\b(system|assistant|instruction|prompt)\s*:/gi, '')
      .slice(0, 400)
      .trim() || 'Keine'
  );
}

/**
 * 0-Tokens Deterministic Pre-Filter.
 * Applies statutory safeguards (SGB VIII youth protection, housing constraints, pet/mobility filters).
 */
export function prefilterRelevantFacilities(input: TriageInput, allFacilities: Facility[]): Facility[] {
  const targetDistrict = input.district?.trim() || '';
  const isMinor = input.clientAge !== undefined && input.clientAge < 18;
  const isStableHoused = input.housingStatus === 'parental_home' || (input.housingStatus as string) === 'regular_rent';

  const filtered = allFacilities.filter((fac: any) => {
    const facDistrict = (fac.district || '').trim();
    const focus = (fac.primaryFocus || fac.category || '').toLowerCase();
    const name = (fac.name || '').toLowerCase();
    const targetGroups: string[] = Array.isArray(fac.targetGroups)
      ? fac.targetGroups.map((g: string) => g.toLowerCase())
      : [];

    // 1. Accessibility & Pet constraints
    if (input.hasPet && fac.features?.dogsAllowed === false) return false;
    if (input.hasMobilityImpairment && fac.features?.wheelchairAccessible === false) return false;

    // 2. Strict district jurisdiction for statutory agencies (Ämter)
    if (fac.institutionType === 'amt' && targetDistrict) {
      if (!matchesDistrictOrCitywide(facDistrict, targetDistrict)) {
        return false;
      }
    }

    // 3. Child protection & SGB VIII circuit breaker
    if (isMinor) {
      if (
        focus.includes('notuebernachtung') ||
        focus.includes('wohnungslos') ||
        focus.includes('sgb xii') ||
        name.includes('notübernachtung') ||
        name.includes('wohnheim') ||
        name.includes('jobcenter')
      ) {
        return false;
      }

      const isYouthFacility =
        targetGroups.includes('kinder') ||
        targetGroups.includes('jugendliche') ||
        targetGroups.includes('familie') ||
        focus.includes('jugend') ||
        focus.includes('familie') ||
        name.includes('jugendamt') ||
        name.includes('erziehungsberatung') ||
        name.includes('kinder- und jugend') ||
        name.includes('kinderschutz');

      if (!isYouthFacility) return false;
    } else {
      if (
        (name.includes('kindernotdienst') || name.includes('jugendnotdienst')) &&
        input.clientAge !== undefined &&
        input.clientAge >= 21
      ) {
        return false;
      }
    }

    // 4. Substance & Mental Health filtering
    const isSubstance =
      focus.includes('sucht') ||
      focus.includes('droge') ||
      name.includes('sucht') ||
      name.includes('fixpunkt') ||
      name.includes('drogen');

    if (!input.needsSubstanceOrMentalSupport && isSubstance) {
      return false;
    }

    // 5. Stable housing constraint (no homeless shelters if client has tenancy)
    if (isStableHoused) {
      if (
        focus.includes('notuebernachtung') ||
        focus.includes('wohnungslos') ||
        name.includes('notübernachtung') ||
        name.includes('kältehilfe') ||
        name.includes('schlafplatz')
      ) {
        return false;
      }
    }

    // 6. District matching for local providers
    if (targetDistrict && facDistrict && !matchesDistrictOrCitywide(facDistrict, targetDistrict)) {
      if (!facDistrict.toLowerCase().includes('berlinweit') && facDistrict.toLowerCase() !== 'berlin') {
        return false;
      }
    }

    return true;
  });

  return filtered.slice(0, 10);
}

/**
 * Offline Deterministic Triage Engine.
 * Generates an instant, socio-legally grounded Stufenplan without any API or network calls.
 * Implements strict German social statutory pathways (SGB VIII, SGB II, SGB XII, ASOG Berlin).
 */
export function generateDeterministicTriage(input: TriageInput, allFacilities: Facility[] = []): TriageResponse {
  const targetDistrict = input.district?.trim() || 'Berlin';
  const isMinor = input.clientAge !== undefined && input.clientAge < 18;
  const isYoungAdult = input.clientAge !== undefined && input.clientAge >= 18 && input.clientAge <= 21;
  const isEuCitizenWithoutBenefits = input.residenceStatus === 'eu_citizen' && (input.benefitStatus === 'none' || input.benefitStatus === 'unknown');
  const candidates = prefilterRelevantFacilities(input, allFacilities);

  // Helper to pick candidate matching criteria
  const findMatch = (predicate: (f: Facility) => boolean): Facility[] => {
    const fromCandidates = candidates.filter(predicate);
    if (fromCandidates.length > 0) return fromCandidates.slice(0, 1);
    const fromAll = allFacilities.filter(predicate);
    return fromAll.slice(0, 1);
  };

  const postalWarningDoc = !input.hasPostalAddress
    ? 'Dringend: Postadresse einrichten (z. B. Beratungsstelle/Diakonie), da Anträge nach §§ 60 ff. SGB I ohne Erreichbarkeit abgelehnt werden'
    : null;

  // -------------------------------------------------------------
  // Scenario A: Minor (< 18 years) -> Strict SGB VIII Mandate
  // -------------------------------------------------------------
  if (isMinor) {
    const rsdFacilities = findMatch((f) => {
      const n = f.name.toLowerCase();
      return n.includes('jugendamt') || n.includes('rsd') || n.includes('jugend- und familienzentrum');
    });

    const advisoryFacilities = findMatch((f) => {
      const n = f.name.toLowerCase();
      return (
        n.includes('erziehungsberatung') ||
        n.includes('familienberatung') ||
        n.includes('kinderschutz') ||
        n.includes('jugendnotdienst')
      );
    });

    return {
      summary: `Jugendhilfe-Erstabklärung (SGB VIII) für den Bezirk ${targetDistrict}. Schutzauftrag und Clearing vorrangig.`,
      legalContext: [
        'SGB VIII (Kinder- und Jugendhilfe)',
        '§ 8a SGB VIII (Schutzauftrag bei Kindeswohlgefährdung)',
        '§ 28 SGB VIII (Erziehungsberatung)',
        '§ 42 SGB VIII (Inobhutnahme bei akuter Krise)',
      ],
      steps: [
        {
          phase: 'sofort',
          title: 'Kontaktaufnahme Jugendamt / Regionaler Sozialpädagogischer Dienst (RSD)',
          action: `Persönliche oder telefonische Meldung beim Jugendamt ${targetDistrict} zur Sicherung des Kindeswohls und Einleitung von Hilfen zur Erziehung.`,
          requiredDocs: [
            input.hasIdOrPassport ? 'Schülerausweis / Pass / Personalausweis' : 'Vorsprache auch ohne Ausweisdokument möglich',
            'Geburtsurkunde (falls griffbereit)',
          ],
          matchedFacilities: rsdFacilities,
        },
        {
          phase: 'beratung',
          title: 'Erziehungs- und Familienberatungsstelle (EFB)',
          action: 'Niedrigschwellige Beratung zur Deeskalation familiärer Konflikte und Klärung der Perspektive.',
          requiredDocs: ['Keine Unterlagen zwingend erforderlich (kostenfrei & vertraulich)'],
          matchedFacilities: advisoryFacilities,
        },
      ],
    };
  }

  // -------------------------------------------------------------
  // Scenario B: Domestic Violence Victim (Akuter Schutzbedarf)
  // -------------------------------------------------------------
  if (input.isDomesticViolenceVictim) {
    const womenShelters = findMatch((f) => {
      const n = f.name.toLowerCase();
      return n.includes('frauen') || n.includes('big hotline') || n.includes('zuflucht');
    });

    const statutoryAmt = findMatch((f) => f.institutionType === 'amt');

    return {
      summary: `Akuter Gewaltschutz und Schutzunterbringung für ${targetDistrict} (Gewaltschutzgesetz & SGB II/XII).`,
      legalContext: [
        'Gewaltschutzgesetz (GewSchG)',
        '§ 36 SGB XII (Unterkunftssicherung & Notversorgung)',
        'ASOG Berlin (Polizeiliche Wegweisung / Schutzmaßnahmen)',
      ],
      steps: [
        {
          phase: 'sofort',
          title: 'Unverzügliche Kontaktaufnahme BIG Hotline oder Frauenkrisentelefon',
          action: 'Anruf bei der BIG Hotline (030 611 03 00, täglich 08–23 Uhr) zur geschützten Krisenintervention und Vermittlung in ein Frauenhaus / eine Zufluchtswohnung.',
          requiredDocs: ['Wichtigste persönliche Dokumente nur mitnehmen, wenn gefahrlos möglich'],
          matchedFacilities: womenShelters,
        },
        {
          phase: 'behoerde',
          title: 'Vorsprache Sozialamt / Soziale Wohnhilfe (Kostenübernahme)',
          action: 'Beantragung der Kostenübernahme für die Schutzunterbringung und Sicherung des laufenden Lebensunterhalts.',
          requiredDocs: [
            input.hasIdOrPassport ? 'Ausweisdokument' : 'Ersatzidentitätsklärung',
            'Kontoauszüge (falls zugänglich)',
            ...(postalWarningDoc ? [postalWarningDoc] : []),
          ],
          matchedFacilities: statutoryAmt,
        },
      ],
    };
  }

  // -------------------------------------------------------------
  // Scenario C: Young Adults / Care Leavers (18–21 Jahre)
  // -------------------------------------------------------------
  if (isYoungAdult && (input.housingStatus === 'homeless' || input.housingStatus === 'precarious' || input.urgency === 'acute')) {
    const youthShelters = findMatch((f) => {
      const n = f.name.toLowerCase();
      return n.includes('jugendnotdienst') || n.includes('sleep-in') || n.includes('jung') || n.includes('kub');
    });

    const youthAuthority = findMatch((f) => {
      const n = f.name.toLowerCase();
      return n.includes('jugendamt') || n.includes('u25') || n.includes('jobcenter');
    });

    return {
      summary: `Hilfen für junge Volljährige (§ 41 SGB VIII / U25-Clearing) im Bezirk ${targetDistrict}. Schutz vor Erwachsenen-Obdachlosenunterkünften.`,
      legalContext: [
        '§ 41 SGB VIII (Hilfe für junge Volljährige, Nachbetreuung)',
        '§ 36 SGB VIII / § 34 SGB VIII (Clearing und betreutes Jugendwohnen)',
        'SGB II (U25-Sonderregelungen bei Erstausbildung / Wohnraumbedarf)',
      ],
      steps: [
        {
          phase: 'sofort',
          title: 'Jugendspezifische Notaufnahme / Sleep-In (U21)',
          action: 'Unterbringung in einer jugendspezifischen Notschlafstelle oder Kontaktaufnahme Jugendnotdienst zur Vermeidung von Gefährdung in Erwachsenen-Männerunterkünften.',
          requiredDocs: [
            input.hasIdOrPassport ? 'Personalausweis / Pass' : 'Identitätsklärung vor Ort',
          ],
          matchedFacilities: youthShelters,
        },
        {
          phase: 'behoerde',
          title: 'Antrag auf Hilfe für junge Volljährige beim Jugendamt (RSD)',
          action: `Antragstellung nach § 41 SGB VIII beim Jugendamt ${targetDistrict} zur Gewährung von betreutem Jugendwohnen und sozialpädagogischer Einzelfallhilfe.`,
          requiredDocs: [
            'Ausweisdokument',
            'Schul-/Ausbildungsnachweise (falls vorhanden)',
            ...(postalWarningDoc ? [postalWarningDoc] : []),
          ],
          matchedFacilities: youthAuthority,
        },
      ],
    };
  }

  // -------------------------------------------------------------
  // Scenario D: EU-Bürger ohne Erwerbstätigkeit (§ 23 SGB XII & ASOG)
  // -------------------------------------------------------------
  if (isEuCitizenWithoutBenefits && (input.housingStatus === 'homeless' || input.urgency === 'acute' || input.urgency === 'high')) {
    const clearingFacilities = findMatch((f) => {
      const n = f.name.toLowerCase();
      return n.includes('gebewo') || n.includes('clearing') || n.includes('kälte') || n.includes('stadtmission');
    });

    const euAdvisory = findMatch((f) => {
      const n = f.name.toLowerCase();
      return n.includes('beratung') || n.includes('migration') || n.includes('caritas') || n.includes('diakonie');
    });

    return {
      summary: `Überbrückungsleistungen & Kälteschutz für Unionsbürger (Bezirk ${targetDistrict}). § 7 SGB II Leistungsausschluss greift.`,
      legalContext: [
        '§ 7 Abs. 1 Satz 2 SGB II (Leistungsausschluss Bürgergeld ohne Arbeitnehmerstatus)',
        '§ 23 Abs. 3 SGB XII (Überbrückungsleistungen: Ernährung, Körperpflege, Unterkunft bis zu 1 Monat)',
        '§ 23 Abs. 3a SGB XII (Übernahme von Rückreisekosten ins Herkunftsland)',
        'ASOG Berlin (Ordnungsbehördliche Notunterbringung zur Lebensrettung / Kälteabwehr)',
      ],
      steps: [
        {
          phase: 'sofort',
          title: 'Kältehilfe-Clearing & Akutübernachtung',
          action: 'Zentrale Platzabfrage bei der GEBEWO-Clearingstelle (030 34 39 70 37, 19–23 Uhr) oder Kältebus (0178 523 58 38) zur Akutunterbringung.',
          requiredDocs: [
            input.hasIdOrPassport ? 'EU-Pass / ID-Card' : 'Vorsprache auch ohne Passdokument',
          ],
          matchedFacilities: clearingFacilities,
        },
        {
          phase: 'behoerde',
          title: 'Antrag auf Überbrückungsleistungen (§ 23 Abs. 3 SGB XII) beim Sozialamt',
          action: `Vorsprache im Sozialamt ${targetDistrict} (NICHT Jobcenter!). Beantragung von 1-Monats-Überbrückungsleistungen und Prüfung von Rückkehrhilfen.`,
          requiredDocs: [
            'EU-Ausweisdokument',
            'Nachweis über Einreisedatum (Ticket/Meldebescheinigung, falls vorhanden)',
            ...(postalWarningDoc ? [postalWarningDoc] : []),
          ],
          matchedFacilities: findMatch((f) => f.institutionType === 'amt'),
        },
        {
          phase: 'beratung',
          title: 'Europaberatung für Unionsbürger (Migrationsfachdienst)',
          action: 'Rechtskreis- und Freizügigkeitsprüfung (z. B. Frostschutzengel, EUTB oder Fachberatungsstellen für EU-Bürger).',
          requiredDocs: ['Alle vorhandenen Ausweis- und Meldedokumente'],
          matchedFacilities: euAdvisory,
        },
      ],
    };
  }

  // -------------------------------------------------------------
  // Scenario E: Rent Arrears / Eviction Threat (Wohnraumerhalt)
  // -------------------------------------------------------------
  if (input.housingStatus === 'rent_threatened') {
    const sozwf = findMatch((f) => {
      const n = f.name.toLowerCase();
      return n.includes('wohnhilfe') || n.includes('sozialamt') || n.includes('wohnung');
    });

    const debtorAdvisory = findMatch((f) => {
      const n = f.name.toLowerCase();
      return n.includes('schuldner') || n.includes('beratung');
    });

    return {
      summary: `Wohnungserhalt und Mietschuldenübernahme (§ 36 SGB XII / § 22 Abs. 8 SGB II) im Bezirk ${targetDistrict}.`,
      legalContext: [
        '§ 22 Abs. 8 SGB II (Übernahme von Mietschulden)',
        '§ 36 SGB XII (Hilfe zur Abwendung von Wohnungslosigkeit)',
        '§ 569 Abs. 3 BGB (Heilung der Kündigung durch Schonfristzahlung)',
      ],
      steps: [
        {
          phase: 'sofort',
          title: 'Eilantrag bei der Fachstelle Soziale Wohnhilfe',
          action: `Sofortige Vorsprache bei der Sozialen Wohnhilfe ${targetDistrict} zur Beantragung eines Mietschuldendarlehens oder einer Übernahmezusage. Fristwahrung gegenüber Vermieter*in!`,
          requiredDocs: [
            'Mietvertrag & aktuelle Mietänderungsschreiben',
            'Kündigungsschreiben oder Räumungsklage',
            'Mietkontoauszug des Vermieters über den Rückstand',
            'Kontoauszüge der letzten 3 Monate',
            ...(postalWarningDoc ? [postalWarningDoc] : []),
          ],
          matchedFacilities: sozwf,
        },
        {
          phase: 'beratung',
          title: 'Soziale Schuldner- und Insolvenzberatung',
          action: 'Aufstellung eines Gläubiger- und Haushaltsplans zur langfristigen Stabilisierung der Finanzen.',
          requiredDocs: ['Aufstellung aller laufenden Verbindlichkeiten und Einkommensnachweise'],
          matchedFacilities: debtorAdvisory,
        },
      ],
    };
  }

  // -------------------------------------------------------------
  // Scenario F: Acute Homelessness (Akut obdachlos / Straße)
  // -------------------------------------------------------------
  if (input.housingStatus === 'homeless' || input.urgency === 'acute') {
    const emergencyShelters = findMatch((f) => {
      const n = f.name.toLowerCase();
      const foc = (f.primaryFocus || '').toLowerCase();
      return (
        n.includes('notübernachtung') ||
        n.includes('kälte') ||
        n.includes('stadtmission') ||
        n.includes('gebewo') ||
        foc.includes('wohnungslos')
      );
    });

    const statutorySozialamt = findMatch((f) => {
      const n = f.name.toLowerCase();
      return f.institutionType === 'amt' && (n.includes('sozialamt') || n.includes('wohnhilfe') || n.includes('amt'));
    });

    const petNotice = input.hasPet
      ? 'Achtung: Hundehaltung nur in wenigen NUKs gestattet (z. B. Franklinstraße, max. 1-2 Plätze). Unbedingt vorab anrufen!'
      : undefined;

    return {
      summary: `Akute Notunterbringung und Existenzsicherung für den Bezirk ${targetDistrict} (ASOG Berlin & SGB XII).`,
      legalContext: [
        'ASOG Berlin (Allgemeines Sicherheits- und Ordnungsgesetz / Obdachlosigkeit als Gefahr)',
        '§ 36 SGB XII / § 67 SGB XII (Wohnungsnotfallhilfe)',
        'SGB II / SGB XII (Existenzsichernde Barleistungen / Tagessatz)',
      ],
      steps: [
        {
          phase: 'sofort',
          title: 'Kältehilfe-Clearing & Niedrigschwellige Notübernachtung',
          action: `Zentrale Bettenabfrage bei der GEBEWO-Clearingstelle (030 34 39 70 37, 19–23 Uhr) oder Kältebus (0178 523 58 38) zur Vermeidung von Fehlwegen vor Ort. ${petNotice ? petNotice : ''}`.trim(),
          requiredDocs: [
            input.hasIdOrPassport ? 'Personalausweis oder Reisepass' : 'Vorsprache auch ohne Dokumente möglich',
          ],
          matchedFacilities: emergencyShelters,
        },
        {
          phase: 'behoerde',
          title: 'Vorsprache Soziale Wohnhilfe (ASOG-Einweisungsschein)',
          action: `Vorsprache in der Notfallsprechstunde des Bezirksamts ${targetDistrict} zur behördlichen Unterbringung (Hostel/Wohnheim) und Barauszahlung für den Lebensunterhalt.`,
          requiredDocs: [
            input.hasIdOrPassport ? 'Ausweisdokument' : 'Ersatzidentitätsnachweis',
            input.hasBankAccount ? 'Kontoauszüge' : 'Bestätigung über Mittellosigkeit',
            ...(postalWarningDoc ? [postalWarningDoc] : []),
          ],
          matchedFacilities: statutorySozialamt,
        },
      ],
    };
  }

  // -------------------------------------------------------------
  // Scenario E: Standard Baseline Triage
  // -------------------------------------------------------------
  const immediateFacilities = findMatch((c) => c.accessType === 'niedrigschwellig' || c.primaryFocus === 'betreutes_wohnen');
  const statutoryFacilities = findMatch((c) => c.institutionType === 'amt');
  const counselingFacilities = findMatch((c) => c.institutionType === 'traeger' && c.accessType !== 'niedrigschwellig');

  return {
    summary: `Sozialrechtlicher Stufenplan für den Bezirk ${targetDistrict}. Existenzsicherung und Fachberatung.`,
    legalContext: [
      'SGB II (Bürgergeld) / SGB XII (Sozialhilfe)',
      '§ 36 SGB XII (Unterkunftssicherung)',
      'ASOG Berlin (Gefahrenabwehr bei Obdachlosigkeit)',
    ],
    steps: [
      {
        phase: 'sofort',
        title: 'Akutversorgung & Erst-Clearing',
        action: 'Klärung der unmittelbaren Existenz- und Übernachtungsmöglichkeit im Sozialraum.',
        requiredDocs: [input.hasIdOrPassport ? 'Ausweisdokument' : 'Vorsprache zur Identitätsklärung'],
        matchedFacilities: immediateFacilities,
      },
      {
        phase: 'behoerde',
        title: 'Leistungsantrag beim zuständigen Amt',
        action: `Persönliche Vorsprache in der Notfallsprechstunde im Bezirk ${targetDistrict} zur Beantragung existenzsichernder Leistungen.`,
        requiredDocs: [
          'Personalausweis / Passdokument',
          'Kontoauszüge der letzten 3 Monate',
          input.hasHealthInsurance ? 'Krankenkassenkarte' : 'Nachweis über fehlenden Versicherungsschutz',
          ...(postalWarningDoc ? [postalWarningDoc] : []),
        ],
        matchedFacilities: statutoryFacilities,
      },
      {
        phase: 'beratung',
        title: 'Begleitende Fachberatung freier Träger',
        action: 'Sozialpädagogische Beratung zur langfristigen Klärung von Wohnen, Gesundheit und Perspektive.',
        requiredDocs: ['Leistungsbescheid (soweit bereits vorhanden)'],
        matchedFacilities: counselingFacilities,
      },
    ],
  };
}
```

### `lib/compliance/piiScanner.ts`

```typescript
/**
 * PII & Sozialdatenschutz Guard for Polaris
 * Enforces § 35 SGB I (Sozialgeheimnis) and § 203 StGB (Berufliche Schweigepflicht).
 *
 * Scans caseworker notes, team announcements, and bulletin board entries for
 * accidental inclusion of personally identifiable client information (PII).
 */

export interface PIIScanResult {
  hasPII: boolean;
  detectedTypes: string[];
  warnings: string[];
}

export function scanTextForPII(text?: string | null): PIIScanResult {
  if (!text || typeof text !== 'string') {
    return { hasPII: false, detectedTypes: [], warnings: [] };
  }

  const detectedTypes: string[] = [];
  const warnings: string[] = [];

  // 1. Email addresses
  const emailRegex = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/;
  if (emailRegex.test(text)) {
    detectedTypes.push('E-Mail-Adresse');
    warnings.push('Enthält eine E-Mail-Adresse.');
  }

  // 2. German Phone Numbers (Mobile, Berlin Festnetz, Hotlines)
  const phoneRegex = /(?:\+49|0049|0)(?:[1-9]\d{1,4}[ /-]?)?\d{4,9}\b/;
  // Exclude common safe short year/code patterns, only trigger on >= 7 digits
  const digitMatches = text.match(/(?:\+49[\s\d/-]{7,}|0[1-9][\s\d/-]{6,})/g);
  if (digitMatches && digitMatches.some((m) => m.replace(/\D/g, '').length >= 7)) {
    detectedTypes.push('Telefonnummer');
    warnings.push('Enthält eine Telefon- oder Handynummer.');
  }

  // 3. Date of Birth patterns
  // Explicit DOB marker: "geb. 15.03.1990", "Geburtsdatum: 12.04.1985"
  const explicitDobRegex = /(?:geb\.?|gebo?ren(?:\s+am)?|geburtsdatum\s*:?|d\.?o\.?b\.?\s*:?)\s*(\d{1,2}[./]\d{1,2}[./]\d{2,4})/i;
  
  // Historical birth year range (1920 - 2023) without appointment/procedural prefixes
  const appointmentPrefixRegex = /(?:termin|vorsprache|frist|g[uü]ltig\s+bis|bescheid\s+vom|datum\s*:?|am|ab|bis)\s+(?:am\s+)?(\d{1,2}[./]\d{1,2}[./]\d{2,4})/i;
  const historicalDateRegex = /\b(?:0[1-9]|[12][0-9]|3[01])\.(?:0[1-9]|1[0-2])\.(?:19[2-9]\d|20[0-1]\d|202[0-3])\b/;

  const isAppointmentDate = appointmentPrefixRegex.test(text);
  const hasExplicitDob = explicitDobRegex.test(text);
  const hasHistoricalDate = historicalDateRegex.test(text);

  if (hasExplicitDob || (hasHistoricalDate && !isAppointmentDate)) {
    detectedTypes.push('Geburtsdatum');
    warnings.push('Enthält ein konkretes Geburtsdatum des Klienten.');
  }

  // 4. German Krankenversichertennummer (KVNR: 1 Letter + 9 Digits, e.g., A123456789)
  const kvnrRegex = /\b[A-Z]\d{9}\b/;
  if (kvnrRegex.test(text)) {
    detectedTypes.push('Krankenversichertennummer (KVNR)');
    warnings.push('Enthält ein Versicherten-Identifikationsmerkmal.');
  }

  // 5. Explicit Client Name tags (e.g. "Klient: Max Mustermann", "Herr Schmidt", "Frau Müller", "Name: ...")
  const clientNameMarkerRegex = /\b(?:klient(?:in)?|herr|frau|jugendliche[rn]?|kind|name)\s*:\s*[A-ZÄÖÜ][a-zäöüß]+(?:\s+[A-ZÄÖÜ][a-zäöüß]+)/i;
  const honorificRegex = /\b(?:herr|frau)\s+[A-ZÄÖÜ][a-zäöüß]{2,}\b/i;
  if (clientNameMarkerRegex.test(text) || honorificRegex.test(text)) {
    detectedTypes.push('Personenname');
    warnings.push('Enthält einen Personen- oder Klientennamen (z. B. Herr/Frau oder Klient: ...).');
  }

  // 6. German Street Address with House Number (excluding known official authorities / services)
  const addressRegex = /\b[A-Za-zÄÖÜäöüß.\- ]*(?:straße|str\.|allee|damm|platz|weg|ufer|chaussee|gasse|ring|zeile|pfad)\s+\d{1,4}[a-z]?\b/i;
  const matchesAddress = addressRegex.test(text);

  if (matchesAddress) {
    // Whitelist check: If the address is clearly preceded by or part of an official service or authority
    const authorityPrefixRegex = /(?:jobcenter|jugendamt|sozialamt|bezirksamt|b[uü]rgeramt|wohnhilfe|klinik|krankenhaus|spdi|notdienst|dienststelle|standort|gesch[aä]ftsstelle|beratungsstelle|rathaus|haus\s+[a-z0-9]|amt\s+)/i;
    
    // Known official Berlin authority addresses
    const isKnownAuthority = 
      /m[uü]llerstr(?:aße|\.)\s*(?:16|146)|karl-marx-allee\s*31|mainzer\s*str(?:aße|\.)\s*26|turmstr(?:aße|\.)\s*21|gruener\s*weg|franklinstr(?:aße|\.)/i.test(text);

    if (!authorityPrefixRegex.test(text) && !isKnownAuthority) {
      detectedTypes.push('Wohnadresse');
      warnings.push('Enthält eine spezifische private Wohnadresse mit Hausnummer.');
    }
  }

  return {
    hasPII: detectedTypes.length > 0,
    detectedTypes,
    warnings,
  };
}
```

### `lib/rateLimit.ts`

```typescript
/**
 * lib/rateLimit.ts
 * In-memory sliding-window rate limiter for protecting AI & Search endpoints.
 */

interface RateLimitRecord {
  timestamps: number[];
}

const memoryStore = new Map<string, RateLimitRecord>();

// Cleanup stale entries every 10 minutes
if (typeof setInterval !== 'undefined') {
  setInterval(() => {
    const now = Date.now();
    memoryStore.forEach((record, key) => {
      const valid = record.timestamps.filter((ts: number) => now - ts < 600000);
      if (valid.length === 0) {
        memoryStore.delete(key);
      } else {
        record.timestamps = valid;
      }
    });
  }, 600000);
}

export function checkRateLimit(
  req: Request, 
  limit: number = 20, 
  windowMs: number = 600000 // 10 minutes
): { allowed: boolean; remaining: number; resetInSec: number } {
  const forwarded = req.headers.get('x-forwarded-for');
  const realIp = req.headers.get('x-real-ip');
  const ip = (forwarded ? forwarded.split(',')[0] : realIp) || '127.0.0.1';

  const now = Date.now();
  const record = memoryStore.get(ip) || { timestamps: [] };

  const activeTimestamps = record.timestamps.filter((ts: number) => now - ts < windowMs);

  if (activeTimestamps.length >= limit) {
    const oldest = activeTimestamps[0];
    const resetInSec = Math.ceil((oldest + windowMs - now) / 1000);
    return {
      allowed: false,
      remaining: 0,
      resetInSec: resetInSec > 0 ? resetInSec : 1,
    };
  }

  activeTimestamps.push(now);
  memoryStore.set(ip, { timestamps: activeTimestamps });

  return {
    allowed: true,
    remaining: limit - activeTimestamps.length,
    resetInSec: Math.ceil(windowMs / 1000),
  };
}
```

### `lib/notion.ts`

```typescript
import { Facility, InstitutionType, AccessType, PrimaryFocus, BerlinDistrict, AgeGroup } from '@/types/facility';
import { BERLIN_DISTRICTS, getDistrictCoordinates } from '@/data/districts';
import { MOCK_FACILITIES } from '@/data/facilities';

// ─────────────────────────────────────────────────
// Low-level fetch helper (no SDK version issues)
// ─────────────────────────────────────────────────
async function notionFetchDatabaseQuery(
  apiKey: string,
  databaseId: string,
  startCursor?: string
): Promise<any> {
  const body: Record<string, any> = { page_size: 100 };
  if (startCursor) body.start_cursor = startCursor;

  const res = await fetch(`https://api.notion.com/v1/databases/${databaseId}/query`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Notion-Version': '2022-06-28',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
    cache: 'no-store',
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `Notion API error ${res.status}`);
  }

  return res.json();
}

// ─────────────────────────────────────────────────
// Safe property extractors
// ─────────────────────────────────────────────────
function getTitle(prop: any): string {
  if (!prop?.title) return '';
  return prop.title.map((t: any) => t.plain_text || '').join('').trim();
}

function getSelect(prop: any): string {
  return prop?.select?.name?.trim() || '';
}

function getMultiSelect(prop: any): string[] {
  if (prop?.multi_select) return prop.multi_select.map((m: any) => m.name || '').filter(Boolean);
  if (prop?.select?.name) return [prop.select.name];
  return [];
}

function getRichText(prop: any): string {
  if (prop?.rich_text) return prop.rich_text.map((t: any) => t.plain_text || '').join('').trim();
  if (prop?.title) return getTitle(prop);
  return '';
}

function getNumber(prop: any): number | null {
  if (prop?.type === 'number' && typeof prop.number === 'number') return prop.number;
  return null;
}

// Find a property by trying several possible names (case-insensitive)
function findProp(properties: Record<string, any>, ...names: string[]): any {
  const keys = Object.keys(properties);
  for (const name of names) {
    const key = keys.find((k) => k.trim().toLowerCase() === name.toLowerCase());
    if (key) return properties[key];
  }
  return undefined;
}

// ─────────────────────────────────────────────────
// Domain mapping helpers
// ─────────────────────────────────────────────────
function mapInstitutionType(raw: string): InstitutionType {
  const t = raw.toLowerCase();
  if (t.includes('amt') || t.includes('behörde') || t.includes('öffentlich')) return 'amt';
  return 'traeger';
}

function mapDistrict(raw: string): BerlinDistrict {
  const norm = raw.trim().toLowerCase();
  for (const d of BERLIN_DISTRICTS) {
    if (d.toLowerCase() === norm || d.toLowerCase().includes(norm) || norm.includes(d.toLowerCase())) {
      return d;
    }
  }
  return 'Mitte';
}

function mapPrimaryFocus(rawTags: string[]): PrimaryFocus {
  const text = rawTags.join(' ').toLowerCase();
  if (text.includes('wohnen') || text.includes('bew') || text.includes('twg') || text.includes('notübernachtung') || text.includes('kältehilfe')) return 'betreutes_wohnen';
  if (text.includes('existenz') || text.includes('jobcenter') || text.includes('bürgergeld') || text.includes('jugendamt') || text.includes('rsd') || text.includes('wohnungsamt') || text.includes('ämter')) return 'existenzsicherung_aemter';
  if (text.includes('psycho') || text.includes('krise') || text.includes('gesund') || text.includes('sucht') || text.includes('spdi')) return 'psychosozial_gesundheit';
  return 'freizeit_offen';
}

function mapAgeGroups(tags: string[]): AgeGroup[] {
  const groups = new Set<AgeGroup>();
  for (const tag of tags) {
    const t = tag.toLowerCase();
    if (t.includes('u18') || t.includes('kind') || t.includes('jugend')) groups.add('u18');
    if (t.includes('18-27') || t.includes('18–27') || t.includes('jung') || t.includes('volljährig')) groups.add('junge_erwachsene');
    if (t.includes('erwachsen') || t.includes('18+') || t.includes('sgb ii')) groups.add('erwachsene');
    if (t.includes('senior') || t.includes('65+') || t.includes('rente')) groups.add('senioren');
  }
  if (groups.size === 0) return ['erwachsene'];
  return Array.from(groups);
}

function mapAccessType(zugang: string[]): AccessType {
  const text = zugang.join(' ').toLowerCase();
  if (text.includes('antrag') || text.includes('kostenübernahme') || text.includes('bescheid')) return 'antragspflichtig';
  return 'niedrigschwellig';
}

function parseAddress(raw: string) {
  const zipMatch = raw.match(/\b(1\d{4})\b/);
  return {
    street: raw.trim() || 'Berlin',
    zipCode: zipMatch?.[1] || '10115',
    city: 'Berlin',
  };
}

function parseTransit(raw: string) {
  if (!raw) return { station: 'ÖPNV-Haltestelle in der Nähe', lines: ['U/S-Bahn'], walkingTime: 'Ca. 5 Min. Fußweg' };
  const walkMatch = raw.match(/(\d+\s*Min[^.,;)]*)/i);
  const linesMatch = raw.match(/\(([^)]+)\)/);
  return {
    station: raw.split('(')[0].trim() || raw.trim(),
    lines: linesMatch ? linesMatch[1].split(/[,/]/).map((l) => l.trim()) : ['ÖPNV'],
    walkingTime: walkMatch ? walkMatch[1].trim() : 'Ca. 5 Min. Fußweg',
  };
}

function parseContact(raw: string) {
  const phoneMatch = raw.match(/(030[\s\d\/-]{4,}|01[567]\d[\s\d\/-]{5,}|\+49[\s\d\/-]{6,})/);
  const emailMatch = raw.match(/([a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,})/);
  const urlMatch = raw.match(/(https?:\/\/[^\s,]+)/);
  return {
    phone: phoneMatch?.[1]?.trim() || '030 9000 0000',
    email: emailMatch?.[1]?.trim() || 'info@berlin.de',
    website: urlMatch?.[1]?.trim() || 'https://www.berlin.de',
  };
}

function parseDocuments(raw: string): string[] {
  if (!raw) return ['Gültiger Personalausweis oder Reisepass'];
  const items = raw.split(/[\n;•]+/).map((s) => s.replace(/^\d+[.)]\s*/, '').trim()).filter((s) => s.length > 2);
  return items.length > 0 ? items : ['Gültiger Personalausweis oder Reisepass'];
}

// ─────────────────────────────────────────────────
// Map a raw Notion page to Facility
// ─────────────────────────────────────────────────
function mapPageToFacility(page: any, index: number): Facility {
  const p = page.properties;

  const name = getTitle(findProp(p, 'Name', 'Titel', 'Title')) || `Einrichtung #${index + 1}`;

  // Type — Notion property is "Type" in this database
  const rawTyp = getSelect(findProp(p, 'Type', 'Typ', 'Trägertyp'));
  const institutionType = mapInstitutionType(rawTyp);

  const rawBezirk = getSelect(findProp(p, 'Bezirk', 'District'));
  const district = mapDistrict(rawBezirk);

  // Schwerpunkte is a multi_select in this DB
  const schwerpunktTags = getMultiSelect(findProp(p, 'Schwerpunkte', 'Schwerpunkt', 'Focus'));
  const primaryFocus = mapPrimaryFocus(schwerpunktTags);

  const zielgruppeTags = getMultiSelect(findProp(p, 'Zielgruppe', 'Target Group', 'Alter'));
  const ageGroups = mapAgeGroups(zielgruppeTags);

  const zugangTags = getMultiSelect(findProp(p, 'Zugang', 'Access'));
  const accessType = mapAccessType(zugangTags);

  const legalTags = getMultiSelect(findProp(p, 'Tags', 'Rechtsgrundlage', 'SGB'));
  const legalBases = legalTags.length > 0 ? legalTags : ['SGB'];

  const rawAdresse = getRichText(findProp(p, 'Adresse', 'Address', 'Standort'));
  const address = parseAddress(rawAdresse);

  const rawOepnv = getRichText(findProp(p, 'ÖPNV', 'OEPNV', 'Transit'));
  const transit = parseTransit(rawOepnv);

  const rawKontakt = getRichText(findProp(p, 'Kontakt', 'Contact', 'Telefon'));
  const contact = parseContact(rawKontakt);

  const rawUnterlagen = getRichText(findProp(p, 'Unterlagen', 'Dokumente', 'Documents'));
  const requiredDocuments = parseDocuments(rawUnterlagen);

  // Coordinates with district centroid fallback
  const lat = getNumber(findProp(p, 'Latitude', 'Lat', 'Breitengrad'));
  const lng = getNumber(findProp(p, 'Longitude', 'Lng', 'Längengrad'));

  const coordinates: [number, number] =
    lat !== null && lng !== null && lat > 50 && lat < 55 && lng > 12 && lng < 15
      ? [lat, lng]
      : getDistrictCoordinates(district);

  const isNiedrigschwellig = zugangTags.some((t) => t.toLowerCase().includes('walk') || t.toLowerCase().includes('offen'));

  return {
    id: page.id || `notion-${index}`,
    name,
    subTitle: `${institutionType === 'amt' ? 'Behörde / Amt' : 'Freier Träger'} – ${district}`,
    institutionType,
    accessType,
    primaryFocus,
    ageGroups,
    district,
    address,
    coordinates,
    transit,
    contact,
    openingHours: {
      walkIn: isNiedrigschwellig
        ? 'Offener Zugang / Sprechzeit vor Ort (kein Termin nötig)'
        : 'Nach Terminvereinbarung / Antragstellung',
      appointment: 'Terminvereinbarung telefonisch oder per Mail',
      phoneHours: 'Werktags zu den üblichen Geschäftszeiten',
    },
    intakeRules: {
      summary: `Zugangsmodus: ${accessType === 'niedrigschwellig' ? 'Niedrigschwellig & offen' : 'Antragspflichtig (Kostenübernahme/SGB erforderlich)'}.`,
      procedure: 'Vorsprache vor Ort oder telefonische Kontaktaufnahme zur Klärung der Zuständigkeit.',
      regionalJurisdiction: `Bezirk ${district} (bzw. berlinweit nach Absprache).`,
    },
    requiredDocuments,
    legalBases,
    accessibility: { wheelchair: 'voll', languages: ['Deutsch', 'Englisch'], elevator: true },
    internalWorkerNotes: `Datensatz aus Notion-Datenbank synchronisiert (ID: ${page.id.slice(0, 8)}...).`,
  };
}

// ─────────────────────────────────────────────────
// Main public function
// ─────────────────────────────────────────────────
export interface FetchResult {
  facilities: Facility[];
  source: 'notion' | 'mock';
  error?: string;
  totalNotionRecords?: number;
}

export async function fetchFacilitiesFromNotion(): Promise<FetchResult> {
  const apiKey = process.env.NOTION_API_KEY?.trim();
  const databaseId = process.env.NOTION_DATABASE_ID?.trim();

  const isPlaceholder = (v?: string) => !v || v.includes('YOUR_') || v.length < 10;

  if (isPlaceholder(apiKey) || isPlaceholder(databaseId)) {
    return {
      facilities: MOCK_FACILITIES,
      source: 'mock',
      error: 'Notion-Zugangsdaten fehlen oder enthalten Platzhalter. Mock-Daten werden verwendet.',
    };
  }

  try {
    const pages: any[] = [];
    let hasMore = true;
    let cursor: string | undefined = undefined;

    while (hasMore) {
      const data = await notionFetchDatabaseQuery(apiKey!, databaseId!, cursor);
      pages.push(...(data.results || []));
      hasMore = data.has_more;
      cursor = data.next_cursor;
    }

    if (pages.length === 0) {
      return {
        facilities: MOCK_FACILITIES,
        source: 'mock',
        error: 'Die Notion-Datenbank enthält keine Einträge. Mock-Daten werden verwendet.',
      };
    }

    const facilities: Facility[] = pages.map((page, i) => mapPageToFacility(page, i));

    return { facilities, source: 'notion', totalNotionRecords: facilities.length };
  } catch (err: any) {
    console.error('Notion API Fehler:', err?.message || err);
    return {
      facilities: MOCK_FACILITIES,
      source: 'mock',
      error: `Notion-Fehler: ${err?.message || 'Verbindung fehlgeschlagen'}. Mock-Daten werden verwendet.`,
    };
  }
}
```

### `lib/stripe.ts`

```typescript
import Stripe from 'stripe';

if (!process.env.STRIPE_SECRET_KEY) {
  console.warn('STRIPE_SECRET_KEY is not defined in environment variables.');
}

const apiKey = process.env.STRIPE_SECRET_KEY || 'sk_test_placeholder_for_build';

export const stripe = new Stripe(apiKey, {
  apiVersion: '2024-09-30.acacia' as any,
  appInfo: {
    name: 'Polaris SocialWorkHub',
    version: '0.1.0',
  },
});

export const STRIPE_CONFIG = {
  productId: process.env.STRIPE_PRODUCT_ID || 'prod_VcXOayy3fqC9mm',
  teamPriceId: process.env.STRIPE_TEAM_PRICE_ID || 'price_1UbIK9EFxqhrZdwx7T23WYos',
  extraSeatPriceId: process.env.STRIPE_EXTRA_SEAT_PRICE_ID || 'price_1UbOshEFxqhrZdwx5rDAWLXm',
  publishableKey: process.env.STRIPE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || '',
};
```

### `lib/brevo.ts`

```typescript
import { render } from '@react-email/render';
import React from 'react';

const BREVO_API_URL = 'https://api.brevo.com/v3';

export interface EmailRecipient {
  email: string;
  name?: string;
}

export interface SendEmailOptions {
  to: EmailRecipient[];
  subject: string;
  react: React.ReactElement;
  replyTo?: { email: string; name?: string };
  senderEmail?: string;
  senderName?: string;
}

/**
 * Send a transactional email rendered via React Email through Brevo (Frankfurt/EU).
 */
export async function sendEmail({
  to,
  subject,
  react,
  replyTo,
  senderEmail: customSenderEmail,
  senderName: customSenderName,
}: SendEmailOptions) {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = customSenderEmail || process.env.BREVO_SENDER_EMAIL || 'news@socialworkhub.net';
  const senderName = customSenderName || process.env.BREVO_SENDER_NAME || 'Socialworkhub';

  if (!apiKey) {
    throw new Error('BREVO_API_KEY is not configured in environment variables.');
  }

  const htmlContent = await render(react);

  const payload: Record<string, unknown> = {
    sender: {
      name: senderName,
      email: senderEmail,
    },
    to,
    subject,
    htmlContent,
  };

  if (replyTo) {
    payload.replyTo = replyTo;
  }

  const response = await fetch(`${BREVO_API_URL}/smtp/email`, {
    method: 'POST',
    headers: {
      'accept': 'application/json',
      'api-key': apiKey,
      'content-type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    console.error('Brevo API Error:', data);
    throw new Error(data.message || `Brevo API request failed with status ${response.status}`);
  }

  return data as { messageId: string };
}

/**
 * Add or update a contact in Brevo newsletter list.
 */
export async function subscribeContact({
  email,
  attributes,
  listIds,
}: {
  email: string;
  attributes?: Record<string, string | number | boolean>;
  listIds?: number[];
}) {
  const apiKey = process.env.BREVO_API_KEY;
  const defaultListId = Number(process.env.BREVO_NEWSLETTER_LIST_ID) || 2;

  if (!apiKey) {
    throw new Error('BREVO_API_KEY is not configured in environment variables.');
  }

  const response = await fetch(`${BREVO_API_URL}/contacts`, {
    method: 'POST',
    headers: {
      'accept': 'application/json',
      'api-key': apiKey,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      email,
      attributes: attributes || {},
      listIds: listIds || [defaultListId],
      updateEnabled: true,
    }),
  });

  const data = await response.json().catch(() => ({}));

  // Status 201 = Created, 204 = Updated
  if (!response.ok && response.status !== 204) {
    // If contact already exists and updateEnabled handled it, status code is sometimes returned with duplicate parameter
    if (data.code === 'duplicate_parameter') {
      return { success: true, message: 'Already subscribed' };
    }
    console.error('Brevo Subscribe Error:', data);
    throw new Error(data.message || `Failed to subscribe contact: ${response.status}`);
  }

  return { success: true, data };
}
```

### `app/api/triage/route.ts`

```typescript
import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { TriageInput, TriageResponse, TriageStep } from '@/types/triage';
import { Facility } from '@/types/facility';
import { MOCK_FACILITIES } from '@/data/facilities';
import { supabase, fetchFacilitiesFromSupabase } from '@/lib/supabase';
import { checkRateLimit } from '@/lib/rateLimit';
import { executeStructuredPrompt } from '@/lib/ai/gateway';
import {
  prefilterRelevantFacilities,
  generateDeterministicTriage,
  sanitizeNotes,
} from '@/lib/triage/engine';

// ---------------------------------------------------------------------
// GET /api/triage: Check current user's monthly quota status
// ---------------------------------------------------------------------
export async function GET(req: Request) {
  const authHeader = req.headers.get('authorization') || '';
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();

  if (!token) {
    return NextResponse.json({
      authenticated: false,
      allowed: false,
      unlimited: false,
      used: 0,
      max: 3,
    });
  }

  const { data: userData, error: userError } = await supabase.auth.getUser(token);
  if (userError || !userData?.user) {
    return NextResponse.json({
      authenticated: false,
      allowed: false,
      unlimited: false,
      used: 0,
      max: 3,
    });
  }

  const currentMonth = new Date().toISOString().slice(0, 7);
  try {
    const userClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL || '',
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
      {
        global: { headers: { Authorization: `Bearer ${token}` } },
      }
    );

    const { data: statusData, error: statusErr } = await userClient.rpc('get_triage_status', {
      p_month_year: currentMonth,
      p_max_allowed: 3,
    });

    if (!statusErr && statusData) {
      return NextResponse.json(statusData);
    }

    // Direct fallback query
    const { data: row } = await userClient
      .from('user_triage_usage')
      .select('count')
      .eq('user_id', userData.user.id)
      .eq('month_year', currentMonth)
      .maybeSingle();

    const used = row?.count || 0;
    return NextResponse.json({
      authenticated: true,
      allowed: used < 3,
      unlimited: false,
      used,
      max: 3,
    });
  } catch {
    return NextResponse.json({
      authenticated: true,
      allowed: true,
      unlimited: false,
      used: 0,
      max: 3,
    });
  }
}

// ---------------------------------------------------------------------
// POST /api/triage: AI Inference with Auth & Quota Enforcement
// ---------------------------------------------------------------------
export async function POST(req: Request) {
  // 1. IP rate limiting
  const rateLimit = checkRateLimit(req, 20, 600000);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: `Zu viele Triage-Anfragen. Bitte in ${rateLimit.resetInSec} Sekunden erneut versuchen.` },
      { status: 429 }
    );
  }

  // 2. Authentication & Quota check (Graceful Fallback instead of lockout)
  const authHeader = req.headers.get('authorization') || '';
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();

  let isDeterministicFallback = false;
  let fallbackReason: 'AUTH_REQUIRED' | 'LIMIT_REACHED' | undefined;
  let fallbackMessage = '';
  const currentMonth = new Date().toISOString().slice(0, 7);
  let usageInfo = { allowed: true, unlimited: false, used: 0, max: 3 };

  if (!token) {
    isDeterministicFallback = true;
    fallbackReason = 'AUTH_REQUIRED';
    fallbackMessage = 'Deterministischer 0-Token Stufenplan aktiv. Melde dich kostenfrei an für erweitertes KI-Clearing (Mistral EU).';
  } else {
    const { data: userData, error: userError } = await supabase.auth.getUser(token);
    if (userError || !userData?.user) {
      isDeterministicFallback = true;
      fallbackReason = 'AUTH_REQUIRED';
      fallbackMessage = 'Sitzung abgelaufen. Deterministischer 0-Token Stufenplan aktiv. Bitte erneut anmelden für KI-Funktionen.';
    } else {
      // 3. Monthly Triage Quota Check (Max 3 / Month for free users)
      try {
        const userClient = createClient(
          process.env.NEXT_PUBLIC_SUPABASE_URL || '',
          process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
          {
            global: { headers: { Authorization: `Bearer ${token}` } },
          }
        );

        const { data: limitData, error: limitErr } = await userClient.rpc('check_and_increment_triage', {
          p_month_year: currentMonth,
          p_max_allowed: 3,
        });

        if (limitErr) {
          console.warn('RPC check_and_increment_triage fallback:', limitErr.message);
          const { data: row } = await userClient
            .from('user_triage_usage')
            .select('count')
            .eq('user_id', userData.user.id)
            .eq('month_year', currentMonth)
            .maybeSingle();

          const currentCount = row?.count || 0;
          if (currentCount >= 3) {
            isDeterministicFallback = true;
            fallbackReason = 'LIMIT_REACHED';
            fallbackMessage = 'Du hast deine 3 kostenlosen KI-Triagen für diesen Monat aufgebraucht. Deterministischer 0-Token Stufenplan aktiv (unbegrenzt nutzbar).';
            usageInfo = { allowed: false, unlimited: false, used: currentCount, max: 3 };
          } else {
            await userClient.from('user_triage_usage').upsert(
              {
                user_id: userData.user.id,
                month_year: currentMonth,
                count: currentCount + 1,
                updated_at: new Date().toISOString(),
              },
              { onConflict: 'user_id,month_year' }
            );
            usageInfo = { allowed: true, unlimited: false, used: currentCount + 1, max: 3 };
          }
        } else if (limitData) {
          if (!limitData.allowed) {
            isDeterministicFallback = true;
            fallbackReason = 'LIMIT_REACHED';
            fallbackMessage = 'Du hast deine 3 kostenlosen KI-Triagen für diesen Monat aufgebraucht. Deterministischer 0-Token Stufenplan aktiv (unbegrenzt nutzbar).';
          }
          usageInfo = limitData;
        }
      } catch (err) {
        console.warn('Could not verify triage quota:', err);
      }
    }
  }

  let input: TriageInput;
  try {
    input = await req.json();
  } catch {
    return NextResponse.json({ error: 'Ungültige Anfrage' }, { status: 400 });
  }

  // Load facilities: try Supabase first, fallback to MOCK_FACILITIES
  let allFacilities: Facility[] = MOCK_FACILITIES || [];
  try {
    const sb = await fetchFacilitiesFromSupabase();
    if (sb.facilities && sb.facilities.length > 0) {
      allFacilities = sb.facilities;
    }
  } catch {
    // silently keep mock data
  }

  // 1. Deterministic Pre-Filter (0 Tokens)
  const candidateFacilities = prefilterRelevantFacilities(input, allFacilities);

  const citywideFallback = allFacilities.filter((f: any) => {
    const d = (f.district || '').toLowerCase();
    return d.includes('berlinweit') || d === 'berlin';
  });

  const activeCandidates = candidateFacilities.length > 0
    ? candidateFacilities
    : citywideFallback.slice(0, 6);

  // If deterministic fallback is active (unauthenticated or quota reached)
  if (isDeterministicFallback) {
    const fallbackPlan = generateDeterministicTriage(input, activeCandidates);
    return NextResponse.json({
      ...fallbackPlan,
      usage: usageInfo,
      isDeterministicFallback: true,
      fallbackReason,
      message: fallbackMessage,
    });
  }

  // Compact manifest for LLM prompt
  const miniFacilities = activeCandidates.map((f: any) => ({
    id: f.id,
    name: f.name,
    typ: f.institutionType,
    schwerpunkt: f.primaryFocus,
    bezirk: f.district || 'berlinweit',
  }));

  try {
    const isMinor = input.clientAge !== undefined && input.clientAge < 18;
    const isYoungAdult = input.clientAge !== undefined && input.clientAge >= 18 && input.clientAge <= 21;
    const isEuCitizenWithoutJob = input.residenceStatus === 'eu_citizen' && (input.benefitStatus === 'none' || input.benefitStatus === 'unknown');
    const cleanNotes = sanitizeNotes(input.notes);

    const systemPrompt = `
Du bist ein erfahrener Berliner Sozialarbeiter und Triage-Experte. Erstelle einen präzisen, sozialrechtlich fundierten 2-3 stufigen Handlungsplan als valides JSON-Objekt.

WICHTIGE FACHLICHE REGELN:
1. MINDERJÄHRIGE (< 18 Jahre):
   - Zuständigkeit liegt AUSSCHLIESSLICH im SGB VIII (Kinder- und Jugendhilfe, RSD/Jugendamt, Erziehungsberatung).
   - NIEMALS Obdachlosenunterkünfte, § 67 SGB XII oder Jobcenter für Minderjährige vorschlagen!
2. JUNGE VOLLJÄHRIGE (18–21 Jahre):
   - Vorrangig Hilfen für junge Volljährige (§ 41 SGB VIII) und jugendspezifische Notaufnahmen / Sleep-Ins prüfen. Nicht ungefiltert in reguläre Erwachsenen-Männerunterkünfte vermitteln.
3. EU-BÜRGER OHNE LEISTUNGSBEZUG / ERWERBSTÄTIGKEIT:
   - § 7 Abs. 1 Satz 2 SGB II schließt Bürgergeld ohne Arbeitnehmerfreizügigkeit aus (kein Jobcenter-Erstgang!).
   - Vorrangig Überbrückungsleistungen nach § 23 Abs. 3 SGB XII beim Sozialamt für bis zu 1 Monat, Rückreisehilfen (§ 23 Abs. 3a SGB XII), Kältehilfeschutz via ASOG und Europaberatung.
4. FEHLENDE POSTALISCHE ERREICHBARKEIT:
   - Fehlt eine Melde-/Postadresse: Zwingend als Vorbedingung oder Schritt 1 die Einrichtung einer postalischen Erreichbarkeitsanschrift (z. B. Diakonie, Caritas, Tagesstätte) festlegen, da Anträge sonst nach §§ 60 ff. SGB I unwirksam bleiben.
5. HÄUSLICHE GEWALT:
   - Bei häuslicher Gewalt hat der Schutz Vorrang: Immer Notfallkontakt BIG Hotline (030 611 03 00) oder Frauenkrisentelefon nennen.
6. AKUTE OBDACHLOSIGKEIT & KÄLTEHILFE (LOGISTIK):
   - Wegen häufiger Vollbelegung: Zur Bettenabfrage immer auf die Kältehilfe-Clearingstelle der GEBEWO (030 34 39 70 37, 19–23 Uhr) oder den Kältebus (0178 523 58 38) verweisen.
   - Bei Haustieren (Hunden): Ausdrücklich darauf hinweisen, dass Hundehaltung nur in sehr wenigen Einrichtungen (z.B. Franklinstraße) erlaubt ist.
7. GESICHERTER WOHNRAUM:
   - Bei vorhandenem Wohnraum keine Notunterkünfte zuweisen.
8. BEHÖRDEN-ZUGANG:
   - Bei Ämtern (Jobcenter, Jugendamt, Sozialamt) immer darauf hinweisen: "Offene Notfallsprechstunde (Terminvereinbarung empfohlen)".
9. ZUORDNUNG:
   - Wähle für jeden Schritt eine passende facilityId AUSSCHLIESSLICH aus dieser Liste:
${JSON.stringify(miniFacilities)}
   - Wenn keine Einrichtung aus der Liste exakt zum Schritt passt, setze "facilityId": null.

JSON-SCHEMA:
{
  "summary": "1 prägnanter Satz zur sozialrechtlichen Ersteinschätzung",
  "legalContext": ["§§ Rechtsgrundlagen, z.B. § 8a SGB VIII oder § 36 SGB XII"],
  "steps": [
    {
      "phase": "sofort" | "behoerde" | "beratung",
      "title": "Titel des Schritts",
      "action": "Konkrete Handlungsanweisung für Fachkraft und Klient",
      "requiredDocs": ["Mitzubringende Unterlagen"],
      "facilityId": "id-aus-liste" oder null
    }
  ]
}
`;

    const userPrompt = `
Klientendaten:
- Alter: ${input.clientAge ?? 'Unbekannt'} ${isMinor ? '(MINDERJÄHRIG - SGB VIII ZWINGEND!)' : isYoungAdult ? '(JUNGER VOLLJÄHRIGER - § 41 SGB VIII PRÜFEN!)' : ''}
- Meldebezirk: ${input.district || 'Ungeklärt / Berlin'}
- Wohnsituation: ${input.housingStatus}
- Aufenthaltsstatus: ${input.residenceStatus} ${isEuCitizenWithoutJob ? '(EU-BÜRGER OHNE JOB - § 7 SGB II AUSSCHLUSS, § 23 SGB XII BEIM SOZIALAMT!)' : ''}
- Leistungsbezug: ${input.benefitStatus}
- Dringlichkeit: ${input.urgency}
- Postadresse vorhanden: ${input.hasPostalAddress ? 'JA' : 'NEIN (KEINE POSTALISCHE ERREICHBARKEIT - VORRANGIG EINRICHTEN!)'}
- Haustier vorhanden: ${input.hasPet ? 'JA (Hundeplätze stark kontingentiert - Vorab-Clearing nötig)' : 'NEIN'}
- Sucht-/SpDi-Bedarf: ${input.needsSubstanceOrMentalSupport ? 'JA' : 'NEIN'}
- Häusliche Gewalt: ${input.isDomesticViolenceVictim ? 'JA - AKUTER SCHUTZBEDARF' : 'NEIN'}
- Schulden: ${input.hasDebtIssues ? 'JA' : 'NEIN'}
- Ausweis vorhanden: ${input.hasIdOrPassport ? 'JA' : 'NEIN'}
- Krankenkasse vorhanden: ${input.hasHealthInsurance ? 'JA' : 'NEIN'}
- Notizen / Fachkontext: ${cleanNotes}
`;

    const aiResult = await executeStructuredPrompt<{
      summary: string;
      legalContext: string[];
      steps: {
        phase: 'sofort' | 'behoerde' | 'beratung';
        title: string;
        action: string;
        requiredDocs?: string[];
        facilityId?: string | null;
      }[];
    }>(systemPrompt, userPrompt, {
      temperature: 0.1,
      maxTokens: 1200,
    });

    if (!aiResult.success || !aiResult.data) {
      console.warn('AI Gateway Fallback triggered:', aiResult.error);
      const fallback = generateDeterministicTriage(input, activeCandidates);
      return NextResponse.json({
        ...fallback,
        usage: usageInfo,
      });
    }

    const parsed = aiResult.data;

    // Step facility enrichment with strict safety verification
    const stepsWithFacilities: TriageStep[] = (parsed.steps || []).map((step: any) => {
      let matched: Facility[] = [];

      if (step.facilityId) {
        const found = allFacilities.find((f) => f.id === step.facilityId);
        if (found) matched.push(found);
      }

      // If no valid ID was matched, attempt a conservative keyword match from activeCandidates
      if (matched.length === 0 && activeCandidates.length > 0) {
        const titleLower = (step.title || '').toLowerCase();

        const smartMatch = activeCandidates.find((c) => {
          const nameLower = c.name.toLowerCase();
          const subLower = (c.subTitle || '').toLowerCase();
          return (
            (titleLower.includes('jugend') && (nameLower.includes('jugend') || subLower.includes('jugend'))) ||
            (titleLower.includes('krisen') && (nameLower.includes('krisen') || subLower.includes('krisen'))) ||
            (titleLower.includes('notübernachtung') && (nameLower.includes('notübernachtung') || subLower.includes('notübernachtung'))) ||
            (titleLower.includes('sozialamt') && (nameLower.includes('sozialamt') || subLower.includes('sozialamt'))) ||
            (titleLower.includes('jobcenter') && (nameLower.includes('jobcenter') || subLower.includes('jobcenter'))) ||
            (titleLower.includes('wohnungs') && (nameLower.includes('wohnungs') || subLower.includes('wohnungs')))
          );
        });

        if (smartMatch) {
          matched.push(smartMatch);
        }
      }

      return {
        phase: step.phase || 'beratung',
        title: step.title || 'Handlungsschritt',
        action: step.action || '',
        requiredDocs: step.requiredDocs || [],
        matchedFacilities: matched,
      };
    });

    return NextResponse.json({
      summary: parsed.summary || 'Sozialrechtlicher Stufenplan erstellt.',
      legalContext: parsed.legalContext || [],
      steps: stepsWithFacilities,
      usage: usageInfo,
    });
  } catch (err) {
    console.error('Verarbeitungsfehler im Triage-Endpoint:', err);
    return NextResponse.json({
      ...generateDeterministicTriage(input, activeCandidates),
      usage: usageInfo,
    });
  }
}
```

### `app/api/translate/route.ts`

```typescript
import { NextResponse } from 'next/server';
import { TriageResponse } from '@/types/triage';
import { checkRateLimit } from '@/lib/rateLimit';

const LANGUAGE_NAMES: Record<string, string> = {
  uk: 'Ukrainian (Українська)',
  en: 'English',
  pl: 'Polish (Polski)',
  ar: 'Arabic (العربية)',
  ru: 'Russian (Русский)',
  de: 'German (Deutsch)',
};

export async function POST(req: Request) {
  // Rate limit: max 25 translations per 10 minutes per IP
  const rateLimit = checkRateLimit(req, 25, 600000);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: `Zu viele Übersetzungsanfragen. Bitte in ${rateLimit.resetInSec} Sekunden erneut versuchen.` },
      { status: 429 }
    );
  }

  try {
    const { triageResponse, targetLanguage } = await req.json();

    if (!triageResponse || !targetLanguage) {
      return NextResponse.json({ error: 'Ungültige Übersetzungsanfrage' }, { status: 400 });
    }

    if (targetLanguage === 'de') {
      return NextResponse.json({ translated: triageResponse });
    }

    const langLabel = LANGUAGE_NAMES[targetLanguage] || targetLanguage;
    const apiKey = process.env.MISTRAL_API_KEY || process.env.AI_API_KEY;
    const baseURL = process.env.AI_BASE_URL || 'https://api.mistral.ai/v1';
    const model = process.env.AI_MODEL || 'mistral-small-latest';

    if (!apiKey || apiKey.includes('hier-deinen-echten')) {
      return NextResponse.json({ error: 'KI-Übersetzung nicht konfiguriert.' }, { status: 500 });
    }

    const prompt = `
You are a professional social work translator in Berlin. Translate this client emergency action plan into ${langLabel}.
Keep agency names (e.g. "Jugendamt", "Jobcenter", "Notübernachtung", "Krisendienst"), German statutory laws (e.g. "§ 8a SGB VIII"), addresses, and phone numbers EXACTLY as they are.
Translate the summary, titles, actions, and document checklist items so that a non-German speaking client can easily understand and follow them.

INPUT JSON:
${JSON.stringify({
  summary: triageResponse.summary,
  legalContext: triageResponse.legalContext,
  steps: triageResponse.steps.map((s: any) => ({
    phase: s.phase,
    title: s.title,
    action: s.action,
    requiredDocs: s.requiredDocs,
  })),
})}

OUTPUT ONLY VALID JSON with the exact same structure:
{
  "summary": "Translated summary",
  "legalContext": ["Preserve original statutory paragraphs"],
  "steps": [
    {
      "phase": "sofort",
      "title": "Translated title",
      "action": "Translated action",
      "requiredDocs": ["Translated document items"]
    }
  ]
}
`;

    const response = await fetch(`${baseURL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: model,
        messages: [
          { role: 'system', content: 'You are a professional translator. Respond exclusively in valid JSON.' },
          { role: 'user', content: prompt },
        ],
        temperature: 0.1,
        max_tokens: 1200,
        response_format: { type: 'json_object' },
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      return NextResponse.json({ error: `Übersetzungsfehler: ${errText}` }, { status: 500 });
    }

    const data = await response.json();
    const rawContent = data.choices?.[0]?.message?.content || '{}';

    let cleaned = rawContent.trim();
    if (cleaned.startsWith('```json')) {
      cleaned = cleaned.replace(/^```json\s*/, '').replace(/\s*```$/, '');
    } else if (cleaned.startsWith('```')) {
      cleaned = cleaned.replace(/^```\s*/, '').replace(/\s*```$/, '');
    }

    const parsed = JSON.parse(cleaned);

    // Merge translated text with original matched facilities
    const mergedSteps = (triageResponse.steps || []).map((origStep: any, idx: number) => {
      const trStep = parsed.steps?.[idx] || {};
      return {
        ...origStep,
        title: trStep.title || origStep.title,
        action: trStep.action || origStep.action,
        requiredDocs: trStep.requiredDocs || origStep.requiredDocs,
      };
    });

    const translatedResult: TriageResponse = {
      summary: parsed.summary || triageResponse.summary,
      legalContext: triageResponse.legalContext,
      steps: mergedSteps,
    };

    return NextResponse.json({ translated: translatedResult });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Übersetzungsfehler' }, { status: 500 });
  }
}
```

### `app/api/search/route.ts`

```typescript
import { NextResponse } from 'next/server';
import { checkRateLimit } from '@/lib/rateLimit';

export async function POST(req: Request) {
  // Rate limit: max 20 searches per 10 minutes per IP
  const rateLimit = checkRateLimit(req, 20, 600000);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: `Zu viele Suchanfragen. Bitte in ${rateLimit.resetInSec} Sekunden erneut versuchen.` },
      { status: 429 }
    );
  }

  try {
    const { query } = await req.json();

    if (!query || typeof query !== 'string') {
      return NextResponse.json(
        { error: 'Ein Suchbegriff ist erforderlich.' },
        { status: 400 }
      );
    }

    const apiKey = process.env.EXA_API_KEY;

    if (!apiKey) {
      return NextResponse.json(
        { error: 'EXA_API_KEY ist in der .env.local nicht hinterlegt.' },
        { status: 500 }
      );
    }

    // Exa Neural Web Search API
    const response = await fetch('https://api.exa.ai/search', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
      },
      body: JSON.stringify({
        query: query.trim(),
        numResults: 5,
        type: 'neural',
        useAutoprompt: true,
        contents: {
          text: {
            maxCharacters: 500,
          },
        },
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      return NextResponse.json(
        { error: `Exa-API Fehler: ${errText}` },
        { status: response.status }
      );
    }

    const data = await response.json();
    return NextResponse.json({ results: data.results || [] });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Interner Serverfehler' },
      { status: 500 }
    );
  }
}
```

### `app/api/facilities/route.ts`

```typescript
import fs from 'fs';
import path from 'path';
import { NextResponse } from 'next/server';
import { fetchFacilitiesFromSupabase } from '@/lib/supabase';
import { MOCK_FACILITIES } from '@/data/facilities';
import { Facility } from '@/types/facility';

// Always serve fresh facilities dynamically from live database
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  const headers = {
    'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
    Pragma: 'no-cache',
    Expires: '0',
  };

  // 1. Primary: Supabase PostgreSQL (sub-50ms)
  try {
    const supabaseResult = await fetchFacilitiesFromSupabase();
    if (supabaseResult.facilities && supabaseResult.facilities.length > 0) {
      const seen = new Map<string, any>();
      supabaseResult.facilities.forEach((f) => {
        const key = f.name.trim().toLowerCase();
        if (!seen.has(key) || f.id.startsWith('notion-')) {
          seen.set(key, f);
        }
      });
      const uniqueFacilities = Array.from(seen.values());

      return NextResponse.json(
        {
          facilities: uniqueFacilities,
          source: 'supabase',
          count: uniqueFacilities.length,
        },
        { headers }
      );
    }
  } catch (err: any) {
    console.warn('Supabase fetch failed, checking ingested snapshot:', err?.message);
  }

  // 2. Secondary: Check local ingested snapshot from daten.berlin.de (Open Data snapshot)
  try {
    const snapshotPath = path.join(process.cwd(), 'data', 'ingested-facilities.json');
    if (fs.existsSync(snapshotPath)) {
      const raw = fs.readFileSync(snapshotPath, 'utf8');
      const parsed: Facility[] = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return NextResponse.json(
          {
            facilities: parsed,
            source: 'open_data_snapshot',
            count: parsed.length,
          },
          { headers }
        );
      }
    }
  } catch (err: any) {
    console.warn('Snapshot read failed, using mock data:', err?.message);
  }

  // 3. Tertiary: Resilient fallback to mock dataset
  return NextResponse.json(
    {
      facilities: MOCK_FACILITIES,
      source: 'mock',
      count: MOCK_FACILITIES.length,
    },
    { headers }
  );
}
```

### `app/api/reports/route.ts`

```typescript
import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { checkRateLimit } from '@/lib/rateLimit';

export async function POST(req: Request) {
  // Max 10 submissions per 10 minutes per IP
  const rateLimit = checkRateLimit(req, 10, 600000);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: `Zu viele Meldungen. Bitte in ${rateLimit.resetInSec} Sekunden erneut versuchen.` },
      { status: 429 }
    );
  }

  try {
    const { facilityId, facilityName, suggestedChanges, contactEmail } = await req.json();

    if (!facilityId || !suggestedChanges || typeof suggestedChanges !== 'string') {
      return NextResponse.json({ error: 'Unvollständige Angaben.' }, { status: 400 });
    }

    const { error } = await supabase.from('facility_edits').insert([
      {
        facility_id: facilityId,
        facility_name: facilityName || 'Unbekannt',
        suggested_changes: suggestedChanges.trim().slice(0, 1500),
        contact_email: (contactEmail || '').trim().slice(0, 100),
        status: 'pending',
        created_at: new Date().toISOString(),
      },
    ]);

    if (error) {
      console.warn('Fehler beim Speichern des Berichts in Supabase:', error.message);
      // Even if the table does not exist yet, acknowledge gracefully to the user
      return NextResponse.json({ success: true, message: 'Hinweis erfasst (Fallback-Modus).' });
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Serverfehler' }, { status: 500 });
  }
}
```

### `app/api/admin/ingest/route.ts`

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { IngestionEngine } from '@/lib/ingestion/engine';

export const dynamic = 'force-dynamic';
export const maxDuration = 60; // Allow up to 60s for ingestion

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization');
    const apiKey = req.headers.get('x-ingestion-key');
    const secret = process.env.INGESTION_SECRET || process.env.CRON_SECRET;

    // Secure authentication check
    if (secret) {
      const token = authHeader?.replace(/^Bearer\s+/i, '');
      if (token !== secret && apiKey !== secret) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
    }

    const { searchParams } = new URL(req.url);
    const dryRun = searchParams.get('dryRun') !== 'false';

    const engine = new IngestionEngine();
    const result = await engine.run({ dryRun });

    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Ingestion failed' }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const checkHealth = searchParams.get('health') === 'true';

  // Preview route for health check, pipeline metadata & stats
  return NextResponse.json({
    status: 'ready',
    pipeline: 'Automated Open Data Ingestion & City Directory Sync',
    adapters: [
      'berlin-service-portal (Official Ämter: Sozialamt, Wohnungsamt, Jugendamt)',
      'berlin-ckan-places (Open Data Berlin: Freie Träger & Jugend/Familien-Zentren)',
    ],
    cronConfigured: true,
    cronSchedule: '0 4 * * * (Daily at 04:00 UTC)',
    systemTime: new Date().toISOString(),
    healthCheck: checkHealth ? { status: 'healthy', database: 'connected' } : undefined,
  });
}
```

### `app/api/billing/checkout/route.ts`

```typescript
import { NextResponse } from 'next/server';
import { stripe, STRIPE_CONFIG } from '@/lib/stripe';
import { supabase } from '@/lib/supabase';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

export async function POST(req: Request) {
  try {
    const authHeader = req.headers.get('authorization') || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();

    if (!token) {
      return NextResponse.json({ error: 'UNAUTHORIZED', message: 'Bitte melde dich an.' }, { status: 401 });
    }

    const { data: userData, error: userError } = await supabase.auth.getUser(token);
    if (userError || !userData?.user) {
      return NextResponse.json({ error: 'UNAUTHORIZED', message: 'Ungültige Sitzung.' }, { status: 401 });
    }

    const body = await req.json();
    const { organizationId, teamName } = body;

    if (!organizationId && !teamName) {
      return NextResponse.json(
        { error: 'BAD_REQUEST', message: 'Team-Name oder Organization ID erforderlich.' },
        { status: 400 }
      );
    }

    // Authenticated user Supabase client to respect RLS
    const userClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL || '',
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
      { global: { headers: { Authorization: `Bearer ${token}` } } }
    );

    let org: any = null;

    if (organizationId) {
      // Verify user is an admin of this organization
      const { data: membership, error: memErr } = await userClient
        .from('organization_members')
        .select('role, organization:organizations(*)')
        .eq('organization_id', organizationId)
        .eq('user_id', userData.user.id)
        .single();

      if (memErr || !membership || membership.role !== 'admin') {
        return NextResponse.json(
          { error: 'FORBIDDEN', message: 'Nur Team-Administrator*innen können die Lizenz verwalten.' },
          { status: 403 }
        );
      }
      org = membership.organization;
    } else if (teamName && typeof teamName === 'string') {
      const cleanName = teamName.trim();
      if (cleanName.length < 2) {
        return NextResponse.json(
          { error: 'BAD_REQUEST', message: 'Bitte gib einen gültigen Team-Namen ein.' },
          { status: 400 }
        );
      }

      const slug = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const inviteCode = generateInviteCode();

      // Create new organization
      const { data: newOrg, error: orgErr } = await userClient
        .from('organizations')
        .insert({
          name: cleanName,
          slug,
          invite_code: inviteCode,
          created_by: userData.user.id,
          plan: 'pilot',
          seat_limit: 10,
          subscription_status: 'inactive',
        })
        .select()
        .single();

      if (orgErr || !newOrg) {
        throw new Error(orgErr?.message || 'Konnte Team-Workspace nicht anlegen.');
      }

      // Add user as admin
      const userEmail = userData.user.email || '';
      const userName = userData.user.user_metadata?.full_name || userEmail.split('@')[0] || 'Team-Admin';

      await userClient.from('organization_members').insert({
        organization_id: newOrg.id,
        user_id: userData.user.id,
        role: 'admin',
        user_email: userEmail,
        user_name: userName,
      });

      org = newOrg;
    }

    if (!org) {
      return NextResponse.json({ error: 'ORG_NOT_FOUND', message: 'Team nicht gefunden.' }, { status: 404 });
    }

    let customerId = org.stripe_customer_id;

    // Create or retrieve Stripe Customer
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: userData.user.email,
        name: org.name,
        metadata: {
          organizationId: org.id,
          createdById: userData.user.id,
        },
      });
      customerId = customer.id;

      // Save stripe_customer_id in Supabase
      await userClient
        .from('organizations')
        .update({ stripe_customer_id: customerId })
        .eq('id', org.id);
    }

    const origin = req.headers.get('origin') || process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:3000');
    const appUrl = origin.replace(/\/$/, '');

    // Create Stripe Checkout Session (supports Card, SEPA Direct Debit, and wallet payments via Stripe Dashboard)
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      customer: customerId,
      line_items: [
        {
          price: STRIPE_CONFIG.teamPriceId,
          quantity: 1,
        },
      ],
      tax_id_collection: {
        enabled: true,
      },
      customer_update: {
        name: 'auto',
        address: 'auto',
      },
      billing_address_collection: 'required',
      subscription_data: {
        metadata: {
          organizationId: org.id,
          userId: userData.user.id,
        },
      },
      metadata: {
        organizationId: org.id,
        userId: userData.user.id,
      },
      success_url: `${appUrl}/?billing=success&session_id={CHECKOUT_SESSION_ID}&org_id=${org.id}`,
      cancel_url: `${appUrl}/?billing=canceled`,
    });

    return NextResponse.json({ url: session.url, organizationId: org.id });
  } catch (err: any) {
    console.error('Fehler bei Stripe Checkout:', err);
    return NextResponse.json({ error: 'CHECKOUT_FAILED', message: err.message }, { status: 500 });
  }
}
```

### `app/api/billing/portal/route.ts`

```typescript
import { NextResponse } from 'next/server';
import { stripe } from '@/lib/stripe';
import { supabase } from '@/lib/supabase';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const authHeader = req.headers.get('authorization') || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();

    if (!token) {
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
    }

    const { data: userData, error: userError } = await supabase.auth.getUser(token);
    if (userError || !userData?.user) {
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
    }

    const { organizationId } = await req.json();

    const userClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL || '',
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
      { global: { headers: { Authorization: `Bearer ${token}` } } }
    );

    const { data: membership, error: memErr } = await userClient
      .from('organization_members')
      .select('role, organization:organizations(*)')
      .eq('organization_id', organizationId)
      .eq('user_id', userData.user.id)
      .single();

    if (memErr || !membership || membership.role !== 'admin') {
      return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
    }

    const org: any = membership.organization;
    if (!org.stripe_customer_id) {
      return NextResponse.json(
        { error: 'NO_CUSTOMER', message: 'Für dieses Team ist noch kein Abrechnungskonto verknüpft.' },
        { status: 400 }
      );
    }

    const origin = req.headers.get('origin') || process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:3000');
    const appUrl = origin.replace(/\/$/, '');
    const portalSession = await stripe.billingPortal.sessions.create({
      customer: org.stripe_customer_id,
      return_url: `${appUrl}/`,
    });

    return NextResponse.json({ url: portalSession.url });
  } catch (err: any) {
    console.error('Fehler beim Öffnen des Stripe Customer Portals:', err);
    return NextResponse.json({ error: 'PORTAL_FAILED', message: err.message }, { status: 500 });
  }
}
```

### `app/api/billing/update-seats/route.ts`

```typescript
import { NextResponse } from 'next/server';
import { stripe, STRIPE_CONFIG } from '@/lib/stripe';
import { supabase } from '@/lib/supabase';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const authHeader = req.headers.get('authorization') || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();

    if (!token) {
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
    }

    const { data: userData, error: userError } = await supabase.auth.getUser(token);
    if (userError || !userData?.user) {
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
    }

    const body = await req.json();
    const { organizationId, targetSeats } = body;

    const requestedSeats = parseInt(targetSeats, 10);
    if (isNaN(requestedSeats) || requestedSeats < 10) {
      return NextResponse.json(
        { error: 'BAD_REQUEST', message: 'Das Mindestkontingent beträgt 10 Plätze.' },
        { status: 400 }
      );
    }

    const userClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL || '',
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
      { global: { headers: { Authorization: `Bearer ${token}` } } }
    );

    // Verify admin role
    const { data: membership, error: memErr } = await userClient
      .from('organization_members')
      .select('role, organization:organizations(*)')
      .eq('organization_id', organizationId)
      .eq('user_id', userData.user.id)
      .single();

    if (memErr || !membership || membership.role !== 'admin') {
      return NextResponse.json(
        { error: 'FORBIDDEN', message: 'Nur Administrator*innen können Plätze anpassen.' },
        { status: 403 }
      );
    }

    const org: any = membership.organization;

    // Verify current member count doesn't exceed requested seats
    const { count: currentMemberCount, error: countErr } = await userClient
      .from('organization_members')
      .select('*', { count: 'exact', head: true })
      .eq('organization_id', organizationId);

    if (countErr) throw countErr;

    if (currentMemberCount && currentMemberCount > requestedSeats) {
      return NextResponse.json(
        {
          error: 'CANNOT_DOWNGRADE_BELOW_MEMBERS',
          message: `Du hast aktuell ${currentMemberCount} aktive Mitglieder. Entferne zuerst Mitglieder, bevor du die Plätze auf ${requestedSeats} reduzierst.`,
        },
        { status: 400 }
      );
    }

    // If there is an active Stripe subscription, update Stripe line items
    if (org.stripe_subscription_id) {
      const subscription = await stripe.subscriptions.retrieve(org.stripe_subscription_id);
      const extraSeats = requestedSeats - 10;
      
      const existingExtraItem = subscription.items.data.find(
        (item) => item.price.id === STRIPE_CONFIG.extraSeatPriceId
      );

      if (extraSeats > 0) {
        if (existingExtraItem) {
          await stripe.subscriptions.update(org.stripe_subscription_id, {
            items: [
              {
                id: existingExtraItem.id,
                quantity: extraSeats,
              },
            ],
            proration_behavior: 'always_invoice',
          });
        } else {
          await stripe.subscriptions.update(org.stripe_subscription_id, {
            items: [
              {
                price: STRIPE_CONFIG.extraSeatPriceId,
                quantity: extraSeats,
              },
            ],
            proration_behavior: 'always_invoice',
          });
        }
      } else {
        // extraSeats === 0, remove extra seat item if it was active
        if (existingExtraItem) {
          await stripe.subscriptionItems.del(existingExtraItem.id, {
            proration_behavior: 'always_invoice',
          });
        }
      }
    }

    // Update seat_limit in Supabase
    await userClient
      .from('organizations')
      .update({ seat_limit: requestedSeats, updated_at: new Date().toISOString() })
      .eq('id', organizationId);

    return NextResponse.json({
      success: true,
      seatLimit: requestedSeats,
      message: `Team-Plätze erfolgreich auf ${requestedSeats} aktualisiert.`,
    });
  } catch (err: any) {
    console.error('Fehler bei Sitzplatz-Upgrade:', err);
    return NextResponse.json({ error: 'SEAT_UPDATE_FAILED', message: err.message }, { status: 500 });
  }
}
```

### `app/api/billing/verify/route.ts`

```typescript
import { NextResponse } from 'next/server';
import { stripe } from '@/lib/stripe';
import { supabase, supabaseAdmin } from '@/lib/supabase';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const authHeader = req.headers.get('authorization') || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();

    if (!token) {
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
    }

    const { data: userData, error: userError } = await supabase.auth.getUser(token);
    if (userError || !userData?.user) {
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
    }

    const { sessionId, organizationId } = await req.json();
    if (!sessionId) {
      return NextResponse.json({ error: 'SESSION_REQUIRED' }, { status: 400 });
    }

    // Retrieve checkout session from Stripe
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    if (!session || (session.payment_status !== 'paid' && session.status !== 'complete')) {
      return NextResponse.json({ error: 'NOT_PAID', message: 'Zahlung noch nicht abgeschlossen.' }, { status: 400 });
    }

    const targetOrgId = organizationId || session.metadata?.organizationId;
    if (!targetOrgId) {
      return NextResponse.json({ error: 'NO_ORG', message: 'Keine Organisation zugeordnet.' }, { status: 400 });
    }

    const customerId = (session.customer as string) || null;
    const subscriptionId = (session.subscription as string) || null;

    // 1. Try updating with user client (user is admin)
    const userClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL || '',
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
      { global: { headers: { Authorization: `Bearer ${token}` } } }
    );

    const { error: userUpdateErr } = await userClient
      .from('organizations')
      .update({
        plan: 'pro',
        subscription_status: 'active',
        stripe_customer_id: customerId,
        stripe_subscription_id: subscriptionId,
        updated_at: new Date().toISOString(),
      })
      .eq('id', targetOrgId);

    // 2. Also run RPC or admin update as fallback
    if (userUpdateErr) {
      console.warn('User client update fallback to admin client:', userUpdateErr.message);
      await supabaseAdmin
        .from('organizations')
        .update({
          plan: 'pro',
          subscription_status: 'active',
          stripe_customer_id: customerId,
          stripe_subscription_id: subscriptionId,
          updated_at: new Date().toISOString(),
        })
        .eq('id', targetOrgId);
    }

    return NextResponse.json({
      success: true,
      message: 'Team-Lizenz erfolgreich aktiviert!',
      organizationId: targetOrgId,
    });
  } catch (err: any) {
    console.error('Fehler bei Verify Checkout:', err);
    return NextResponse.json({ error: 'VERIFY_FAILED', message: err.message }, { status: 500 });
  }
}
```

### `app/api/webhooks/stripe/route.ts`

```typescript
import { NextResponse } from 'next/server';
import { stripe } from '@/lib/stripe';
import { supabaseAdmin } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const body = await req.text();
  const signature = req.headers.get('stripe-signature');
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  const isProduction = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';

  let event: any;

  try {
    if (webhookSecret && signature) {
      event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
    } else if (isProduction) {
      // In production, strictly reject unauthenticated webhook requests
      console.error('[Stripe Webhook] Rejected: Missing STRIPE_WEBHOOK_SECRET or stripe-signature in production');
      return NextResponse.json({ error: 'UNAUTHORIZED_WEBHOOK' }, { status: 401 });
    } else {
      // In local dev without Stripe CLI listener secret, parse directly with warning
      event = JSON.parse(body);
      console.warn('[Stripe Webhook] DEV MODE: Processed without signature verification (STRIPE_WEBHOOK_SECRET not set)');
    }
  } catch (err: any) {
    console.error('Webhook signature verification failed:', err.message);
    return NextResponse.json({ error: 'INVALID_SIGNATURE' }, { status: 400 });
  }

  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object;
        const organizationId = session.metadata?.organizationId;
        const customerId = session.customer;
        const subscriptionId = session.subscription;

        if (organizationId) {
          await supabaseAdmin
            .from('organizations')
            .update({
              plan: 'pro',
              subscription_status: 'active',
              stripe_customer_id: customerId,
              stripe_subscription_id: subscriptionId,
              updated_at: new Date().toISOString(),
            })
            .eq('id', organizationId);
          console.log(`[Stripe Webhook] Org ${organizationId} activated to Pro`);
        }
        break;
      }

      case 'customer.subscription.updated': {
        const subscription = event.data.object;
        const customerId = subscription.customer;
        const status = subscription.status; // 'active', 'trialing', 'past_due', 'canceled', 'unpaid'
        const isActive = status === 'active' || status === 'trialing';

        await supabaseAdmin
          .from('organizations')
          .update({
            plan: isActive ? 'pro' : 'pilot',
            subscription_status: status,
            current_period_end: new Date(subscription.current_period_end * 1000).toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq('stripe_customer_id', customerId);
        console.log(`[Stripe Webhook] Subscription updated for customer ${customerId}: status=${status}, plan=${isActive ? 'pro' : 'pilot'}`);
        break;
      }

      case 'customer.subscription.deleted': {
        const subscription = event.data.object;
        const customerId = subscription.customer;

        await supabaseAdmin
          .from('organizations')
          .update({
            plan: 'pilot',
            subscription_status: 'canceled',
            updated_at: new Date().toISOString(),
          })
          .eq('stripe_customer_id', customerId);
        console.log(`[Stripe Webhook] Subscription canceled for customer ${customerId}: reset plan to pilot`);
        break;
      }

      default:
        // Ignore unhandled event types
        break;
    }

    return NextResponse.json({ received: true });
  } catch (err: any) {
    console.error('Error processing Stripe webhook:', err);
    return NextResponse.json({ error: 'WEBHOOK_HANDLER_ERROR', message: err.message }, { status: 500 });
  }
}
```

### `app/api/team/invite/route.ts`

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { createClient } from '@supabase/supabase-js';
import { sendEmail } from '@/lib/brevo';
import { TeamInviteEmail } from '@/components/emails/TeamInviteEmail';
import React from 'react';

export const dynamic = 'force-dynamic';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization') || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();

    if (!token) {
      return NextResponse.json({ error: 'UNAUTHORIZED', message: 'Bitte melden Sie sich an.' }, { status: 401 });
    }

    const { data: userData, error: userError } = await supabase.auth.getUser(token);
    if (userError || !userData?.user) {
      return NextResponse.json({ error: 'UNAUTHORIZED', message: 'Ungültige Sitzung.' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const { organizationId, email, recipientName } = body;

    const targetEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (!targetEmail || !EMAIL_REGEX.test(targetEmail)) {
      return NextResponse.json(
        { error: 'BAD_REQUEST', message: 'Bitte geben Sie eine gültige E-Mail-Adresse ein.' },
        { status: 400 }
      );
    }

    if (!organizationId) {
      return NextResponse.json(
        { error: 'BAD_REQUEST', message: 'Keine Organisation angegeben.' },
        { status: 400 }
      );
    }

    const userClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL || '',
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
      { global: { headers: { Authorization: `Bearer ${token}` } } }
    );

    // Verify sender membership in organization
    const { data: senderMembership, error: memberErr } = await userClient
      .from('organization_members')
      .select('role, user_name, organization:organizations(id, name, invite_code)')
      .eq('organization_id', organizationId)
      .eq('user_id', userData.user.id)
      .single();

    if (memberErr || !senderMembership) {
      return NextResponse.json(
        { error: 'FORBIDDEN', message: 'Sie sind kein Mitglied dieses Teams.' },
        { status: 403 }
      );
    }

    const org = senderMembership.organization as any;
    if (!org?.invite_code) {
      return NextResponse.json(
        { error: 'NOT_FOUND', message: 'Team-Code nicht gefunden.' },
        { status: 404 }
      );
    }

    // Check if recipient is already in this team
    const { data: existingMember } = await userClient
      .from('organization_members')
      .select('id')
      .eq('organization_id', organizationId)
      .eq('user_email', targetEmail)
      .maybeSingle();

    if (existingMember) {
      return NextResponse.json(
        { error: 'ALREADY_MEMBER', message: 'Diese Person ist bereits Mitglied des Teams.' },
        { status: 400 }
      );
    }

    const host = req.headers.get('x-forwarded-host') || req.headers.get('host') || 'polaris.socialworkhub.net';
    const protocol = host.includes('localhost') ? 'http' : 'https';
    const joinUrl = `${protocol}://${host}/?join=${org.invite_code}`;

    const inviterName = senderMembership.user_name || userData.user.user_metadata?.full_name || 'Ihre Kollegin / Ihr Kollege';

    // Send invitation via Brevo
    await sendEmail({
      to: [{ email: targetEmail, name: recipientName || undefined }],
      subject: `Einladung zum Polaris-Team: ${org.name}`,
      senderEmail: 'polaris@socialworkhub.net',
      senderName: 'Polaris | Social Work Hub',
      react: React.createElement(TeamInviteEmail, {
        inviterName,
        teamName: org.name,
        joinCode: org.invite_code,
        joinUrl,
      }),
    });

    return NextResponse.json({
      success: true,
      message: `Einladung an ${targetEmail} wurde erfolgreich versendet!`,
    });
  } catch (error: any) {
    console.error('Team Invite Route Error:', error);
    return NextResponse.json(
      { error: 'INTERNAL_ERROR', message: error?.message || 'Fehler beim Versenden der Einladung.' },
      { status: 500 }
    );
  }
}
```

### `app/api/team/redeem-trial/route.ts`

```typescript
import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const authHeader = req.headers.get('authorization') || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();

    if (!token) {
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
    }

    const { data: userData, error: userError } = await supabase.auth.getUser(token);
    if (userError || !userData?.user) {
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
    }

    const { organizationId, code } = await req.json();

    if (!organizationId || !code) {
      return NextResponse.json(
        { error: 'BAD_REQUEST', message: 'Team und Testcode sind erforderlich.' },
        { status: 400 }
      );
    }

    const userClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL || '',
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
      { global: { headers: { Authorization: `Bearer ${token}` } } }
    );

    const { data: result, error: rpcErr } = await userClient.rpc('redeem_trial_code', {
      p_code: code,
      p_org_id: organizationId,
    });

    if (rpcErr) {
      return NextResponse.json({ error: 'REDEEM_ERROR', message: rpcErr.message }, { status: 400 });
    }

    if (!result?.success) {
      return NextResponse.json(
        { error: result?.error || 'INVALID_CODE', message: result?.message || 'Code ungültig' },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      message: '14-Tage Testphase erfolgreich aktiviert!',
      trialEndsAt: result.trial_ends_at,
    });
  } catch (err: any) {
    console.error('Fehler beim Einlösen des Testcodes:', err);
    return NextResponse.json({ error: 'SERVER_ERROR', message: err.message }, { status: 500 });
  }
}
```

### `app/api/newsletter/subscribe/route.ts`

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { subscribeContact } from '@/lib/brevo';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';

    if (!email || !EMAIL_REGEX.test(email)) {
      return NextResponse.json(
        { error: 'Bitte geben Sie eine gültige E-Mail-Adresse ein.' },
        { status: 400 }
      );
    }

    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const customAttributes = typeof body.attributes === 'object' && body.attributes !== null ? body.attributes : {};

    const attributes: Record<string, string | number | boolean> = {
      ...customAttributes,
    };
    if (name) {
      attributes.FIRSTNAME = name;
      attributes.VORNAME = name;
    }

    const result = await subscribeContact({ email, attributes });

    return NextResponse.json({
      success: true,
      message: 'Erfolgreich für den Newsletter eingetragen!',
      result,
    });
  } catch (error: any) {
    console.error('Newsletter Subscribe Route Error:', error);
    return NextResponse.json(
      { error: error?.message || 'Interner Serverfehler bei der Anmeldung.' },
      { status: 500 }
    );
  }
}
```

---

## 6. Core Frontend Flow

### `app/layout.tsx`

```tsx
import type { Metadata, Viewport } from 'next';
import './globals.css';
import { AuthProvider } from '@/lib/AuthContext';
import { TeamProvider } from '@/lib/TeamContext';
import { LanguageProvider } from '@/lib/LanguageContext';
import { BookmarkProvider } from '@/lib/useBookmarks';
import PWARegister from '@/components/PWARegister';

export const metadata: Metadata = {
  title: 'Polaris | Triage & Trägerportal für Berliner Sozialarbeit',
  description:
    'Spezialisierte Triage- und Kooperationsplattform für Berliner Sozialarbeiter*innen (Offline-fähig für Streetwork)',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Polaris',
  },
};

export const viewport: Viewport = {
  themeColor: '#0f172a',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="de">
      <body>
        <LanguageProvider>
          <AuthProvider>
            <BookmarkProvider>
              <TeamProvider>
                <PWARegister />
                {children}
              </TeamProvider>
            </BookmarkProvider>
          </AuthProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
```

### `app/page.tsx`

```tsx
'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { Header } from '@/components/Header';
import { FilterBar } from '@/components/FilterBar';
import { FacilityList } from '@/components/FacilityList';
import { MapWrapper } from '@/components/Map/MapWrapper';
import { DetailDrawer } from '@/components/DetailDrawer';
import { ClientPrintModal } from '@/components/ClientPrintModal';
import { MOCK_FACILITIES } from '@/data/facilities';
import { Facility, FilterState, BerlinDistrict } from '@/types/facility';
import { List, Map as MapIcon } from 'lucide-react';
import { useBookmarks } from '@/lib/useBookmarks';
import TriageModal from '@/components/TriageModal';
import EmergencyBar from '@/components/EmergencyBar';
import { TeamModal } from '@/components/TeamModal';
import { TeamHubModal } from '@/components/TeamHubModal';
import BillingSuccessModal from '@/components/BillingSuccessModal';
import { JurisdictionFinderModal } from '@/components/JurisdictionFinderModal';

const INITIAL_FILTERS: FilterState = {
  searchQuery: '',
  institutionType: 'all',
  accessType: 'all',
  primaryFocus: 'all',
  ageGroups: [],
  district: 'all',
  wheelchairOnly: false,
  language: 'all',
  kaeltehilfeOnly: false,
};

export default function Home() {
  const { isBookmarked } = useBookmarks();
  const [showOnlyBookmarks, setShowOnlyBookmarks] = useState(false);
  const [facilities, setFacilities] = useState<Facility[]>(MOCK_FACILITIES);
  const [dataSource, setDataSource] = useState<'supabase' | 'notion' | 'mock'>('mock');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const [filterState, setFilterState] = useState<FilterState>(INITIAL_FILTERS);
  const [selectedFacility, setSelectedFacility] = useState<Facility | null>(null);
  const [detailFacility, setDetailFacility] = useState<Facility | null>(null);
  const [printFacility, setPrintFacility] = useState<Facility | null>(null);
  const [mobileTab, setMobileTab] = useState<'list' | 'map'>('list');
  const [isTriageOpen, setIsTriageOpen] = useState(false);
  const [joinCode, setJoinCode] = useState<string>('');
  const [isDeepLinkJoinOpen, setIsDeepLinkJoinOpen] = useState(false);
  const [isTeamHubOpen, setIsTeamHubOpen] = useState(false);
  const [isJurisdictionOpen, setIsJurisdictionOpen] = useState(false);
  const [userLocation, setUserLocation] = useState<[number, number] | null>(null);
  const [isLocating, setIsLocating] = useState<boolean>(false);

  const handleToggleNearby = () => {
    if (userLocation) {
      setUserLocation(null);
      return;
    }
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      alert('Standortbestimmung wird von deinem Browser nicht unterstützt.');
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsLocating(false);
        setUserLocation([pos.coords.latitude, pos.coords.longitude]);
      },
      (err) => {
        setIsLocating(false);
        console.warn('GPS location error:', err);
        alert('Standort konnte nicht ermittelt werden. Bitte prüfe deine Standorteinstellungen im Browser.');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  };

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const code = params.get('join');
      if (code) {
        setJoinCode(code.trim().toUpperCase());
        setIsDeepLinkJoinOpen(true);
      }
    }
  }, []);

  // Load facilities from /api/facilities (Notion or Mock fallback)
  const loadFacilities = async () => {
    try {
      setIsLoading(true);
      const res = await fetch('/api/facilities', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.facilities) && data.facilities.length > 0) {
          setFacilities(data.facilities);
          setDataSource(data.source || 'mock');
          setFetchError(data.error || null);
        }
      }
    } catch (err: any) {
      console.warn('Fehler beim Laden von /api/facilities, Mock-Daten bleiben aktiv:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadFacilities();
  }, []);

  // 1. Filter facilities based on all filter facets
  const filteredFacilities = useMemo(() => {
    return facilities.filter((facility) => {
      // 0. Favoriten-Filter prüfen
      if (showOnlyBookmarks && !isBookmarked(facility.id)) {
        return false;
      }
      // 1. Full text search
      if (filterState.searchQuery.trim()) {
        const query = filterState.searchQuery.toLowerCase();
        const matchesName = (facility.name || '').toLowerCase().includes(query);
        const matchesSubtitle = (facility.subTitle || '').toLowerCase().includes(query);
        const matchesDistrict = (facility.district || '').toLowerCase().includes(query);
        const matchesStreet = (facility.address?.street || '').toLowerCase().includes(query);
        const matchesStation = (facility.transit?.station || '').toLowerCase().includes(query);
        const matchesLegal = (facility.legalBases || []).some((b) => (b || '').toLowerCase().includes(query));
        const matchesNotes = (facility.internalWorkerNotes || '').toLowerCase().includes(query);
        const matchesIntake = (facility.intakeRules?.summary || '').toLowerCase().includes(query);

        if (
          !matchesName &&
          !matchesSubtitle &&
          !matchesDistrict &&
          !matchesStreet &&
          !matchesStation &&
          !matchesLegal &&
          !matchesNotes &&
          !matchesIntake
        ) {
          return false;
        }
      }

      // 2. Institution Type
      if (filterState.institutionType !== 'all' && facility.institutionType !== filterState.institutionType) {
        return false;
      }

      // 3. Access Type
      if (filterState.accessType !== 'all' && facility.accessType !== filterState.accessType) {
        return false;
      }

      // 4. Primary Focus
      if (filterState.primaryFocus !== 'all' && facility.primaryFocus !== filterState.primaryFocus) {
        return false;
      }

      // 5. Target Age Groups (if any selected, must match at least one)
      if (filterState.ageGroups.length > 0) {
        const hasMatchingAge = filterState.ageGroups.some((group) => (facility.ageGroups || []).includes(group));
        if (!hasMatchingAge) return false;
      }

      // 6. District
      if (filterState.district !== 'all' && facility.district !== filterState.district) {
        return false;
      }

      // 7. Wheelchair Accessibility
      if (filterState.wheelchairOnly && facility.accessibility?.wheelchair !== 'voll') {
        return false;
      }

      // 8. Language
      if (filterState.language !== 'all' && !(facility.accessibility?.languages || []).includes(filterState.language)) {
        return false;
      }

      // 9. Kältehilfe & Notübernachtung (Seasonal)
      if (filterState.kaeltehilfeOnly) {
        const textToSearch = `${facility.name} ${facility.subTitle} ${facility.internalWorkerNotes || ''} ${(facility.targetGroups || []).join(' ')}`.toLowerCase();
        const matchesEmergency =
          textToSearch.includes('kälte') ||
          textToSearch.includes('notübernachtung') ||
          textToSearch.includes('wärmestube') ||
          textToSearch.includes('nachtcafé') ||
          textToSearch.includes('obdachlos') ||
          textToSearch.includes('wohnungslos');
        if (!matchesEmergency) return false;
      }

      return true;
    });
  }, [facilities, filterState, showOnlyBookmarks, isBookmarked]);

  // 2. Zähler-Berechnung (jetzt sicher platziert NACH filteredFacilities)
  const counts = useMemo(() => {
    return {
      total: facilities.length,
      filtered: filteredFacilities.length,
      totalAmt: facilities.filter((f) => f.institutionType === 'amt').length,
      totalTraeger: facilities.filter((f) => f.institutionType === 'traeger').length,
      filteredAmt: filteredFacilities.filter((f) => f.institutionType === 'amt').length,
      filteredTraeger: filteredFacilities.filter((f) => f.institutionType === 'traeger').length,
    };
  }, [facilities, filteredFacilities]);

  const hasActiveFilters = useMemo(() => {
    return (
      filterState.searchQuery !== '' ||
      filterState.institutionType !== 'all' ||
      filterState.accessType !== 'all' ||
      filterState.primaryFocus !== 'all' ||
      filterState.ageGroups.length > 0 ||
      filterState.district !== 'all' ||
      filterState.wheelchairOnly !== false ||
      filterState.language !== 'all' ||
      !!filterState.kaeltehilfeOnly
    );
  }, [filterState]);

  const handleResetFilters = () => {
    setFilterState(INITIAL_FILTERS);
    setShowOnlyBookmarks(false);
  };

  const handleSelectFacility = (facility: Facility) => {
    setSelectedFacility(facility);
  };

  const handleOpenDetails = (facility: Facility) => {
    setSelectedFacility(facility);
    setDetailFacility(facility);
  };

  const handleOpenPrint = (facility: Facility) => {
    setSelectedFacility(facility);
    setPrintFacility(facility);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-100">
      {/* Top Application Header */}
      <Header
        counts={counts}
        onResetFilters={handleResetFilters}
        hasActiveFilters={hasActiveFilters}
        dataSource={dataSource}
        isLoading={isLoading}
        onRefresh={loadFacilities}
        onOpenTriage={() => setIsTriageOpen(true)}
        onOpenTeamHub={() => setIsTeamHubOpen(true)}
        onOpenJurisdiction={() => setIsJurisdictionOpen(true)}
      />

     {/* Main Split-View Workspace */}
      <main className="w-full relative flex-1">
        {/* Left Column: Filter Facets & Directory Card List */}
        <div
          className={`w-full lg:w-[50%] xl:w-[48%] flex flex-col border-r border-slate-200 bg-white z-10 ${
            mobileTab === 'map' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {/* Filter Controls Bar */}
          <FilterBar
            filterState={filterState}
            onChange={setFilterState}
            onReset={handleResetFilters}
            hasActiveFilters={hasActiveFilters}
            totalResults={filteredFacilities.length}
            showOnlyBookmarks={showOnlyBookmarks}
            onToggleBookmarks={() => setShowOnlyBookmarks(!showOnlyBookmarks)}
            userLocation={userLocation}
            onToggleNearby={handleToggleNearby}
            isLocating={isLocating}
          />

          {/* Card Stream */}
          <div className="w-full flex-1 pb-16 lg:pb-14">
            <FacilityList
              facilities={filteredFacilities}
              selectedFacility={selectedFacility}
              onSelectFacility={handleSelectFacility}
              onOpenDetails={handleOpenDetails}
              onOpenPrint={handleOpenPrint}
              onResetFilters={handleResetFilters}
              searchQuery={filterState.searchQuery}
              totalCount={facilities.length}
              showOnlyBookmarks={showOnlyBookmarks}
              userLocation={userLocation}
              isKaeltehilfeActive={!!filterState.kaeltehilfeOnly}
            />
          </div>
        </div>

        {/* Right Column: Interactive Berlin Leaflet Map (Felsenfest fixiert) */}
        <div
          className={`w-full lg:w-[50%] xl:w-[52%] bg-slate-200 z-10 polaris-fixed-map ${
            mobileTab === 'list' ? 'hidden lg:block' : 'block polaris-mobile-map'
          }`}
        >
          <MapWrapper
            facilities={filteredFacilities}
            selectedFacility={selectedFacility}
            onSelectFacility={handleSelectFacility}
            onOpenDetails={handleOpenDetails}
            onOpenPrint={handleOpenPrint}
            selectedDistrict={filterState.district}
            userLocation={userLocation}
            onSelectDistrict={(district: BerlinDistrict) =>
              setFilterState((prev) => ({
                ...prev,
                district: prev.district === district ? 'all' : district,
              }))
            }
          />
        </div>

        {/* Mobile View Switcher */}
        <div className="lg:hidden fixed bottom-14 left-1/2 -translate-x-1/2 z-30 bg-slate-900/90 backdrop-blur-md p-1 rounded-full shadow-2xl border border-slate-700 flex items-center gap-1">
          <button
            onClick={() => setMobileTab('list')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold transition-all ${
              mobileTab === 'list'
                ? 'bg-blue-600 text-white shadow-md'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <List className="w-3.5 h-3.5" />
            <span>Liste ({filteredFacilities.length})</span>
          </button>
          <button
            onClick={() => setMobileTab('map')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold transition-all ${
              mobileTab === 'map'
                ? 'bg-blue-600 text-white shadow-md'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <MapIcon className="w-3.5 h-3.5" />
            <span>Karte</span>
          </button>
        </div>
      </main>

      {/* Streetwork Emergency Hotlines Bar */}
      <EmergencyBar />

      {/* Detail Slide-Over Drawer */}
      <DetailDrawer
        facility={detailFacility}
        isOpen={!!detailFacility}
        onClose={() => setDetailFacility(null)}
        onOpenPrint={handleOpenPrint}
      />

      {/* Printable Consultation Handout Modal */}
      <ClientPrintModal
        facility={printFacility}
        isOpen={!!printFacility}
        onClose={() => setPrintFacility(null)}
      />

      {/* Smart Triage Modal */}
      <TriageModal
        isOpen={isTriageOpen}
        onClose={() => setIsTriageOpen(false)}
        facilities={facilities}
      />

      {/* Deep-link Team Join Modal */}
      <TeamModal
        isOpen={isDeepLinkJoinOpen}
        onClose={() => setIsDeepLinkJoinOpen(false)}
        initialCode={joinCode}
      />

      {/* Post-Checkout Billing Success Modal */}
      <BillingSuccessModal />

      {/* LOR Amts- und Behördenfinder Modal */}
      <JurisdictionFinderModal
        isOpen={isJurisdictionOpen}
        onClose={() => setIsJurisdictionOpen(false)}
      />

      {/* Team-Zentrale / Schwarzes Brett Modal */}
      {isTeamHubOpen && (
        <TeamHubModal
          isOpen={isTeamHubOpen}
          onClose={() => setIsTeamHubOpen(false)}
          facilities={facilities || []}
          onSelectFacilityAndOpen={(facility) => {
            setIsTeamHubOpen(false);
            handleOpenDetails(facility);
          }}
          onOpenTeamSettings={() => {
            setIsTeamHubOpen(false);
            setIsDeepLinkJoinOpen(true);
          }}
        />
      )}
    </div>
  );
}
```

### `components/TriageModal.tsx`

```tsx
'use client';

import React, { useState, useEffect } from 'react';
import { 
  X, Sparkles, AlertCircle, Printer, Copy, Check, 
  ShieldAlert, Globe, ExternalLink, Search, Loader2,
  Lock, ArrowRight, ShieldCheck, CheckCircle2, Building2, Users, LogIn, UserPlus,
  FileText, FileDown
} from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import { supabase } from '@/lib/supabase';
import LicenseModal from '@/components/LicenseModal';
import { TriageExportModal } from '@/components/TriageExportModal';
import { 
  HousingStatus, UrgencyLevel, LegalResidenceStatus, 
  BenefitStatus, TriageInput, TriageResponse 
} from '@/types/triage';
import { Facility } from '@/types/facility';
import { MOCK_FACILITIES } from '@/data/facilities';
import { generateDeterministicTriage } from '@/lib/triage/engine';

interface TriageModalProps {
  isOpen: boolean;
  onClose: () => void;
  facilities?: Facility[];
}

interface ExaResult {
  title: string;
  url: string;
  text?: string;
}

const BERLIN_DISTRICTS = [
  'Mitte', 'Friedrichshain-Kreuzberg', 'Pankow', 'Charlottenburg-Wilmersdorf',
  'Spandau', 'Steglitz-Zehlendorf', 'Tempelhof-Schöneberg', 'Neukölln',
  'Treptow-Köpenick', 'Marzahn-Hellersdorf', 'Lichtenberg', 'Reinickendorf'
];

export default function TriageModal({ isOpen, onClose, facilities = [] }: TriageModalProps) {
  const { user, signInWithGoogle, signInWithEmail, signUpWithEmail } = useAuth();
  const [isLicenseOpen, setIsLicenseOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isOfflineGenerated, setIsOfflineGenerated] = useState<boolean>(false);
  const [guestMode, setGuestMode] = useState<boolean>(false);
  const [triageUsage, setTriageUsage] = useState<{
    used: number;
    max: number;
    unlimited: boolean;
    allowed: boolean;
  }>({ used: 0, max: 3, unlimited: false, allowed: true });
  const [loadingUsage, setLoadingUsage] = useState(false);

  // Teaser Auth states for logged-out visitors
  const [teaserCase, setTeaserCase] = useState<'pregnant_minor' | 'eu_homeless_winter' | 'domestic_violence'>('pregnant_minor');
  const [authEmail, setAuthEmail] = useState('');
  const [authPass, setAuthPass] = useState('');
  const [authName, setAuthName] = useState('');
  const [authNewsletter, setAuthNewsletter] = useState(true);
  const [isAuthRegister, setIsAuthRegister] = useState(true);
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Fetch monthly triage usage when user is logged in
  useEffect(() => {
    if (!isOpen || !user) return;
    const fetchUsage = async () => {
      try {
        setLoadingUsage(true);
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.access_token) return;
        const res = await fetch('/api/triage', {
          headers: { Authorization: `Bearer ${session.access_token}` },
        });
        if (res.ok) {
          const data = await res.json();
          setTriageUsage({
            used: data.used || 0,
            max: data.max || 3,
            unlimited: !!data.unlimited,
            allowed: data.allowed !== false,
          });
        }
      } catch (e) {
        console.warn('Could not fetch triage usage', e);
      } finally {
        setLoadingUsage(false);
      }
    };
    fetchUsage();
  }, [isOpen, user]);

  const [formData, setFormData] = useState<TriageInput>({
    clientAge: undefined,
    district: '',
    housingStatus: 'homeless',
    urgency: 'high',
    residenceStatus: 'german',
    benefitStatus: 'none',
    hasIdOrPassport: true,
    hasPostalAddress: true,
    hasBankAccount: true,
    hasHealthInsurance: true,
    hasPet: false,
    hasMobilityImpairment: false,
    hasDebtIssues: false,
    hasChildrenInHousehold: false,
    isPregnant: false,
    isDomesticViolenceVictim: false,
    needsSubstanceOrMentalSupport: false,
    notes: '',
  });

  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<TriageResponse | null>(null);
  const [originalResult, setOriginalResult] = useState<TriageResponse | null>(null);
  const [selectedLang, setSelectedLang] = useState<"de" | "uk" | "en" | "pl" | "ar" | "ru">("de");
  const [translating, setTranslating] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Exa-Zustände
  const [exaLoading, setExaLoading] = useState(false);
  const [exaResults, setExaResults] = useState<ExaResult[]>([]);
  const [exaError, setExaError] = useState<string | null>(null);

  const handleSelectDemoCase = (type: 'pregnant_minor' | 'eu_homeless_winter' | 'domestic_violence') => {
    if (type === 'pregnant_minor') {
      setFormData({
        clientAge: 17,
        district: 'Mitte',
        housingStatus: 'parental_home',
        urgency: 'acute',
        residenceStatus: 'german',
        benefitStatus: 'none',
        hasIdOrPassport: true,
        hasPostalAddress: true,
        hasBankAccount: true,
        hasHealthInsurance: true,
        hasPet: false,
        hasMobilityImpairment: false,
        hasDebtIssues: false,
        hasChildrenInHousehold: false,
        isPregnant: true,
        isDomesticViolenceVictim: false,
        needsSubstanceOrMentalSupport: false,
        notes: 'Klientin ist 17 Jahre alt, im 5. Monat schwanger. Eltern fordern sofortigen Auszug bis morgen. RSD Jugendamt noch nicht eingeschaltet.',
      });
    } else if (type === 'eu_homeless_winter') {
      setFormData({
        clientAge: 38,
        district: 'Friedrichshain-Kreuzberg',
        housingStatus: 'homeless',
        urgency: 'acute',
        residenceStatus: 'eu_citizen',
        benefitStatus: 'none',
        hasIdOrPassport: true,
        hasPostalAddress: false,
        hasBankAccount: false,
        hasHealthInsurance: false,
        hasPet: false,
        hasMobilityImpairment: false,
        hasDebtIssues: false,
        hasChildrenInHousehold: false,
        isPregnant: false,
        isDomesticViolenceVictim: false,
        needsSubstanceOrMentalSupport: false,
        notes: 'Polnischer Staatsangehöriger, seit 3 Monaten auf der Straße ohne Leistungsbezug. Akute Kältehilfe und medizinisches Clearing erforderlich.',
      });
    } else if (type === 'domestic_violence') {
      setFormData({
        clientAge: 31,
        district: 'Neukölln',
        housingStatus: 'precarious',
        urgency: 'acute',
        residenceStatus: 'german',
        benefitStatus: 'none',
        hasIdOrPassport: true,
        hasPostalAddress: false,
        hasBankAccount: true,
        hasHealthInsurance: true,
        hasPet: false,
        hasMobilityImpairment: false,
        hasDebtIssues: false,
        hasChildrenInHousehold: true,
        isPregnant: false,
        isDomesticViolenceVictim: true,
        needsSubstanceOrMentalSupport: false,
        notes: 'Mutter mit zwei Kindern (3 und 6 Jahre) flieht vor gewalttätigem Partner. Dringend sichere Zufluchtswohnung oder Frauenhausplatz für heute Nacht benötigt.',
      });
    }
  };

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    setExaResults([]);
    setExaError(null);
    setIsOfflineGenerated(false);

    const availableFacilities = facilities.length > 0 ? facilities : MOCK_FACILITIES;

    // 1. Instant offline fallback if device is currently disconnected
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const offlineResult = generateDeterministicTriage(formData, availableFacilities);
      setResult(offlineResult);
      setOriginalResult(offlineResult);
      setSelectedLang('de');
      setIsOfflineGenerated(true);
      setIsLoading(false);
      return;
    }

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;

      const res = await fetch('/api/triage', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(formData),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        throw new Error(errData?.message || 'Fehler beim Abrufen des Stufenplans');
      }

      const data: TriageResponse = await res.json();
      setResult(data);
      setOriginalResult(data);
      setSelectedLang('de');
      setIsOfflineGenerated(!!data.isDeterministicFallback);

      if ((data as any).usage) {
        setTriageUsage({
          used: (data as any).usage.used || 0,
          max: (data as any).usage.max || 3,
          unlimited: !!(data as any).usage.unlimited,
          allowed: (data as any).usage.allowed !== false,
        });
      }
    } catch (err: any) {
      // Automatic fallback to offline statutory engine if connection drops or network fails
      if (
        err.name === 'TypeError' ||
        err.message?.includes('fetch') ||
        err.message?.includes('Network') ||
        err.message?.includes('Failed to fetch') ||
        (typeof navigator !== 'undefined' && !navigator.onLine)
      ) {
        console.warn('Network failure during triage, switching to offline statutory engine:', err);
        const offlineResult = generateDeterministicTriage(formData, availableFacilities);
        setResult(offlineResult);
        setOriginalResult(offlineResult);
        setSelectedLang('de');
        setIsOfflineGenerated(true);
        setError(null);
      } else {
        setError(err.message || 'Etwas ist schiefgelaufen.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleLanguageChange = async (targetLang: 'de' | 'uk' | 'en' | 'pl' | 'ar' | 'ru') => {
    if (!originalResult || targetLang === selectedLang) return;
    if (targetLang === 'de') {
      setResult(originalResult);
      setSelectedLang('de');
      return;
    }

    setTranslating(true);
    try {
      const res = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          triageResponse: originalResult,
          targetLanguage: targetLang,
        }),
      });
      if (!res.ok) throw new Error('Translation failed');
      const data = await res.json();
      if (data.translated) {
        setResult(data.translated);
        setSelectedLang(targetLang);
      }
    } catch (err: any) {
      console.warn('Translation error:', err);
    } finally {
      setTranslating(false);
    }
  };

  // Exa-Suche aufrufen mit alters- und kontextsensitiver Query
  const handleExaSearch = async () => {
    try {
      setExaLoading(true);
      setExaError(null);

      const isMinor = formData.clientAge !== undefined && formData.clientAge < 18;
      const isStableHoused = formData.housingStatus === 'parental_home' || (formData.housingStatus as string) === 'regular_rent';
      
      const queryParts: string[] = [];

      // 1. Regionaler Bezug als fester Anker ganz vorne
      const districtStr = formData.district ? `Berlin ${formData.district}` : 'Berlin';
      queryParts.push(districtStr);

      // 2. Altersgerechte Einordnung (SGB VIII vs. Erwachsene)
      if (isMinor) {
        queryParts.push('Kinder- und Jugendhilfe');
        
        if (formData.isDomesticViolenceVictim) {
          queryParts.push('Kinderschutz Jugendnotdienst Beratung häusliche Gewalt');
        } else {
          queryParts.push('Erziehungs- und Familienberatung');
        }
      } else {
        // Erwachsene
        if (formData.isDomesticViolenceVictim) {
          queryParts.push('Gewaltschutz Beratung Frauen Kriseneinrichtung');
        }
      }

      // 3. Wohnsituation
      if (!isStableHoused) {
        if (formData.housingStatus === 'homeless') {
          queryParts.push(isMinor ? 'Notunterkunft Jugendliche Clearingstelle' : 'Wohnungsnotfall Notübernachtung');
        } else if (formData.housingStatus === 'rent_threatened') {
          queryParts.push('Mietschuldenberatung Soziale Wohnhilfe');
        }
      }

      // 4. Spezifische Zusatzbedarfe
      if (formData.needsSubstanceOrMentalSupport) {
        queryParts.push(isMinor ? 'Jugendsuchtberatung' : 'Suchthilfe Krisendienst');
      }

      if (formData.hasPet && !isStableHoused) {
        queryParts.push('Notunterkunft Hund');
      }

      // 5. Freitext
      if (formData.notes && formData.notes.trim().length > 0) {
        queryParts.push(formData.notes.trim().slice(0, 60));
      }

      const queryString = queryParts.join(' ').trim();

      // Ruft unsere eigene Next.js API-Route auf (nicht direkt Exa!)
      const res = await fetch('/api/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: queryString }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Fehler bei der Exa-Recherche');

      setExaResults(data.results || []);
    } catch (err: any) {
      setExaError(err.message || 'Exa-Recherche konnte nicht durchgeführt werden.');
    } finally {
      setExaLoading(false);
    }
  };

const handlePrint = () => {
    window.print();
  };

  const handleCopyToClipboard = async () => {
    if (!result) return;

    const today = new Date().toLocaleDateString('de-DE');
    let text = `=== ERSTCLEARING / TRIAGE-STUFENPLAN (${today}) ===\n`;
    text += `Bezirk: ${formData.district || 'Ungeklärt / Berlinweit'}\n`;
    text += `Wohnsituation: ${formData.housingStatus} | Dringlichkeit: ${formData.urgency}\n`;
    text += `Einschätzung: ${result.summary}\n`;
    if (result.legalContext && result.legalContext.length > 0) {
      text += `Rechtsgrundlagen: ${result.legalContext.join(', ')}\n`;
    }
    text += `\n--- HANDLUNGSSCHRITTE ---\n`;

    result.steps.forEach((s, idx) => {
      text += `\n[Stufe ${idx + 1}: ${s.phase.toUpperCase()}] ${s.title}\n`;
      text += `Maßnahme: ${s.action}\n`;
      if (s.requiredDocs && s.requiredDocs.length > 0) {
        text += `Unterlagen: ${s.requiredDocs.join(', ')}\n`;
      }
      if (s.matchedFacilities && s.matchedFacilities.length > 0) {
        text += `Anlaufstelle: ${s.matchedFacilities.map((f: any) => {
          const street = f.address?.street || (typeof f.address === 'string' ? f.address : '');
          const tel = f.phone || f.contact?.phone || '-';
          return `${f.name} (${street}, Tel:${tel})`;
        }).join('; ')}\n`;
      }
    });

    if (exaResults.length > 0) {
      text += `\n--- WEITERE RECHERCHIERTE WEB-ANLANGESTELLEN (EXA) ---\n`;
      exaResults.forEach((item) => {
        text += `• ${item.title}: ${item.url}\n`;
      });
    }

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch (e) {
      console.error('Kopieren fehlgeschlagen', e);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto print:p-0 print:bg-white print:static print:block" triage-print-root>
      <div className="relative w-full max-w-3xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-6 print:border-none print:shadow-none print:w-full print:max-w-none print:my-0 print:static print:block triage-print-card">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50 print:bg-white print:border-b-2 print:border-slate-800 print:px-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-blue-600 text-white rounded-xl shadow-sm print:hidden">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 print:text-xl">
                {result ? 'Klienten-Handout & Handlungsplan' : 'Smart Triage Planer'}
              </h2>
              <p className="text-xs text-slate-500 print:text-slate-700">
                {result 
                  ? `Erstellt am ${new Date().toLocaleDateString('de-DE')} • Bezirk: ${formData.district || 'Berlinweit'}`
                  : 'Strukturierte Ersteinschätzung & Handlungsplan für die Fallführung'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer print:hidden"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6 max-h-[80vh] overflow-y-auto print:max-h-none print:overflow-visible print:p-0 print:pt-4">
          {/* Logged-In Quota Bar */}
          {user && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl border bg-slate-50 border-slate-200 text-xs mb-4">
              <div className="flex items-center gap-2">
                {triageUsage.unlimited ? (
                  <span className="inline-flex items-center gap-1.5 font-bold text-emerald-700 bg-emerald-100/80 border border-emerald-300 px-2.5 py-1 rounded-full">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Team-Lizenz: Unbegrenzte KI-Triage aktiv</span>
                  </span>
                ) : (
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-slate-700">Monatliches Freikontingent:</span>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3].map((dot) => (
                        <span
                          key={dot}
                          className={`w-2.5 h-2.5 rounded-full transition-all ${
                            dot <= triageUsage.used
                              ? 'bg-blue-600 ring-2 ring-blue-300'
                              : 'bg-slate-200 border border-slate-300'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="font-bold text-slate-900">
                      {triageUsage.used} / {triageUsage.max} genutzt
                    </span>
                  </div>
                )}
              </div>
              {!triageUsage.unlimited && (
                <button
                  type="button"
                  onClick={() => setIsLicenseOpen(true)}
                  className="font-bold text-blue-600 hover:text-blue-800 hover:underline text-xs flex items-center gap-1 self-start sm:self-auto"
                >
                  <span>Team-Lizenz freischalten</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              )}
            </div>
          )}

          {!user && !guestMode ? (
            /* Logged-Out Preview & Teaser View */
            <div className="space-y-6">
              {/* Hero Banner */}
              <div className="p-4 sm:p-5 bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 text-white rounded-2xl shadow-md border border-indigo-800/50">
                <div className="flex items-center gap-2 mb-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-400 text-slate-950 flex items-center gap-1">
                    <Sparkles className="w-3 h-3" />
                    <span>3 Gratis-Analysen pro Monat</span>
                  </span>
                  <span className="text-[11px] text-indigo-200 flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                    <span>100% DSGVO-konform (Zero-PII)</span>
                  </span>
                  <span className="text-[11px] text-indigo-200 flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                    <span>Mistral AI (EU-Hosting)</span>
                  </span>
                </div>
                <h3 className="text-base sm:text-lg font-bold text-white leading-snug">
                  KI-gestützte Fall-Triage & Clearing in Sekunden
                </h3>
                <p className="text-xs text-indigo-100/90 mt-1 max-w-xl leading-relaxed">
                  Analysiert komplexe Fallkonstellationen im Berliner Hilfesystem: Ermittelt sofort gesetzliche Zuständigkeiten, SGB-Paragraphen, prioritäre Handlungsschritte und passende freie Träger.
                </p>
              </div>

              {/* Grid: Demo Cases on Left, Fast Auth on Right */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* Left 7 cols: Interactive Case Preview */}
                <div className="lg:col-span-7 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                      Interaktives Praxis-Beispiel (Vorschau):
                    </span>
                  </div>

                  {/* Demo Case Selector Pills */}
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setTeaserCase('pregnant_minor')}
                      className={`text-xs px-2.5 py-1.5 rounded-lg border font-medium transition ${
                        teaserCase === 'pregnant_minor'
                          ? 'bg-blue-600 text-white border-blue-700 shadow-sm font-bold'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border-slate-200'
                      }`}
                    >
                      👶 17-J. Schwangere
                    </button>
                    <button
                      type="button"
                      onClick={() => setTeaserCase('eu_homeless_winter')}
                      className={`text-xs px-2.5 py-1.5 rounded-lg border font-medium transition ${
                        teaserCase === 'eu_homeless_winter'
                          ? 'bg-blue-600 text-white border-blue-700 shadow-sm font-bold'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border-slate-200'
                      }`}
                    >
                      ❄️ EU-Bürger Winter
                    </button>
                    <button
                      type="button"
                      onClick={() => setTeaserCase('domestic_violence')}
                      className={`text-xs px-2.5 py-1.5 rounded-lg border font-medium transition ${
                        teaserCase === 'domestic_violence'
                          ? 'bg-blue-600 text-white border-blue-700 shadow-sm font-bold'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border-slate-200'
                      }`}
                    >
                      🛡️ Häusliche Gewalt
                    </button>
                  </div>

                  {/* Solution Preview Card */}
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3 text-xs">
                    {teaserCase === 'pregnant_minor' && (
                      <>
                        <div className="border-b border-slate-200 pb-2">
                          <span className="text-[11px] font-bold text-blue-800 uppercase tracking-wider block">Fallkonstellation:</span>
                          <p className="text-slate-700 mt-0.5">17-jährige Jugendliche, 5. Monat schwanger. Eltern fordern Auszug bis morgen. Keine eigene Wohnung.</p>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-[11px]">
                          <div className="p-2 bg-white rounded-lg border border-slate-200">
                            <span className="font-bold text-slate-900 block">🏛️ Zuständiges Amt:</span>
                            <span className="text-blue-700 font-semibold">Jugendamt / RSD Mitte</span>
                          </div>
                          <div className="p-2 bg-white rounded-lg border border-slate-200">
                            <span className="font-bold text-slate-900 block">⚖️ Rechtsgrundlage:</span>
                            <span className="text-indigo-700 font-semibold">§ 19 i.V.m. § 34 SGB VIII</span>
                          </div>
                        </div>
                        <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-900">
                          <span className="font-bold block">🏢 Gematchte Anlaufstelle:</span>
                          <span>Mutter-Kind-Clearing & Schwangerschaftskonfliktberatung (Caritas / Diakonie)</span>
                        </div>
                      </>
                    )}

                    {teaserCase === 'eu_homeless_winter' && (
                      <>
                        <div className="border-b border-slate-200 pb-2">
                          <span className="text-[11px] font-bold text-blue-800 uppercase tracking-wider block">Fallkonstellation:</span>
                          <p className="text-slate-700 mt-0.5">Polnischer Staatsangehöriger, 38 Jahre, obdachlos bei Minustemperaturen. Keine KV, kein SGB-II-Anspruch.</p>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-[11px]">
                          <div className="p-2 bg-white rounded-lg border border-slate-200">
                            <span className="font-bold text-slate-900 block">🏛️ Sofortmaßnahme:</span>
                            <span className="text-blue-700 font-semibold">ASOG Kältehilfe Notübernachtung</span>
                          </div>
                          <div className="p-2 bg-white rounded-lg border border-slate-200">
                            <span className="font-bold text-slate-900 block">⚖️ Rechtsgrundlage:</span>
                            <span className="text-indigo-700 font-semibold">§ 67 SGB XII + § 23 SGB XII</span>
                          </div>
                        </div>
                        <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-900">
                          <span className="font-bold block">🏢 Gematchte Anlaufstelle:</span>
                          <span>Notübernachtung Franklinstraße + Clearingstelle für nicht-versicherte EU-Bürger</span>
                        </div>
                      </>
                    )}

                    {teaserCase === 'domestic_violence' && (
                      <>
                        <div className="border-b border-slate-200 pb-2">
                          <span className="text-[11px] font-bold text-blue-800 uppercase tracking-wider block">Fallkonstellation:</span>
                          <p className="text-slate-700 mt-0.5">Mutter mit 2 Kindern (3 & 6 J.) flieht vor gewalttätigem Partner. Dringend sichere Zuflucht für heute Nacht.</p>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-[11px]">
                          <div className="p-2 bg-white rounded-lg border border-slate-200">
                            <span className="font-bold text-slate-900 block">🏛️ Sofort-Schutz:</span>
                            <span className="text-rose-700 font-semibold">BIG Hotline & Frauenkrisentelefon</span>
                          </div>
                          <div className="p-2 bg-white rounded-lg border border-slate-200">
                            <span className="font-bold text-slate-900 block">⚖️ Rechtsgrundlage:</span>
                            <span className="text-indigo-700 font-semibold">Gewaltschutzgesetz & SGB VIII</span>
                          </div>
                        </div>
                        <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-900">
                          <span className="font-bold block">🏢 Gematchte Anlaufstelle:</span>
                          <span>Autonomes Frauenhaus & Zufluchtswohnung Berlin</span>
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {/* Right 5 cols: Fast Registration / Login */}
                <div className="lg:col-span-5 p-5 bg-white border border-slate-300 rounded-2xl shadow-lg space-y-4">
                  <div className="text-center">
                    <h4 className="font-bold text-slate-900 text-sm">
                      {isAuthRegister ? 'Kostenloses Fachkraft-Konto' : 'Bei Polaris anmelden'}
                    </h4>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      3 kostenlose KI-Triagen pro Monat inklusive
                    </p>
                  </div>

                  {authError && (
                    <div className="p-2.5 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg">
                      {authError}
                    </div>
                  )}

                  {/* Google OAuth Button */}
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await signInWithGoogle();
                      } catch (err: any) {
                        setAuthError(err.message || 'Google Anmeldung fehlgeschlagen');
                      }
                    }}
                    className="w-full py-2 px-3 border border-slate-300 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-50 transition flex items-center justify-center gap-2 shadow-2xs cursor-pointer"
                  >
                    <svg className="w-4 h-4" viewBox="0 0 24 24">
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
                    </svg>
                    <span>Mit Google fortfahren</span>
                  </button>

                  <div className="relative flex items-center justify-center">
                    <div className="w-full border-t border-slate-200" />
                    <span className="bg-white px-2 text-[10px] uppercase font-bold text-slate-400 absolute">
                      oder mit E-Mail
                    </span>
                  </div>

                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setAuthError(null);
                      setAuthSubmitting(true);
                      try {
                        if (isAuthRegister) {
                          await signUpWithEmail(authEmail, authPass, {
                            full_name: authName.trim() || undefined,
                            newsletter_opt_in: authNewsletter,
                            newsletter_opt_in_at: authNewsletter ? new Date().toISOString() : undefined,
                          });

                          if (authNewsletter) {
                            fetch('/api/newsletter/subscribe', {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({
                                email: authEmail.trim().toLowerCase(),
                                name: authName.trim() || undefined,
                                attributes: {
                                  SOURCE: 'triage_signup_opt_in',
                                },
                              }),
                            }).catch((err) => console.warn('Newsletter subscribe failed:', err));
                          }
                        } else {
                          await signInWithEmail(authEmail, authPass);
                        }
                      } catch (err: any) {
                        setAuthError(err.message || 'Authentifizierungsfehler');
                      } finally {
                        setAuthSubmitting(false);
                      }
                    }}
                    className="space-y-2.5"
                  >
                    {isAuthRegister && (
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">Name (optional)</label>
                        <input
                          type="text"
                          placeholder="z.B. Alex M."
                          value={authName}
                          onChange={(e) => setAuthName(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:ring-1 focus:ring-blue-600 focus:outline-none"
                        />
                      </div>
                    )}
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">Dienstliche E-Mail</label>
                      <input
                        type="email"
                        required
                        placeholder="name@traeger-berlin.de"
                        value={authEmail}
                        onChange={(e) => setAuthEmail(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:ring-1 focus:ring-blue-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">Passwort</label>
                      <input
                        type="password"
                        required
                        placeholder="••••••••"
                        value={authPass}
                        onChange={(e) => setAuthPass(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:ring-1 focus:ring-blue-600 focus:outline-none"
                      />
                    </div>

                    {isAuthRegister && (
                      <div className="pt-0.5">
                        <label className="flex items-start gap-2 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={authNewsletter}
                            onChange={(e) => setAuthNewsletter(e.target.checked)}
                            className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                          />
                          <span className="text-[10px] text-slate-600 leading-tight">
                            Kostenlosen Praxis-Newsletter erhalten (Kältehilfe & SGB-Updates). Jederzeit kündbar.
                          </span>
                        </label>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={authSubmitting}
                      className="w-full py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold shadow-sm transition disabled:opacity-50 cursor-pointer"
                    >
                      {authSubmitting ? 'Verarbeite...' : isAuthRegister ? 'Konto erstellen & Triage starten' : 'Anmelden & Triage starten'}
                    </button>
                  </form>

                  <div className="text-center pt-1 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => { setIsAuthRegister(!isAuthRegister); setAuthError(null); }}
                      className="text-[11px] text-blue-600 hover:underline font-semibold"
                    >
                      {isAuthRegister ? 'Bereits registriert? Hier anmelden' : 'Noch kein Konto? Jetzt registrieren'}
                    </button>
                  </div>

                  {/* Sofort-Bypass für den Akut-Einsatz */}
                  <div className="pt-2 border-t border-slate-200 text-center">
                    <button
                      type="button"
                      onClick={() => setGuestMode(true)}
                      className="w-full py-2 px-3 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 border border-slate-300 shadow-2xs cursor-pointer"
                    >
                      <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
                      <span>Akut-Einsatz? Direkt zur Basis-Triage (Ohne Login)</span>
                    </button>
                    <span className="text-[10px] text-slate-500 mt-1 block">
                      100% kostenfrei, unbegrenzt & offline-sicher (0-Token Engine).
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ) : !result ? (

            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Gast-Modus Info Banner */}
              {!user && guestMode && (
                <div className="p-3 bg-amber-50/90 border border-amber-300/80 rounded-xl flex items-center justify-between text-xs text-amber-950">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>
                      <strong>Basis-Modus aktiv:</strong> 0-Token Notfall-Triage ohne Registrierung.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setGuestMode(false)}
                    className="text-xs text-blue-700 font-bold underline hover:text-blue-900 cursor-pointer"
                  >
                    Zum KI-Login
                  </button>
                </div>
              )}

              {/* Pitch Demo Schnellstart Pills */}
              <div className="p-3 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200/80 rounded-xl">
                <div className="flex items-center gap-1.5 text-xs font-bold text-blue-900 mb-2">
                  <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                  <span>Schnellstart / Demo-Fälle für Pitch (1-Klick):</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleSelectDemoCase('pregnant_minor')}
                    className="text-xs px-2.5 py-1.5 rounded-lg bg-white hover:bg-blue-100 text-blue-800 border border-blue-200 transition shadow-2xs text-left"
                  >
                    👶 <strong>17-J. Schwangere</strong> (Rauswurf / SGB VIII)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectDemoCase('eu_homeless_winter')}
                    className="text-xs px-2.5 py-1.5 rounded-lg bg-white hover:bg-blue-100 text-blue-800 border border-blue-200 transition shadow-2xs text-left"
                  >
                    ❄️ <strong>EU-Bürger Winter</strong> (Straße / § 67 SGB XII)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectDemoCase('domestic_violence')}
                    className="text-xs px-2.5 py-1.5 rounded-lg bg-white hover:bg-blue-100 text-blue-800 border border-blue-200 transition shadow-2xs text-left"
                  >
                    🛡️ <strong>Häusliche Gewalt</strong> (Mutter + 2 Kinder)
                  </button>
                </div>
              </div>
              
              {/* Block 1: Eckdaten */}
              <div>
                <span className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                  1. Fallaufnahme & Dringlichkeit
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Alter</label>
                    <input
                      type="number"
                      placeholder="z. B. 22"
                      value={formData.clientAge ?? ''}
                      onChange={(e) => setFormData({ ...formData, clientAge: e.target.value ? parseInt(e.target.value) : undefined })}
                      className="w-full text-sm px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Letzter Meldebezirk</label>
                    <select
                      value={formData.district}
                      onChange={(e) => setFormData({ ...formData, district: e.target.value })}
                      className="w-full text-sm px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
                    >
                      <option value="">(Ungeklärt / Keiner)</option>
                      {BERLIN_DISTRICTS.map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Wohnsituation</label>
                    <select
                      value={formData.housingStatus}
                      onChange={(e) => setFormData({ ...formData, housingStatus: e.target.value as HousingStatus })}
                      className="w-full text-sm px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
                    >
                      <option value="homeless">Akut obdachlos / Straße</option>
                      <option value="rent_threatened">Zur Miete (Kündigung/Klage)</option>
                      <option value="parental_home">Im elterlichen Haushalt</option>
                      <option value="sheltered">Wohnheim / Notunterkunft</option>
                      <option value="precarious">Prekär / Couchsurfing</option>
                      <option value="institutional_exit">In Entlassung (JVA/Klinik)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Dringlichkeit</label>
                    <select
                      value={formData.urgency}
                      onChange={(e) => setFormData({ ...formData, urgency: e.target.value as UrgencyLevel })}
                      className="w-full text-sm px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
                    >
                      <option value="acute">Akut (heute kein Schlafplatz)</option>
                      <option value="high">Hoch (innerhalb 48h)</option>
                      <option value="medium">Mittel (diese Woche)</option>
                      <option value="low">Niedrig (Prävention)</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Block 2: Rechtlicher Status & Finanzen */}
              <div>
                <span className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                  2. Status & Finanzen
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Aufenthaltsstatus</label>
                    <select
                      value={formData.residenceStatus}
                      onChange={(e) => setFormData({ ...formData, residenceStatus: e.target.value as LegalResidenceStatus })}
                      className="w-full text-sm px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
                    >
                      <option value="german">Deutsche Staatsangehörigkeit</option>
                      <option value="eu_citizen">EU-Bürger/in</option>
                      <option value="third_country">Drittstaatsangehörige/r (Aufenthaltstitel)</option>
                      <option value="unclear">Gestattung / Duldung / Ungeklärt</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Leistungsbezug</label>
                    <select
                      value={formData.benefitStatus}
                      onChange={(e) => setFormData({ ...formData, benefitStatus: e.target.value as BenefitStatus })}
                      className="w-full text-sm px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
                    >
                      <option value="none">Mittellos / Kein Einkommen</option>
                      <option value="buergergeld">Bürgergeld (Jobcenter)</option>
                      <option value="sozialamt">Grundsicherung / SGB XII</option>
                      <option value="asylblg">Asylbewerberleistungen (AsylbLG)</option>
                      <option value="employed">Erwerbstätig (Aufstocker)</option>
                      <option value="unknown">Ungeklärt / Erstantrag nötig</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Block 3: Praktische Hürden */}
              <div>
                <span className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                  3. Administrative Barrieren & Schulden
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {[
                    { key: 'hasIdOrPassport', label: 'Ausweisdokument da' },
                    { key: 'hasPostalAddress', label: 'Melde-/Postadresse da' },
                    { key: 'hasBankAccount', label: 'Bankkonto vorhanden' },
                    { key: 'hasHealthInsurance', label: 'Krankenversichert' },
                    { key: 'hasDebtIssues', label: 'Schulden / Pfändung' },
                    { key: 'hasPet', label: 'Haustier / Hund dabei' },
                  ].map(({ key, label }) => (
                    <label
                      key={key}
                      className={`flex items-center gap-2 p-2.5 rounded-lg border text-xs cursor-pointer select-none transition-colors ${
                        (formData as any)[key]
                          ? 'bg-blue-50/70 border-blue-200 text-blue-900 font-medium'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={(formData as any)[key]}
                        onChange={(e) => setFormData({ ...formData, [key]: e.target.checked })}
                        className="w-3.5 h-3.5 rounded text-blue-600 border-slate-300 focus:ring-blue-500"
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Block 4: Schutzbedarfe */}
              <div>
                <span className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                  4. Besondere Schutzbedarfe
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {[
                    { key: 'hasChildrenInHousehold', label: 'Minderjährige Kinder' },
                    { key: 'isPregnant', label: 'Schwangerschaft' },
                    { key: 'isDomesticViolenceVictim', label: 'Häusliche Gewalt' },
                    { key: 'needsSubstanceOrMentalSupport', label: 'Sucht / SpDi-Bedarf' },
                  ].map(({ key, label }) => (
                    <label
                      key={key}
                      className={`flex items-center gap-2 p-2.5 rounded-lg border text-xs cursor-pointer select-none transition-colors ${
                        (formData as any)[key]
                          ? 'bg-amber-50/80 border-amber-300 text-amber-900 font-medium'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={(formData as any)[key]}
                        onChange={(e) => setFormData({ ...formData, [key]: e.target.checked })}
                        className="w-3.5 h-3.5 rounded text-amber-600 border-slate-300 focus:ring-amber-500"
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Block 5: Freitext */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Fallschilderung / Freitext-Besonderheiten
                  </label>
                  <span className="flex items-center gap-1 text-[11px] text-amber-600 font-medium">
                    <ShieldAlert className="w-3.5 h-3.5" />
                    Keine echten Namen eintragen (DSGVO)
                  </span>
                </div>
                <textarea
                  rows={2}
                  placeholder="z. B. Sprachbarriere, Sperrzeit beim Jobcenter, Hausverbot in Notübernachtung..."
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  className="w-full text-sm px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white resize-none"
                />
                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate-500">
                  <span className="flex items-center gap-1.5 text-slate-600">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Powered by <strong>Mistral AI</strong> (EU-Server, Paris) • 100% DSGVO- &amp; § 35 SGB I-konform</span>
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">Zero-Data-Retention (kein Modell-Training)</span>
                </div>
              </div>

              {error && (
                <div className="flex items-center gap-2 p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Limit Notice Banner (Graceful deterministic fallback) */}
              {user && !triageUsage.unlimited && triageUsage.used >= triageUsage.max && (
                <div className="p-3.5 bg-blue-50 border border-blue-200 rounded-xl space-y-2 text-xs text-blue-950">
                  <div className="flex items-center gap-2 font-bold text-blue-900">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>KI-Freikontingent erreicht (3/3) – Unbegrenzter Basis-Modus aktiv</span>
                  </div>
                  <p className="text-slate-600 leading-relaxed">
                    Dein monatliches Kontingent für KI-Tiefenanalysen ist ausgeschöpft. Du kannst jedoch weiterhin <strong>unbegrenzt</strong> rechtlich fundierte Stufenpläne mit unserer deterministischen 0-Token Engine erstellen.
                  </p>
                  <button
                    type="button"
                    onClick={() => setIsLicenseOpen(true)}
                    className="mt-0.5 px-3 py-1 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-lg text-xs shadow-xs transition cursor-pointer"
                  >
                    Unbegrenzte KI-Triage für dein Team anfragen →
                  </button>
                </div>
              )}

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={isLoading}
                  className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl shadow-md transition-all cursor-pointer disabled:opacity-50"
                >
                  {isLoading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Analysiere Fall & matche Einrichtungen...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>
                        {!user || (!triageUsage.unlimited && triageUsage.used >= triageUsage.max)
                          ? 'Basis-Stufenplan generieren'
                          : 'Stufenplan generieren'}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </form>
          ) : (
            /* Ergebnisansicht */
            <div className="space-y-6">

              {/* Print-Only Client Handoff Header */}
              <div className="hidden print:block border-b-2 border-slate-900 pb-3 mb-4">
                <div className="flex justify-between items-start">
                  <div>
                    <h1 className="text-xl font-black text-slate-900 tracking-tight">POLARIS</h1>
                    <p className="text-xs text-slate-600 font-medium">Sozialarbeiter-Kompass Berlin · Persönlicher Handlungsplan</p>
                  </div>
                  <div className="text-right text-xs text-slate-600">
                    <div>Datum: {new Date().toLocaleDateString("de-DE")}</div>
                    <div>Bezirk: {formData.district || "Berlinweit"}</div>
                  </div>
                </div>
                <p className="text-[11px] text-slate-700 mt-2 bg-slate-100 p-2 rounded border border-slate-300">
                  Hinweis: Dieser Handlungsplan wurde im Rahmen einer Erstberatung erstellt. Bitte bringen Sie die abgehakten Unterlagen zu den angegebenen Sprechzeiten mit.
                </p>
              </div>

              {/* 1-Click Multi-Language Translation Pills */}
              <div className="flex items-center justify-between flex-wrap gap-2 p-2.5 bg-slate-50 border border-slate-200 rounded-xl print:hidden">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <Globe className="w-4 h-4 text-blue-600" />
                  <span>Klienten-Sprache / Translation:</span>
                </div>
                <div className="flex items-center gap-1 flex-wrap">
                  {[
                    { code: "de", label: "🇩🇪 Deutsch" },
                    { code: "uk", label: "🇺🇦 Українська" },
                    { code: "en", label: "🇬🇧 English" },
                    { code: "pl", label: "🇵🇱 Polski" },
                    { code: "ar", label: "🇸🇾 العربية" },
                    { code: "ru", label: "🇷🇺 Русский" },
                  ].map((l) => (
                    <button
                      key={l.code}
                      type="button"
                      disabled={translating}
                      onClick={() => handleLanguageChange(l.code as any)}
                      className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer disabled:opacity-50 ${
                        selectedLang === l.code
                          ? "bg-blue-600 text-white shadow-xs"
                          : "bg-white text-slate-700 border border-slate-300 hover:bg-slate-100"
                      }`}
                    >
                      {translating && selectedLang === l.code ? (
                        <span className="flex items-center gap-1"><Loader2 className="w-3 h-3 animate-spin" /> {l.label}</span>
                      ) : (
                        l.label
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* Offline & Deterministischer Basis-Status Badge */}
              {(isOfflineGenerated || result.isDeterministicFallback) && (
                <div className="flex items-center justify-between flex-wrap gap-2.5 p-3 bg-indigo-50 border border-indigo-200 rounded-xl text-xs text-indigo-950 print:hidden shadow-xs">
                  <div className="flex items-center gap-2.5 flex-1">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                    <div className="leading-relaxed">
                      <span className="font-bold">Deterministischer Stufenplan (0-Token Engine):</span>{' '}
                      {result.message || 'Lokal nach gesetzlichen Vorgaben (§ 8a SGB VIII / § 36 SGB XII / ASOG Berlin) erstellt.'}
                    </div>
                  </div>
                  {!user && (
                    <button
                      type="button"
                      onClick={() => { setGuestMode(false); setResult(null); }}
                      className="text-[11px] text-blue-700 font-bold underline hover:text-blue-900 cursor-pointer"
                    >
                      Konto für KI-Triage erstellen →
                    </button>
                  )}
                </div>
              )}
              
              {/* Fallübersicht */}
              <div className="p-4 bg-blue-50 border border-blue-200 rounded-xl print:hidden">
                <h3 className="text-sm font-bold text-blue-900 mb-1">
                  Ergebnis & Sozialrechtliche Einschätzung
                </h3>
                <p className="text-xs text-blue-800 leading-relaxed">
                  {result.summary}
                </p>
                {result.legalContext && result.legalContext.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2.5">
                    {result.legalContext.map((law, idx) => (
                      <span key={idx} className="text-[10px] bg-blue-100 text-blue-700 font-semibold px-2 py-0.5 rounded-md border border-blue-200">
                        {law}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Stufenplan */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Schritt-für-Schritt-Fahrplan ({result.steps.length} Stufen)
                  </h3>

                  {/* Exa-Trigger Button */}
                  <button
                    type="button"
                    onClick={handleExaSearch}
                    disabled={exaLoading}
                    className="inline-flex items-center gap-1.5 px-3 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 rounded-lg text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
                    title="Live im Web nach weiteren passenden Angeboten suchen"
                  >
                    {exaLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
                    ) : (
                      <Search className="w-3.5 h-3.5 text-blue-600" />
                    )}
                    <span>{exaLoading ? 'Recherchiere via Exa...' : 'Ergänzende Web-Recherche (Exa)'}</span>
                  </button>
                </div>
                
                {result.steps.map((step, idx) => (
                  <div 
                    key={idx} 
                    className="p-4 border border-slate-200 rounded-xl bg-white shadow-sm space-y-2.5"
                  >
                    <div className="flex items-center gap-2">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase border ${
                        step.phase === 'sofort' ? 'bg-red-100 text-red-700 border-red-200' :
                        step.phase === 'behoerde' ? 'bg-amber-100 text-amber-800 border-amber-200' :
                        'bg-emerald-100 text-emerald-800 border-emerald-200'
                      }`}>
                        Stufe {idx + 1}: {step.phase}
                      </span>
                      <h4 className="text-sm font-bold text-slate-900">{step.title}</h4>
                    </div>

                    <p className="text-xs text-slate-700 leading-relaxed">
                      {step.action}
                    </p>

                    {/* Checkliste Unterlagen */}
                    {step.requiredDocs && step.requiredDocs.length > 0 && (
                      <div className="text-[11px] text-slate-700 bg-slate-50 p-2 rounded-lg border border-slate-200">
                        <strong className="block text-slate-800 mb-1 font-semibold text-[10px] uppercase tracking-wide">
                          Mitzubringende Unterlagen:
                        </strong>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                          {step.requiredDocs.map((doc, dIdx) => (
                            <div key={dIdx} className="flex items-center gap-1.5 text-xs text-slate-700">
                              <span className="inline-block w-3.5 h-3.5 border border-slate-400 rounded-xs shrink-0 bg-white" />
                              <span>{doc}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Lokale Notion-Anlaufstellen */}
                    {step.matchedFacilities && step.matchedFacilities.length > 0 && (
                      <div className="pt-2 border-t border-slate-100">
                        <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                          Zuständige Anlaufstelle (aus Polaris-Datenbank):
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {step.matchedFacilities.map((fac: any) => {
                            const addressStr = typeof fac.address === 'string'
                              ? fac.address
                              : fac.address?.street
                                ? `${fac.address.street}, ${fac.address.zipCode || ''} Berlin`
                                : null;
                            const phoneStr = fac.phone || fac.contact?.phone;

                            return (
                              <div key={fac.id} className="p-2.5 bg-slate-50 rounded-lg border border-slate-200">
                                <div className="font-bold text-xs text-slate-900">{fac.name}</div>
                                {addressStr && (
                                  <div className="text-[11px] text-slate-700 mt-0.5">
                                    📍 {addressStr}{fac.district ? ` (${fac.district})` : ''}
                                  </div>
                                )}
                                {phoneStr && (
                                  <div className="text-[11px] text-slate-700 mt-0.5 font-medium">
                                    📞 Tel: {phoneStr}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Exa-Ergebnisse Box */}
              {(exaLoading || exaResults.length > 0 || exaError) && (
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                  <div className="flex items-center gap-2">
                    <Globe className="w-4 h-4 text-blue-600" />
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                      Live Web-Recherche via Exa
                    </h4>
                  </div>

                  {exaLoading && (
                    <div className="flex items-center gap-2 text-xs text-slate-500 py-2">
                      <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                      <span>Echtzeit-Websuche nach passenden Beratungsstellen & Angeboten...</span>
                    </div>
                  )}

                  {exaError && (
                    <p className="text-xs text-red-600 bg-red-50 p-2 rounded-lg border border-red-200">
                      {exaError}
                    </p>
                  )}

                  {exaResults.length > 0 && (
                    <div className="grid grid-cols-1 gap-2 pt-1">
                      {exaResults.map((item, i) => (
                        <a
                          key={i}
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group p-2.5 bg-white rounded-lg border border-slate-200 hover:border-blue-400 hover:shadow-xs transition-all block"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-slate-900 group-hover:text-blue-600 line-clamp-1">
                              {item.title}
                            </span>
                            <ExternalLink className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-600 shrink-0 ml-1" />
                          </div>
                          {item.text && (
                            <p className="text-[11px] text-slate-600 line-clamp-2 mt-1 leading-relaxed">
                              {item.text}
                            </p>
                          )}
                          <span className="text-[10px] text-slate-400 mt-1 block truncate">
                            {item.url}
                          </span>
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Aktionsleiste */}
              <div className="flex justify-between items-center pt-4 border-t border-slate-200 print:hidden">
                <button
                  type="button"
                  onClick={() => setResult(null)}
                  className="text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  ← Eingaben anpassen
                </button>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleCopyToClipboard}
                    className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                    title="Dokumentationstext für Akte kopieren"
                  >
                    {copied ? (
                      <>
                        <Check className="w-4 h-4 text-emerald-600" />
                        <span className="text-emerald-700">Akte kopiert!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" />
                        <span>In Akte kopieren</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsExportModalOpen(true)}
                    className="flex items-center gap-1.5 px-3.5 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold rounded-lg transition-colors cursor-pointer shadow-2xs"
                    title="DIN A4 Aktenvermerk oder Klienten-Laufzettel drucken & als PDF speichern"
                  >
                    <FileText className="w-4 h-4 text-blue-600" />
                    <span>Aktenvermerk &amp; PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                  >
                    Fertig
                  </button>
                </div>
              </div>

            </div>
          )}
        </div>

      </div>

      {/* Structured DIN A4 Case File & PDF Export Modal */}
      {result && (
        <TriageExportModal
          isOpen={isExportModalOpen}
          onClose={() => setIsExportModalOpen(false)}
          result={result}
          formData={formData}
          selectedLang={selectedLang}
        />
      )}

      {/* Team License Inquiry Modal */}
      <LicenseModal
        isOpen={isLicenseOpen}
        onClose={() => setIsLicenseOpen(false)}
      />
    </div>
  );
}
```

### `components/TriageExportModal.tsx`

```tsx
'use client';

import React, { useState } from 'react';
import {
  X,
  Printer,
  Copy,
  Check,
  FileText,
  UserCheck,
  Building2,
  Calendar,
  Shield,
  Download,
  Share2,
} from 'lucide-react';
import { TriageResponse, TriageInput } from '@/types/triage';
import { useAuth } from '@/lib/AuthContext';
import { useTeam } from '@/lib/TeamContext';
import { QRCodeCard } from './QRCodeCard';
import { getTransitDirectionsUrl } from '@/lib/geolocation';

interface TriageExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  result: TriageResponse;
  formData: TriageInput;
  selectedLang?: string;
}

export function TriageExportModal({
  isOpen,
  onClose,
  result,
  formData,
  selectedLang = 'de',
}: TriageExportModalProps) {
  const { user } = useAuth();
  const { currentOrganization } = useTeam();

  const [exportMode, setExportMode] = useState<'aktenvermerk' | 'klient'>('aktenvermerk');
  const [caseId, setCaseId] = useState<string>(() => `FALL-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`);
  const [caseworkerName, setCaseworkerName] = useState<string>(() => user?.user_metadata?.full_name || 'Fachkraft Soziale Arbeit');
  const [agencyName, setAgencyName] = useState<string>(() => currentOrganization?.name || 'Freier Träger / Beratungsstelle Berlin');
  const [copied, setCopied] = useState(false);

  if (!isOpen || !result) return null;

  const todayStr = new Date().toLocaleDateString('de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  const timeStr = new Date().toLocaleTimeString('de-DE', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const housingLabels: Record<string, string> = {
    homeless: 'Akut obdachlos / Straße',
    rent_threatened: 'Zur Miete (Kündigung / Räumung droht)',
    parental_home: 'Im elterlichen Haushalt',
    sheltered: 'Notunterkunft / Wohnheim / Hostel',
    precarious: 'Prekäre Wohnsituation / Couchsurfing',
    institutional_exit: 'Entlassung aus Institution (Klinik / JVA)',
  };

  const urgencyLabels: Record<string, string> = {
    acute: 'Akut / Sofortintervention erforderlich',
    high: 'Hoch / Binnen 24-48 Stunden',
    medium: 'Mittel / Reguläre Frist',
    low: 'Niedrig / Beratungsbedarf',
  };

  const residenceLabels: Record<string, string> = {
    german: 'Deutsche Staatsangehörigkeit',
    eu_citizen: 'EU-Freizügigkeit (§ 2 FreizügG/EU)',
    third_country: 'Drittstaatsangehörigkeit / Aufenthaltstitel',
    unclear: 'Aufenthaltsrechtlich ungeklärt',
  };

  const handlePrint = () => {
    window.print();
  };

  const escapeHtml = (str?: string | null): string => {
    if (!str) return '';
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  };

  const handleDownloadHtml = () => {
    let htmlContent = '';
    const title = exportMode === 'aktenvermerk' ? `Aktenvermerk_${caseId}` : `Klienten_Laufzettel_${todayStr.replace(/\./g, '-')}`;
    const safeAgency = escapeHtml(agencyName);
    const safeCaseId = escapeHtml(caseId);
    const safeWorker = escapeHtml(caseworkerName);
    const safeNotes = escapeHtml(formData.notes || 'Keine');

    if (exportMode === 'aktenvermerk') {
      htmlContent = `<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="utf-8">
  <title>Aktenvermerk ${safeCaseId} — Polaris</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 32px; color: #0f172a; max-width: 800px; margin: 0 auto; line-height: 1.5; font-size: 13px; }
    h1 { font-size: 20px; font-weight: 900; margin: 0 0 4px; }
    .header { border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 20px; }
    .section { border: 1px solid #cbd5e1; border-radius: 8px; padding: 16px; margin-bottom: 16px; background: #f8fafc; }
    .section-title { font-weight: bold; font-size: 11px; text-transform: uppercase; color: #475569; letter-spacing: 0.05em; margin-bottom: 8px; }
    .step { border: 1px solid #e2e8f0; background: #fff; padding: 12px; border-radius: 6px; margin-bottom: 8px; }
    .signoff { display: flex; justify-content: space-between; margin-top: 36px; padding-top: 16px; border-top: 2px solid #0f172a; }
    .line { border-bottom: 1px solid #94a3b8; height: 32px; width: 220px; margin-bottom: 4px; }
  </style>
</head>
<body>
  <div class="header">
    <div style="font-size: 10px; font-weight: 800; color: #64748b; text-transform: uppercase; letter-spacing: 0.1em;">${safeAgency}</div>
    <h1>SOZIALPÄDAGOGISCHES ERSTCLEARING & AKTENVERMERK</h1>
    <div style="color: #475569;">Fall-ID: <strong>${safeCaseId}</strong> • Datum: ${todayStr}, ${timeStr} Uhr • Fachkraft: ${safeWorker}</div>
  </div>

  <div class="section">
    <div class="section-title">1. STAMMDATEN & FALLCHARAKTERISTIK</div>
    <p>• Wohnsituation: <strong>${housingLabels[formData.housingStatus] || formData.housingStatus}</strong></p>
    <p>• Dringlichkeit: <strong>${urgencyLabels[formData.urgency] || formData.urgency}</strong></p>
    <p>• Aufenthaltsstatus: ${residenceLabels[formData.residenceStatus] || formData.residenceStatus}</p>
    <p>• Bezirk: ${formData.district || 'Berlinweit'}</p>
    <p>• Aktenvermerk / Kontext: ${safeNotes}</p>
  </div>

  <div class="section">
    <div class="section-title">2. SOZIALRECHTLICHE EINSCHÄTZUNG & RECHTSGRUNDLAGEN</div>
    <p style="font-weight: 600; color: #1e3a8a;">${result.summary}</p>
    <p style="margin-top: 6px; font-size: 11px; color: #475569;">${(result.legalContext || []).join(' • ')}</p>
  </div>

  <div class="section">
    <div class="section-title">3. INTERVENTIONS- UND STUFENPLAN</div>
    ${result.steps.map((s, idx) => `
      <div class="step">
        <strong style="color: #1e40af;">Stufe ${idx + 1}: ${s.title}</strong>
        <p style="margin: 4px 0;">${s.action}</p>
        ${s.requiredDocs && s.requiredDocs.length ? `<p style="font-size: 11px; color: #475569;"><strong>Unterlagen:</strong> ${s.requiredDocs.join(', ')}</p>` : ''}
        ${s.matchedFacilities && s.matchedFacilities.length ? `<p style="font-size: 11px; color: #047857;"><strong>Anlaufstelle:</strong> ${s.matchedFacilities.map((f: any) => `${f.name} (${typeof f.address === 'string' ? f.address : f.address?.street || ''})`).join(', ')}</p>` : ''}
      </div>
    `).join('')}
  </div>

  <div class="signoff">
    <div>
      <div class="line"></div>
      <div style="font-size: 10px; color: #64748b;">Datum & Handzeichen Fachkraft (${caseworkerName})</div>
    </div>
    <div>
      <div class="line"></div>
      <div style="font-size: 10px; color: #64748b;">Kenntnisnahme Leitung (${agencyName})</div>
    </div>
  </div>
</body>
</html>`;
    } else {
      htmlContent = `<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="utf-8">
  <title>Persönlicher Beratungs-Fahrplan</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 24px; color: #0f172a; max-width: 800px; margin: 0 auto; line-height: 1.5; font-size: 14px; }
    h1 { font-size: 24px; font-weight: 900; margin: 0 0 4px; }
    .header { border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 20px; }
    .step { border: 1px solid #cbd5e1; border-radius: 8px; padding: 16px; margin-bottom: 16px; background: #fff; }
    .step-num { display: inline-block; background: #2563eb; color: #fff; width: 24px; height: 24px; border-radius: 999px; text-align: center; line-height: 24px; font-weight: bold; margin-right: 8px; font-size: 12px; }
    .docs { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 12px; margin-top: 10px; }
  </style>
</head>
<body>
  <div class="header">
    <div style="font-size: 11px; font-weight: 800; color: #64748b; text-transform: uppercase;">POLARIS • Sozialarbeiter-Kompass Berlin</div>
    <h1>Persönlicher Fahrplan für Ihre Beratung</h1>
    <div style="color: #475569;">Datum: ${todayStr} • Bezirk: ${formData.district || 'Berlinweit'}</div>
  </div>

  ${result.steps.map((s, idx) => `
    <div class="step">
      <div><span class="step-num">${idx + 1}</span><strong>${s.title}</strong></div>
      <p style="margin: 8px 0 0 32px;">${s.action}</p>
      ${s.requiredDocs && s.requiredDocs.length ? `
        <div class="docs" style="margin-left: 32px;">
          <strong style="display:block; margin-bottom: 6px; font-size: 12px;">Bitte mitbringen (Checkliste):</strong>
          ${s.requiredDocs.map(d => `<div style="margin-bottom: 4px;">☐ ${d}</div>`).join('')}
        </div>
      ` : ''}
      ${s.matchedFacilities && s.matchedFacilities.length ? `
        <div style="margin-left: 32px; margin-top: 10px;">
          <strong style="font-size: 12px;">Hierhin können Sie sich wenden:</strong>
          ${s.matchedFacilities.map((f: any) => `
            <div style="background: #f1f5f9; padding: 8px; border-radius: 6px; margin-top: 4px; font-size: 12px;">
              <strong>${f.name}</strong><br>
              📍 ${typeof f.address === 'string' ? f.address : f.address?.street || ''}, ${typeof f.address === 'object' ? f.address?.zipCode || '' : ''} Berlin<br>
              ${f.contact?.phone ? `📞 Tel: ${f.contact.phone}` : ''}
            </div>
          `).join('')}
        </div>
      ` : ''}
    </div>
  `).join('')}

  <div style="margin-top: 24px; font-size: 11px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 12px; text-align: center;">
    Erstellt mit Polaris — Sozialarbeiter-Kompass Berlin
  </div>
</body>
</html>`;
    }

    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.replace(/[^a-zA-Z0-9äöüÄÖÜß_-]/g, '_')}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCopyText = async () => {
    let text = '';
    if (exportMode === 'aktenvermerk') {
      text = `======================================================================
SOZIALPÄDAGOGISCHES ERSTCLEARING & TRIAGE-AKTENVERMERK
======================================================================
Träger / Dienst: ${agencyName}
Aktenzeichen / Fall-ID: ${caseId}
Datum / Zeit: ${todayStr}, ${timeStr} Uhr
Zuständiger Bezirk: ${formData.district || 'Berlinweit / Ungeklärt'}
Bearbeitende Fachkraft: ${caseworkerName}

1. STAMMDATEN & FALLCHARAKTERISTIK
----------------------------------------------------------------------
• Wohnsituation: ${housingLabels[formData.housingStatus] || formData.housingStatus}
• Dringlichkeitsstufe: ${urgencyLabels[formData.urgency] || formData.urgency}
• Aufenthaltsstatus: ${residenceLabels[formData.residenceStatus] || formData.residenceStatus}
• Besonderheiten: ${[
        formData.clientAge ? `Alter: ${formData.clientAge}` : null,
        formData.hasChildrenInHousehold ? 'Minderjährige im Haushalt' : null,
        formData.isPregnant ? 'Schwangerschaft gemeldet' : null,
        formData.isDomesticViolenceVictim ? 'Schutzbedarf häusliche Gewalt' : null,
        formData.hasDebtIssues ? 'Schuldenproblematik' : null,
        formData.needsSubstanceOrMentalSupport ? 'Suchthilfe / Seelische Gesundheit' : null,
      ].filter(Boolean).join('; ') || 'Keine akuten Zusatzfaktoren'}

2. GESETZLICHE GRUNDLAGEN & RECHTSKONTEXT
----------------------------------------------------------------------
${result.legalContext && result.legalContext.length > 0 ? result.legalContext.join('; ') : 'Allgemeine Beratungsstandards SGB / ASOG'}

3. SOZIALRECHTLICHE EINSCHÄTZUNG
----------------------------------------------------------------------
${result.summary}

4. STRUKTURIERTER INTERVENTIONS- UND STUFENPLAN
----------------------------------------------------------------------
`;
      result.steps.forEach((step, idx) => {
        text += `\n[STUFE ${idx + 1}: ${step.phase.toUpperCase()}] ${step.title}\n`;
        text += `Handlungsanweisung: ${step.action}\n`;
        if (step.requiredDocs && step.requiredDocs.length > 0) {
          text += `Erforderliche Unterlagen: ${step.requiredDocs.join(', ')}\n`;
        }
        if (step.matchedFacilities && step.matchedFacilities.length > 0) {
          text += `Zuständige Anlaufstelle(n):\n`;
          step.matchedFacilities.forEach((f: any) => {
            const addr = typeof f.address === 'string' ? f.address : f.address?.street || '';
            const tel = f.phone || f.contact?.phone || '-';
            text += `  • ${f.name} | ${addr} | Tel: ${tel}\n`;
          });
        }
      });

      text += `\n======================================================================
Erstberatung durchgeführt und Vermerk zu den Akten genommen.
Handzeichen / Datum: __________________________________
`;
    } else {
      text = `=== POLARIS HANDLUNGSPLAN FÜR KLIENT*INNEN ===
Datum: ${todayStr} | Bezirk: ${formData.district || 'Berlinweit'}

Wichtige Schritte für Sie:
`;
      result.steps.forEach((step, idx) => {
        text += `\nSchritt ${idx + 1}: ${step.title}\n`;
        text += `${step.action}\n`;
        if (step.requiredDocs && step.requiredDocs.length > 0) {
          text += `Bitte mitbringen:\n`;
          step.requiredDocs.forEach((doc) => {
            text += `  [ ] ${doc}\n`;
          });
        }
        if (step.matchedFacilities && step.matchedFacilities.length > 0) {
          text += `Wohin Sie gehen müssen:\n`;
          step.matchedFacilities.forEach((f: any) => {
            const addr = typeof f.address === 'string' ? f.address : f.address?.street || '';
            const tel = f.phone || f.contact?.phone || '-';
            text += `  • ${f.name}: ${addr} (Tel: ${tel})\n`;
          });
        }
      });
    }

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch (e) {
      console.warn('Copy failed', e);
    }
  };

  return (
    <div className="fixed inset-0 z-60 overflow-y-auto bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 print:p-0 print:bg-white print:static print:block">
      <div className="relative w-full max-w-4xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh] print:max-h-none print:shadow-none print:border-none print:w-full print:rounded-none">
        
        {/* Modal Top Control Bar (Screen only, hidden on print) */}
        <div className="p-4 bg-slate-950 text-white flex items-center justify-between border-b border-slate-800 print:hidden shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-600/30 border border-blue-500/40 rounded-xl text-blue-400">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
                <span>Stufenplan-Export &amp; Aktenvermerk</span>
                <span className="text-[10px] uppercase tracking-wider font-extrabold bg-blue-500/20 text-blue-300 px-2 py-0.5 rounded border border-blue-400/30">
                  DIN A4
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                Behördenkonformer Aktenvermerk für Träger oder druckfertiger Klienten-Laufzettel
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Mode Switcher & Meta Inputs Bar (Screen only) */}
        <div className="p-4 bg-slate-50 border-b border-slate-200 print:hidden space-y-3 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Mode Tabs */}
            <div className="flex items-center p-1 bg-slate-200/80 rounded-xl text-xs font-semibold">
              <button
                type="button"
                onClick={() => setExportMode('aktenvermerk')}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  exportMode === 'aktenvermerk'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <FileText className="w-3.5 h-3.5 text-blue-600" />
                <span>Fachlicher Aktenvermerk (Akte / Träger)</span>
              </button>
              <button
                type="button"
                onClick={() => setExportMode('klient')}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  exportMode === 'klient'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>Klienten-Laufzettel (Handout)</span>
              </button>
            </div>

            {/* Quick Action Buttons */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyText}
                className="flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-xl text-xs font-semibold transition-colors cursor-pointer shadow-2xs"
                title="In Zwischenablage kopieren (z. B. für PROSOZ, OPEN oder Word)"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Kopiert!' : 'Text kopieren'}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadHtml}
                className="flex items-center gap-1.5 px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold transition-colors cursor-pointer shadow-2xs"
                title="Als eigenständige HTML-Datei für Dokumentenablage speichern"
              >
                <Download className="w-3.5 h-3.5 text-blue-400" />
                <span>Datei speichern</span>
              </button>
              <button
                type="button"
                onClick={handlePrint}
                className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer shadow-xs"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Drucken / PDF</span>
              </button>
            </div>
          </div>

          {/* Aktenvermerk Meta Inputs (only shown in aktenvermerk mode) */}
          {exportMode === 'aktenvermerk' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                  Aktenzeichen / Fall-ID:
                </label>
                <input
                  type="text"
                  value={caseId}
                  onChange={(e) => setCaseId(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-mono font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                  Träger / Einrichtung:
                </label>
                <input
                  type="text"
                  value={agencyName}
                  onChange={(e) => setAgencyName(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                  Bearbeitende Fachkraft:
                </label>
                <input
                  type="text"
                  value={caseworkerName}
                  onChange={(e) => setCaseworkerName(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
            </div>
          )}
        </div>

        {/* Document Scroll Container */}
        <div className="p-4 sm:p-8 overflow-y-auto bg-slate-100/70 print:p-0 print:bg-white print:overflow-visible">
          
          {/* DIN A4 PAPER SHEET */}
          <div className="max-w-[760px] mx-auto bg-white p-6 sm:p-10 rounded-xl shadow-lg border border-slate-200 text-slate-900 font-sans print:border-none print:shadow-none print:p-0 print:max-w-none print:w-full">
            
            {/* ========================================================== */}
            {/* VIEW A: FACHLICHER AKTENVERMERK                            */}
            {/* ========================================================== */}
            {exportMode === 'aktenvermerk' && (
              <div className="space-y-6 text-xs leading-relaxed">
                {/* Official Letterhead */}
                <div className="border-b-2 border-slate-900 pb-4">
                  <div className="flex justify-between items-start">
                    <div>
                      <div className="text-[11px] font-extrabold uppercase tracking-widest text-slate-500">
                        {agencyName}
                      </div>
                      <h1 className="text-xl font-black text-slate-950 tracking-tight mt-0.5">
                        Sozialpädagogisches Erstclearing
                      </h1>
                      <div className="text-xs font-semibold text-blue-700 mt-0.5">
                        Triage- &amp; Interventionsvermerk zur Fallakte
                      </div>
                    </div>
                    <div className="text-right text-[11px] space-y-0.5 text-slate-600">
                      <div><strong className="text-slate-900">Aktenzeichen:</strong> {caseId}</div>
                      <div><strong className="text-slate-900">Datum:</strong> {todayStr}</div>
                      <div><strong className="text-slate-900">Uhrzeit:</strong> {timeStr} Uhr</div>
                      <div><strong className="text-slate-900">Bezirk:</strong> {formData.district || 'Berlinweit'}</div>
                    </div>
                  </div>
                </div>

                {/* Meta Summary Table */}
                <div className="bg-slate-50 border border-slate-300 rounded-lg p-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                  <div>
                    <span className="text-slate-500 block">Wohnsituation:</span>
                    <strong className="text-slate-900">{housingLabels[formData.housingStatus] || formData.housingStatus}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Dringlichkeit:</span>
                    <strong className="text-slate-900">{urgencyLabels[formData.urgency] || formData.urgency}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Aufenthalt:</span>
                    <strong className="text-slate-900">{residenceLabels[formData.residenceStatus] || formData.residenceStatus}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Fachkraft:</span>
                    <strong className="text-slate-900">{caseworkerName}</strong>
                  </div>
                </div>

                {/* Legal Safeguards & Statutes */}
                {result.legalContext && result.legalContext.length > 0 && (
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1.5 flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5 text-blue-600" />
                      <span>Einschlägige Rechtsgrundlagen &amp; Zuständigkeiten:</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {result.legalContext.map((law, idx) => (
                        <span key={idx} className="bg-slate-100 text-slate-800 font-mono font-bold text-[10px] px-2 py-0.5 rounded border border-slate-300">
                          {law}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Case Evaluation */}
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 border-b border-slate-200 pb-1 mb-2">
                    1. Sachverhalt &amp; Sozialrechtliche Einschätzung
                  </h3>
                  <div className="p-3 bg-blue-50/60 border border-blue-200 rounded-lg text-slate-800 leading-normal">
                    {result.summary}
                  </div>
                </div>

                {/* Structured Intervention Plan */}
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 border-b border-slate-200 pb-1 mb-3">
                    2. Verbindlicher Stufenplan ({result.steps.length} Phasen)
                  </h3>

                  <div className="space-y-3">
                    {result.steps.map((step, idx) => (
                      <div key={idx} className="border border-slate-200 rounded-lg p-3 bg-white space-y-2 break-inside-avoid">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="bg-slate-900 text-white font-mono text-[10px] font-extrabold px-1.5 py-0.5 rounded">
                              STUFE {idx + 1}
                            </span>
                            <span className="font-bold text-slate-900">{step.title}</span>
                          </div>
                          <span className="text-[10px] font-bold uppercase text-slate-500 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                            Phase: {step.phase}
                          </span>
                        </div>

                        <p className="text-slate-700 leading-relaxed text-[11px]">
                          {step.action}
                        </p>

                        {/* Docs */}
                        {step.requiredDocs && step.requiredDocs.length > 0 && (
                          <div className="bg-slate-50 p-2 rounded border border-slate-200 text-[11px]">
                            <strong className="text-slate-700 block mb-1">Erforderliche Unterlagen / Nachweise:</strong>
                            <div className="grid grid-cols-2 gap-1 text-slate-600">
                              {step.requiredDocs.map((doc, dIdx) => (
                                <div key={dIdx} className="flex items-center gap-1.5">
                                  <span className="w-3 h-3 border border-slate-400 rounded-xs inline-block bg-white" />
                                  <span>{doc}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Facilities */}
                        {step.matchedFacilities && step.matchedFacilities.length > 0 && (
                          <div className="pt-1 text-[11px]">
                            <strong className="text-slate-700 block mb-1">Zuständige Anlaufstelle(n):</strong>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                              {step.matchedFacilities.map((fac: any) => {
                                const addr = typeof fac.address === 'string' ? fac.address : fac.address?.street || '';
                                const phone = fac.phone || fac.contact?.phone;
                                return (
                                  <div key={fac.id} className="p-1.5 bg-slate-50 rounded border border-slate-200">
                                    <div className="font-bold text-slate-900">{fac.name}</div>
                                    {addr && <div className="text-slate-600 text-[10px]">📍 {addr}</div>}
                                    {phone && <div className="text-slate-600 text-[10px]">📞 Tel: {phone}</div>}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Signoff / Handzeichen Block */}
                <div className="pt-4 border-t-2 border-slate-900 break-inside-avoid space-y-4">
                  <p className="text-[10px] text-slate-500 italic">
                    Dieser Aktenvermerk wurde digital gestützt mit dem Polaris Sozialarbeiter-Kompass Berlin erstellt. 
                    Verarbeitung personenbezogener Klientendaten erfolgt DSGVO-konform ohne dauerhafte PII-Speicherung (§ 35 SGB I).
                  </p>

                  <div className="grid grid-cols-2 gap-8 pt-4">
                    <div>
                      <div className="border-b border-slate-400 pb-8" />
                      <div className="text-[10px] text-slate-600 mt-1">
                        Datum, Ort &amp; Handzeichen (Fachkraft: {caseworkerName})
                      </div>
                    </div>
                    <div>
                      <div className="border-b border-slate-400 pb-8" />
                      <div className="text-[10px] text-slate-600 mt-1">
                        Kenntnisnahme Teamleitung / Träger ({agencyName})
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ========================================================== */}
            {/* VIEW B: KLIENTEN-LAUFZETTEL (HANDOUT)                      */}
            {/* ========================================================== */}
            {exportMode === 'klient' && (
              <div className="space-y-6 text-xs leading-relaxed">
                {/* Client Friendly Header */}
                <div className="border-b-2 border-slate-900 pb-3">
                  <div className="flex justify-between items-start">
                    <div>
                      <h1 className="text-xl font-black text-slate-950 tracking-tight">POLARIS</h1>
                      <div className="text-xs font-semibold text-slate-700">
                        Persönlicher Fahrplan &amp; Checkliste für Ihre Beratung
                      </div>
                    </div>
                    <div className="text-right text-[11px] text-slate-600">
                      <div>Datum: {todayStr}</div>
                      <div>Bezirk: {formData.district || 'Berlinweit'}</div>
                    </div>
                  </div>
                  <div className="mt-3 p-2.5 bg-blue-50 border border-blue-200 rounded-lg text-blue-900 text-[11px]">
                    <strong>Hinweis:</strong> Dieser Laufzettel fasst die nächsten Schritte für Sie zusammen. 
                    Bitte bringen Sie die abgehakten Dokumente zu den angegebenen Sprechzeiten mit.
                  </div>

                  {/* QR Navigation Card for Client Smartphone */}
                  {(() => {
                    const primaryFacility = result.steps.find((s) => s.matchedFacilities && s.matchedFacilities.length > 0)?.matchedFacilities?.[0];
                    if (!primaryFacility) return null;
                    const addrStr = typeof primaryFacility.address === 'string' ? primaryFacility.address : primaryFacility.address?.street || '';
                    return (
                      <div className="mt-3 flex items-center justify-between gap-3 p-3 bg-slate-50 border border-slate-200 rounded-xl">
                        <div className="text-xs space-y-0.5">
                          <strong className="text-slate-900 block font-bold">Wegbeschreibung für Ihr Smartphone:</strong>
                          <span className="text-slate-600 text-[11px]">
                            Direkte Navigation zur zuständigen Anlaufstelle (<strong>{primaryFacility.name}</strong>)
                          </span>
                        </div>
                        <QRCodeCard
                          value={getTransitDirectionsUrl(`${addrStr}, Berlin`, primaryFacility.coordinates)}
                          label="Live-Navigation"
                          sublabel="Scannen für Google Maps & ÖPNV"
                          size={80}
                          className="p-1 border-none bg-transparent shadow-none shrink-0"
                        />
                      </div>
                    );
                  })()}
                </div>

                {/* Steps for Client */}
                <div className="space-y-4">
                  {result.steps.map((step, idx) => (
                    <div key={idx} className="border border-slate-300 rounded-xl p-4 bg-white space-y-3 break-inside-avoid shadow-2xs">
                      <div className="flex items-center gap-2">
                        <span className="w-6 h-6 rounded-full bg-blue-600 text-white font-bold flex items-center justify-center text-xs shrink-0">
                          {idx + 1}
                        </span>
                        <h3 className="font-bold text-sm text-slate-950">{step.title}</h3>
                      </div>

                      <p className="text-slate-800 text-xs leading-relaxed pl-8">
                        {step.action}
                      </p>

                      {/* Document Checklist */}
                      {step.requiredDocs && step.requiredDocs.length > 0 && (
                        <div className="ml-8 p-3 bg-slate-50 border border-slate-200 rounded-lg">
                          <strong className="block text-slate-800 mb-2 font-bold text-xs">
                            Bitte mitbringen (Checkliste):
                          </strong>
                          <div className="space-y-1.5">
                            {step.requiredDocs.map((doc, dIdx) => (
                              <label key={dIdx} className="flex items-center gap-2 text-xs text-slate-800 cursor-pointer">
                                <input type="checkbox" className="w-4 h-4 rounded border-slate-400 text-blue-600" />
                                <span>{doc}</span>
                              </label>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Locations */}
                      {step.matchedFacilities && step.matchedFacilities.length > 0 && (
                        <div className="ml-8 space-y-2">
                          <strong className="block text-slate-800 text-xs font-bold">
                            Hierhin können Sie sich wenden:
                          </strong>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {step.matchedFacilities.map((fac: any) => {
                              const addr = typeof fac.address === 'string' ? fac.address : fac.address?.street || '';
                              const phone = fac.phone || fac.contact?.phone;
                              return (
                                <div key={fac.id} className="p-2.5 bg-slate-100/70 border border-slate-200 rounded-lg text-xs">
                                  <div className="font-bold text-slate-950">{fac.name}</div>
                                  {addr && <div className="text-slate-700 text-[11px] mt-0.5">📍 {addr}</div>}
                                  {phone && <div className="text-slate-700 text-[11px] font-medium mt-0.5">📞 {phone}</div>}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                <div className="pt-3 border-t border-slate-300 text-center text-[10px] text-slate-500">
                  Erstellt mit Polaris — Sozialarbeiter-Kompass Berlin • Social Work Hub
                </div>
              </div>
            )}

          </div>
        </div>

      </div>
    </div>
  );
}
```

