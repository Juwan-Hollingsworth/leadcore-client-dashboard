/**
 * DataContext - Application Data Layer
 *
 * This context provides centralized state management for the application.
 * Fetches data from Supabase, with mock data as fallback.
 * Subscribes to Realtime changes on leads and transcripts.
 */

import { createContext, useContext, useState, useCallback, useEffect, useRef, type ReactNode } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import type { Lead, Transcript, DashboardMetrics, BusinessSettings } from '../types';
import { mockLeads, mockTranscripts, mockMetrics, mockSettings } from '../data/mockData';
import { supabase } from '../services/supabaseClient';
import { errorLogger } from '../services/errorLogger';

// The seeded test client ID
const TEST_CLIENT_ID = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890';

interface DataContextValue {
  leads: Lead[];
  metrics: DashboardMetrics;
  settings: BusinessSettings;
  isLoading: boolean;
  error: string | null;
  getTranscripts: (leadId: string) => Transcript[];
  updateSettings: (settings: Partial<BusinessSettings>) => void;
  refreshData: () => Promise<void>;
}

const DataContext = createContext<DataContextValue | null>(null);

function computeMetrics(leads: Lead[]): DashboardMetrics {
  const totalLeads = leads.length;
  const appointmentsBooked = leads.filter(l => l.status === 'Booked').length;
  const escalationsRequired = leads.filter(l => l.status === 'Escalated').length;
  const conversionRate = totalLeads > 0 ? Math.round((appointmentsBooked / totalLeads) * 1000) / 10 : 0;
  return { totalLeads, appointmentsBooked, escalationsRequired, conversionRate };
}

export function DataProvider({ children }: { children: ReactNode }) {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [transcripts, setTranscripts] = useState<Record<string, Transcript[]>>({});
  const [metrics, setMetrics] = useState<DashboardMetrics>(mockMetrics);
  const [settings, setSettings] = useState<BusinessSettings>(mockSettings);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);

  const fetchLeads = useCallback(async (): Promise<Lead[]> => {
    const { data, error } = await supabase
      .from('leads')
      .select('*')
      .eq('client_id', TEST_CLIENT_ID)
      .order('last_interaction', { ascending: false });

    if (error) throw error;
    return data || [];
  }, []);

  const fetchTranscripts = useCallback(async (): Promise<Record<string, Transcript[]>> => {
    const { data, error } = await supabase
      .from('transcripts')
      .select('*')
      .eq('client_id', TEST_CLIENT_ID)
      .order('created_at', { ascending: true });

    if (error) throw error;

    // Group by lead_id
    const grouped: Record<string, Transcript[]> = {};
    for (const t of data || []) {
      if (!grouped[t.lead_id]) grouped[t.lead_id] = [];
      grouped[t.lead_id].push(t);
    }
    return grouped;
  }, []);

  const fetchSettings = useCallback(async (): Promise<BusinessSettings | null> => {
    const { data, error } = await supabase
      .from('clients')
      .select('settings')
      .eq('id', TEST_CLIENT_ID)
      .single();

    if (error || !data?.settings) return null;

    const s = data.settings as Record<string, unknown>;
    return {
      companyName: (s.companyName as string) || mockSettings.companyName,
      bookingLink: (s.bookingLink as string) || mockSettings.bookingLink,
      businessHours: (s.businessHours as BusinessSettings['businessHours']) || mockSettings.businessHours,
      escalationEmail: (s.escalationEmail as string) || mockSettings.escalationEmail,
    };
  }, []);

  const getTranscripts = useCallback((leadId: string): Transcript[] => {
    return transcripts[leadId] || [];
  }, [transcripts]);

  const updateSettings = useCallback((newSettings: Partial<BusinessSettings>) => {
    try {
      setSettings(prev => ({ ...prev, ...newSettings }));
    } catch (err) {
      errorLogger.logError({
        type: 'settings_update_error',
        message: err instanceof Error ? err.message : 'Failed to update settings',
        timestamp: new Date().toISOString(),
        url: window.location.href,
      });
    }
  }, []);

  const refreshData = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const [leadsData, transcriptsData, settingsData] = await Promise.all([
        fetchLeads(),
        fetchTranscripts(),
        fetchSettings(),
      ]);

      setLeads(leadsData);
      setTranscripts(transcriptsData);
      setMetrics(computeMetrics(leadsData));
      if (settingsData) setSettings(settingsData);

      console.log(`Loaded ${leadsData.length} leads from Supabase`);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to fetch data';
      console.warn('Supabase fetch failed, falling back to mock data:', errorMessage);

      setLeads(mockLeads);
      setTranscripts(mockTranscripts);
      setMetrics(mockMetrics);
      setSettings(mockSettings);
      setError(null);

      errorLogger.logError({
        type: 'data_fetch_error',
        message: errorMessage,
        timestamp: new Date().toISOString(),
        url: window.location.href,
      });
    } finally {
      setIsLoading(false);
    }
  }, [fetchLeads, fetchTranscripts, fetchSettings]);

  // ── Realtime subscriptions ────────────────────────────────────────
  useEffect(() => {
    // Initial fetch
    refreshData();

    const channel = supabase
      .channel('dashboard-realtime')
      // Listen for lead changes (INSERT + UPDATE)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'leads',
          filter: `client_id=eq.${TEST_CLIENT_ID}`,
        },
        (payload) => {
          console.log('Realtime lead event:', payload.eventType);

          if (payload.eventType === 'INSERT') {
            const newLead = payload.new as Lead;
            setLeads(prev => {
              const updated = [newLead, ...prev];
              setMetrics(computeMetrics(updated));
              return updated;
            });
          }

          if (payload.eventType === 'UPDATE') {
            const updatedLead = payload.new as Lead;
            setLeads(prev => {
              const updated = prev.map(l => l.id === updatedLead.id ? updatedLead : l);
              setMetrics(computeMetrics(updated));
              return updated;
            });
          }
        }
      )
      // Listen for new transcripts (INSERT only)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'transcripts',
          filter: `client_id=eq.${TEST_CLIENT_ID}`,
        },
        (payload) => {
          const newTranscript = payload.new as Transcript;
          console.log('Realtime transcript:', newTranscript.sender, newTranscript.message.slice(0, 50));

          setTranscripts(prev => {
            const leadId = newTranscript.lead_id;
            const existing = prev[leadId] || [];
            return { ...prev, [leadId]: [...existing, newTranscript] };
          });
        }
      )
      .subscribe((status) => {
        console.log('Realtime subscription status:', status);
      });

    channelRef.current = channel;

    // Cleanup on unmount
    return () => {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
      }
    };
  }, [refreshData]);

  return (
    <DataContext.Provider
      value={{
        leads,
        metrics,
        settings,
        isLoading,
        error,
        getTranscripts,
        updateSettings,
        refreshData,
      }}
    >
      {children}
    </DataContext.Provider>
  );
}

export function useData(): DataContextValue {
  const context = useContext(DataContext);

  if (!context) {
    throw new Error(
      'useData must be used within a DataProvider. ' +
      'Make sure your component is wrapped in <DataProvider>.'
    );
  }

  return context;
}
