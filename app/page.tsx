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
import { useAuth } from '@/lib/AuthContext';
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
  const { user } = useAuth();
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
      if (code && code.trim()) {
        const normalized = code.trim().toUpperCase();
        try {
          localStorage.setItem('polaris_pending_join_code', normalized);
        } catch {
          // ignore storage errors
        }
        setJoinCode(normalized);
        setIsDeepLinkJoinOpen(true);
      }
    }
  }, []);

  useEffect(() => {
    if (!user || typeof window === 'undefined') return;
    try {
      const pending = localStorage.getItem('polaris_pending_join_code');
      if (pending && pending.trim()) {
        setJoinCode(pending.trim().toUpperCase());
        setIsDeepLinkJoinOpen(true);
      }
    } catch {
      // ignore storage errors
    }
  }, [user]);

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
        {/* Mobile View Switcher (feste Tab-Leiste oberhalb der FilterBar) */}
        <div className="lg:hidden bg-white border-b border-slate-200 px-3 py-2 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMobileTab('list')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              mobileTab === 'list'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:text-slate-900'
            }`}
          >
            <List className="w-3.5 h-3.5" />
            <span>Liste ({filteredFacilities.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('map')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              mobileTab === 'map'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:text-slate-900'
            }`}
          >
            <MapIcon className="w-3.5 h-3.5" />
            <span>Karte</span>
          </button>
        </div>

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