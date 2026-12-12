-- Private bucket; 5 MB per file and image types only (the app uploads JPEG
-- from the picker, but PNG/WebP/HEIC are accepted from other sources).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'progress-photos',
  'progress-photos',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
);

-- Objects are stored as "<user id>/<photo id>.<ext>" — the folder name IS the
-- owning user's id, so every policy below checks that one path segment
-- instead of needing a separate metadata table. (RLS on storage.objects is
-- already enabled by Supabase and the table is owned by supabase_storage_admin,
-- so no ALTER TABLE here — it would fail with "must be owner of table".)
create policy "Users can view own progress photos" on storage.objects
  for select using (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "Users can upload own progress photos" on storage.objects
  for insert with check (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "Users can delete own progress photos" on storage.objects
  for delete using (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = auth.uid()::text);
