-- Add social photography features without replacing existing accounts or photo records.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS cover_url TEXT;

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_discipline_focus_check;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_discipline_focus_check
  CHECK (discipline_focus IN ('astrophotography', 'aviation', 'photography'));

ALTER TABLE public.photos
  DROP CONSTRAINT IF EXISTS photos_discipline_check;

ALTER TABLE public.photos
  ADD CONSTRAINT photos_discipline_check
  CHECK (discipline IN ('astrophotography', 'aviation', 'photography'));

ALTER TABLE public.photos
  ADD COLUMN IF NOT EXISTS category TEXT;

CREATE TABLE IF NOT EXISTS public.photo_likes (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  photo_id UUID NOT NULL REFERENCES public.photos(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  PRIMARY KEY (user_id, photo_id)
);

CREATE INDEX IF NOT EXISTS idx_photo_likes_photo_id ON public.photo_likes(photo_id);

CREATE TABLE IF NOT EXISTS public.comments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  photo_id UUID NOT NULL REFERENCES public.photos(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  parent_id UUID REFERENCES public.comments(id) ON DELETE CASCADE,
  content TEXT NOT NULL CHECK (char_length(content) BETWEEN 1 AND 2000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_comments_photo_created ON public.comments(photo_id, created_at);

CREATE TABLE IF NOT EXISTS public.friend_requests (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  sender_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  receiver_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'accepted', 'rejected', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  CHECK (sender_id <> receiver_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_friend_requests_one_pending_pair
  ON public.friend_requests (LEAST(sender_id, receiver_id), GREATEST(sender_id, receiver_id))
  WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_friend_requests_receiver_status
  ON public.friend_requests(receiver_id, status);
CREATE INDEX IF NOT EXISTS idx_friend_requests_sender_status
  ON public.friend_requests(sender_id, status);

CREATE TABLE IF NOT EXISTS public.conversations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.conversation_members (
  conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  last_read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  PRIMARY KEY (conversation_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_conversation_members_user ON public.conversation_members(user_id);

CREATE TABLE IF NOT EXISTS public.messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content TEXT NOT NULL CHECK (char_length(content) BETWEEN 1 AND 4000),
  attachment_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  read_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_messages_conversation_created
  ON public.messages(conversation_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  recipient_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  actor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  type TEXT NOT NULL
    CHECK (type IN ('like', 'comment', 'friend_request', 'friend_accepted', 'message')),
  reference_id UUID,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_notifications_recipient_created
  ON public.notifications(recipient_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.is_conversation_member(target_conversation UUID)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.conversation_members
    WHERE conversation_id = target_conversation
      AND user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.start_conversation(other_user UUID)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  conversation UUID;
BEGIN
  IF auth.uid() IS NULL OR other_user IS NULL OR auth.uid() = other_user THEN
    RAISE EXCEPTION 'A conversation requires two different authenticated users.';
  END IF;

  SELECT mine.conversation_id INTO conversation
  FROM public.conversation_members AS mine
  JOIN public.conversation_members AS theirs
    ON theirs.conversation_id = mine.conversation_id
  WHERE mine.user_id = auth.uid()
    AND theirs.user_id = other_user
    AND (
      SELECT count(*)
      FROM public.conversation_members AS members
      WHERE members.conversation_id = mine.conversation_id
    ) = 2
  LIMIT 1;

  IF conversation IS NOT NULL THEN
    RETURN conversation;
  END IF;

  INSERT INTO public.conversations DEFAULT VALUES RETURNING id INTO conversation;
  INSERT INTO public.conversation_members (conversation_id, user_id)
  VALUES (conversation, auth.uid()), (conversation, other_user);
  RETURN conversation;
END;
$$;

REVOKE ALL ON FUNCTION public.start_conversation(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.start_conversation(UUID) TO authenticated;

ALTER TABLE public.photo_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.friend_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Likes are public" ON public.photo_likes;
CREATE POLICY "Likes are public" ON public.photo_likes
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.photos
      WHERE photos.id = photo_likes.photo_id
        AND (photos.status = 'published' OR photos.user_id = auth.uid())
    )
  );
DROP POLICY IF EXISTS "Users manage own likes" ON public.photo_likes;
CREATE POLICY "Users manage own likes" ON public.photo_likes
  FOR INSERT WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.photos
      WHERE photos.id = photo_likes.photo_id
        AND photos.status = 'published'
    )
  );
DROP POLICY IF EXISTS "Users remove own likes" ON public.photo_likes;
CREATE POLICY "Users remove own likes" ON public.photo_likes
  FOR DELETE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Comments on published photos are public" ON public.comments;
CREATE POLICY "Comments on published photos are public" ON public.comments
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.photos
      WHERE photos.id = comments.photo_id
        AND (photos.status = 'published' OR photos.user_id = auth.uid())
    )
  );
DROP POLICY IF EXISTS "Authenticated users comment on published photos" ON public.comments;
CREATE POLICY "Authenticated users comment on published photos" ON public.comments
  FOR INSERT WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.photos
      WHERE photos.id = comments.photo_id
        AND photos.status = 'published'
    )
  );
DROP POLICY IF EXISTS "Users update own comments" ON public.comments;
CREATE POLICY "Users update own comments" ON public.comments
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users delete own comments" ON public.comments;
CREATE POLICY "Users delete own comments" ON public.comments
  FOR DELETE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users view their friend requests" ON public.friend_requests;
CREATE POLICY "Users view their friend requests" ON public.friend_requests
  FOR SELECT USING (auth.uid() IN (sender_id, receiver_id));
DROP POLICY IF EXISTS "Users send friend requests" ON public.friend_requests;
CREATE POLICY "Users send friend requests" ON public.friend_requests
  FOR INSERT WITH CHECK (
    auth.uid() = sender_id
    AND sender_id <> receiver_id
    AND status = 'pending'
  );
DROP POLICY IF EXISTS "Participants update friend requests" ON public.friend_requests;
CREATE POLICY "Participants update friend requests" ON public.friend_requests
  FOR UPDATE USING (
    status = 'pending'
    AND auth.uid() IN (sender_id, receiver_id)
  )
  WITH CHECK (
    (auth.uid() = receiver_id AND status IN ('accepted', 'rejected'))
    OR (auth.uid() = sender_id AND status = 'cancelled')
  );
DROP POLICY IF EXISTS "Participants delete friend requests" ON public.friend_requests;
CREATE POLICY "Participants delete friend requests" ON public.friend_requests
  FOR DELETE USING (auth.uid() IN (sender_id, receiver_id));

DROP POLICY IF EXISTS "Members view conversations" ON public.conversations;
CREATE POLICY "Members view conversations" ON public.conversations
  FOR SELECT USING (public.is_conversation_member(id));

DROP POLICY IF EXISTS "Members view conversation members" ON public.conversation_members;
CREATE POLICY "Members view conversation members" ON public.conversation_members
  FOR SELECT USING (public.is_conversation_member(conversation_id));
DROP POLICY IF EXISTS "Users join conversations as themselves" ON public.conversation_members;
DROP POLICY IF EXISTS "Users update their read position" ON public.conversation_members;

DROP POLICY IF EXISTS "Members view conversation messages" ON public.messages;
CREATE POLICY "Members view conversation messages" ON public.messages
  FOR SELECT USING (public.is_conversation_member(conversation_id));
DROP POLICY IF EXISTS "Members send conversation messages" ON public.messages;
CREATE POLICY "Members send conversation messages" ON public.messages
  FOR INSERT WITH CHECK (
    auth.uid() = sender_id
    AND public.is_conversation_member(conversation_id)
  );
DROP POLICY IF EXISTS "Members update message read state" ON public.messages;

DROP POLICY IF EXISTS "Users view own notifications" ON public.notifications;
CREATE POLICY "Users view own notifications" ON public.notifications
  FOR SELECT USING (auth.uid() = recipient_id);
DROP POLICY IF EXISTS "Users update own notifications" ON public.notifications;
CREATE POLICY "Users update own notifications" ON public.notifications
  FOR UPDATE USING (auth.uid() = recipient_id)
  WITH CHECK (auth.uid() = recipient_id);

CREATE OR REPLACE FUNCTION public.prevent_friend_request_tampering()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF OLD.sender_id <> NEW.sender_id OR OLD.receiver_id <> NEW.receiver_id THEN
    RAISE EXCEPTION 'Friend request participants cannot be changed.';
  END IF;
  IF OLD.status <> 'pending'
     OR NOT (
       (auth.uid() = OLD.receiver_id AND NEW.status IN ('accepted', 'rejected'))
       OR (auth.uid() = OLD.sender_id AND NEW.status = 'cancelled')
     ) THEN
    RAISE EXCEPTION 'Invalid friend request status transition.';
  END IF;
  NEW.updated_at := timezone('utc'::text, now());
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_friend_request_updates ON public.friend_requests;
CREATE TRIGGER protect_friend_request_updates
  BEFORE UPDATE ON public.friend_requests
  FOR EACH ROW EXECUTE FUNCTION public.prevent_friend_request_tampering();

CREATE OR REPLACE FUNCTION public.create_social_notification()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  owner_id UUID;
BEGIN
  IF TG_TABLE_NAME = 'photo_likes' THEN
    SELECT user_id INTO owner_id FROM public.photos WHERE id = NEW.photo_id;
    IF owner_id IS NOT NULL AND owner_id <> NEW.user_id THEN
      INSERT INTO public.notifications (recipient_id, actor_id, type, reference_id)
      VALUES (owner_id, NEW.user_id, 'like', NEW.photo_id);
    END IF;
  ELSIF TG_TABLE_NAME = 'comments' THEN
    SELECT user_id INTO owner_id FROM public.photos WHERE id = NEW.photo_id;
    IF owner_id IS NOT NULL AND owner_id <> NEW.user_id THEN
      INSERT INTO public.notifications (recipient_id, actor_id, type, reference_id)
      VALUES (owner_id, NEW.user_id, 'comment', NEW.photo_id);
    END IF;
  ELSIF TG_TABLE_NAME = 'friend_requests' AND TG_OP = 'INSERT' THEN
    INSERT INTO public.notifications (recipient_id, actor_id, type, reference_id)
    VALUES (NEW.receiver_id, NEW.sender_id, 'friend_request', NEW.id);
  ELSIF TG_TABLE_NAME = 'friend_requests' AND TG_OP = 'UPDATE' AND NEW.status = 'accepted' THEN
    INSERT INTO public.notifications (recipient_id, actor_id, type, reference_id)
    VALUES (NEW.sender_id, NEW.receiver_id, 'friend_accepted', NEW.id);
  ELSIF TG_TABLE_NAME = 'messages' THEN
    INSERT INTO public.notifications (recipient_id, actor_id, type, reference_id)
    SELECT member.user_id, NEW.sender_id, 'message', NEW.conversation_id
    FROM public.conversation_members AS member
    WHERE member.conversation_id = NEW.conversation_id
      AND member.user_id <> NEW.sender_id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS notify_social_like ON public.photo_likes;
CREATE TRIGGER notify_social_like AFTER INSERT ON public.photo_likes
  FOR EACH ROW EXECUTE FUNCTION public.create_social_notification();
DROP TRIGGER IF EXISTS notify_social_comment ON public.comments;
CREATE TRIGGER notify_social_comment AFTER INSERT ON public.comments
  FOR EACH ROW EXECUTE FUNCTION public.create_social_notification();
DROP TRIGGER IF EXISTS notify_social_friend_request ON public.friend_requests;
CREATE TRIGGER notify_social_friend_request AFTER INSERT OR UPDATE ON public.friend_requests
  FOR EACH ROW EXECUTE FUNCTION public.create_social_notification();
DROP TRIGGER IF EXISTS notify_social_message ON public.messages;
CREATE TRIGGER notify_social_message AFTER INSERT ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.create_social_notification();
