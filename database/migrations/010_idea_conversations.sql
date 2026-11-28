CREATE TABLE idea_conversations (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  updated BIGINT NOT NULL,
  version INTEGER NOT NULL DEFAULT 0,
  pending_id TEXT,
  pending_until BIGINT,
  deleted BIGINT
);
CREATE INDEX idea_conversations_account ON idea_conversations(account_id, updated DESC, id)
  WHERE deleted IS NULL AND version > 0;

CREATE TABLE idea_turns (
  conversation_id TEXT NOT NULL REFERENCES idea_conversations(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  request_id TEXT NOT NULL,
  message TEXT,
  reply TEXT NOT NULL,
  PRIMARY KEY (conversation_id, position),
  UNIQUE (conversation_id, request_id)
);
