-- Migration: add status tracking columns to applications table
ALTER TABLE applications ADD COLUMN date_checked TEXT DEFAULT '';
ALTER TABLE applications ADD COLUMN update_source TEXT DEFAULT '';
