-- Add new activity_type enum values
ALTER TYPE activity_type ADD VALUE IF NOT EXISTS 'measurement';
ALTER TYPE activity_type ADD VALUE IF NOT EXISTS 'offer_preparation';
ALTER TYPE activity_type ADD VALUE IF NOT EXISTS 'follow_up';
ALTER TYPE activity_type ADD VALUE IF NOT EXISTS 'contract_preparation';
ALTER TYPE activity_type ADD VALUE IF NOT EXISTS 'invoice_issue';