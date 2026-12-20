-- The Subject a Conversation was asked from, by id, so Question trends finds a Subject's Questions even after it is
-- renamed. Earlier Conversations take the id of the Subject whose title they hold. Safe to run again.
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS page_subject_id uuid;
UPDATE conversations c SET page_subject_id = s.id FROM subjects s WHERE c.page_subject_id IS NULL AND c.page_subject = s.title;
