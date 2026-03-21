'use client';

import { useEffect, useState, useCallback } from 'react';
import { getBrowserClient } from '@/utils/supabase/client';
import { RealtimeChannel } from '@supabase/supabase-js';

type RealtimeEvent = 'INSERT' | 'UPDATE' | 'DELETE' | '*';

interface UseRealtimeOptions {
  event?: RealtimeEvent;
  filter?: {
    column: string;
    value: string;
  };
}

/**
 * Hook for subscribing to real-time database changes
 */
export function useRealtimeSubscription<T extends { id: string }>(
  table: string,
  options: UseRealtimeOptions = {}
) {
  const [data, setData] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  
  const fetchInitial = useCallback(async () => {
    try {
      const supabase = getBrowserClient();
      let query = supabase.from(table).select('*');
      
      if (options.filter) {
        query = query.eq(options.filter.column, options.filter.value);
      }
      
      const { data: initialData, error: fetchError } = await query;
      
      if (fetchError) throw fetchError;
      setData(initialData || []);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Fetch failed'));
    }
  }, [table, options.filter?.column, options.filter?.value]);
  
  useEffect(() => {
    fetchInitial();
    
    const supabase = getBrowserClient();
    const channelName = `${table}:${options.filter?.value || 'all'}`;
    
    const channel = supabase
      .channel(channelName)
      .on('postgres_changes', {
        event: options.event || '*',
        schema: 'public',
        table,
        filter: options.filter 
          ? `${options.filter.column}=eq.${options.filter.value}` 
          : undefined,
      }, (payload) => {
        setData((prev) => {
          switch (payload.eventType) {
            case 'INSERT':
              if (prev.some(item => item.id === payload.new.id)) return prev;
              return [...prev, payload.new as T];
              
            case 'UPDATE':
              return prev.map(item =>
                item.id === payload.new.id ? (payload.new as T) : item
              );
              
            case 'DELETE':
              return prev.filter(item => item.id !== payload.old.id);
              
            default:
              return prev;
          }
        });
      })
      .subscribe();
    
    setLoading(false);
    
    return () => {
      supabase.removeChannel(channel);
    };
  }, [table, options.event, options.filter?.column, options.filter?.value]);
  
  return { data, loading, error, refetch: fetchInitial };
}
