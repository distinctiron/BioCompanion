-- Where a Conversation was asked from, for the Student's own pages: the page's kind and the titles as the Teacher wrote them,
-- apart from page_label, the English line written for the model. Safe to run again.
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS page_kind text;
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS page_title text;
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS page_subject text;
