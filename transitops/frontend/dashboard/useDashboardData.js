'use client';

import { useCallback, useEffect, useState } from 'react';
import { useApi } from '@/frontend/contexts/AuthContext';

const DEFAULT_FILTERS = {
  vehicleType: '',
  vehicleStatus: '',
  region: '',
};

export function useDashboardData() {
  const { apiFetch } = useApi();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);

  const fetchDashboard = useCallback(async (activeFilters) => {
    setLoading(true);

    try {
      const params = new URLSearchParams();
      Object.entries(activeFilters).forEach(([key, value]) => {
        if (value) params.set(key, value);
      });

      const res = await apiFetch(`/api/dashboard?${params.toString()}`);
      const json = await res.json();
      setData(json);
    } catch (error) {
      console.error(error);
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    fetchDashboard(filters);
  }, [fetchDashboard, filters]);

  return {
    data,
    loading,
    filters,
    setFilters,
  };
}
