import { useState, useCallback, useEffect } from 'react';
import { projectApi, taskApi } from '../services/api';

export function useSprint(authReady) {
  const [projects, setProjects] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!authReady) return;
    setLoading(true);
    try {
      const [p, t] = await Promise.all([projectApi.getAll(), taskApi.getAll()]);
      setProjects(Array.isArray(p) ? p : p.data || []);
      setTasks(Array.isArray(t) ? t : t.data || []);
    } catch (e) {
      console.error('Failed to load from backend:', e?.response?.data || e.message);
      setProjects([]);
      setTasks([]);
    } finally {
      setLoading(false);
    }
  }, [authReady]);

  // Load data automatically once auth is ready
  useEffect(() => {
    load();
  }, [load]);

  return { projects, tasks, loading, load, setTasks, setProjects };
}