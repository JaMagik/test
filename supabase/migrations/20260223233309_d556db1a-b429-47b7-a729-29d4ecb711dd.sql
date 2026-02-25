-- Fix voicemail to trigger follow-up prompt
UPDATE activity_outcome_definitions
SET needs_follow_up = true
WHERE activity_type = 'call' AND outcome_key = 'voicemail';