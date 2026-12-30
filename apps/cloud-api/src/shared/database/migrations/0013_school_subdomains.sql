CREATE UNIQUE INDEX IF NOT EXISTS idx_schools_enabled_subdomain
  ON schools ((settings->>'subdomain'))
  WHERE settings->>'subdomain_enabled' = 'true'
    AND settings->>'subdomain' IS NOT NULL;
