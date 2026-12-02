-- Migration V4: Add dark_logo_url to branding_configs
ALTER TABLE branding_configs 
ADD COLUMN IF NOT EXISTS dark_logo_url TEXT DEFAULT 'https://fha.gov.ng/themes/fha/assets/images/fha-logo.png';

UPDATE branding_configs
SET 
  logo_url = COALESCE(logo_url, 'https://fha.gov.ng/themes/fha/assets/images/fha-logo.png'),
  dark_logo_url = COALESCE(dark_logo_url, 'https://fha.gov.ng/themes/fha/assets/images/fha-logo.png'),
  footer_text = '© 2026 Federal Housing Authority of Nigeria. All Rights Reserved.'
WHERE id = 'default-branding';
