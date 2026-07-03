-- Cyllog: Row Level Security (KVKK / çok kiracılı izolasyon)
-- Supabase Dashboard > SQL Editor'da bir kez çalıştırın.
-- Service role ile çalışan seed scriptleri bu politikaları bypass eder.

-- ─── projects ───────────────────────────────────────────────────────────────

ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "projects_select_own" ON public.projects;
DROP POLICY IF EXISTS "projects_insert_own" ON public.projects;
DROP POLICY IF EXISTS "projects_update_own" ON public.projects;
DROP POLICY IF EXISTS "projects_delete_own" ON public.projects;

CREATE POLICY "projects_select_own"
  ON public.projects FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "projects_insert_own"
  ON public.projects FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "projects_update_own"
  ON public.projects FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "projects_delete_own"
  ON public.projects FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- ─── daily_logs ───────────────────────────────────────────────────────────

ALTER TABLE public.daily_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "daily_logs_select_own" ON public.daily_logs;
DROP POLICY IF EXISTS "daily_logs_insert_own" ON public.daily_logs;
DROP POLICY IF EXISTS "daily_logs_update_own" ON public.daily_logs;
DROP POLICY IF EXISTS "daily_logs_delete_own" ON public.daily_logs;

CREATE POLICY "daily_logs_select_own"
  ON public.daily_logs FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "daily_logs_insert_own"
  ON public.daily_logs FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "daily_logs_update_own"
  ON public.daily_logs FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "daily_logs_delete_own"
  ON public.daily_logs FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- ─── storage: cyllog-media ─────────────────────────────────────────────────
-- Yeni dosya yolu: {user_id}/{project_id}/...
-- Eski yol (project_id/...) proje sahipliği ile doğrulanır.

DROP POLICY IF EXISTS "cyllog_media_select_own" ON storage.objects;
DROP POLICY IF EXISTS "cyllog_media_insert_own" ON storage.objects;
DROP POLICY IF EXISTS "cyllog_media_update_own" ON storage.objects;
DROP POLICY IF EXISTS "cyllog_media_delete_own" ON storage.objects;

CREATE POLICY "cyllog_media_select_own"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'cyllog-media'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR EXISTS (
        SELECT 1 FROM public.projects p
        WHERE p.id::text = (storage.foldername(name))[1]
          AND p.user_id = auth.uid()
      )
    )
  );

CREATE POLICY "cyllog_media_insert_own"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'cyllog-media'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "cyllog_media_update_own"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'cyllog-media'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "cyllog_media_delete_own"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'cyllog-media'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR EXISTS (
        SELECT 1 FROM public.projects p
        WHERE p.id::text = (storage.foldername(name))[1]
          AND p.user_id = auth.uid()
      )
    )
  );
