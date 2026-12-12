import { useState } from 'react';

import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '@/features/auth/auth-context';
import { AppError } from '@/lib/app-error';
import { supabase } from '@/lib/supabase';
import { generateUuid } from '@/lib/uuid';

import { buildProgressPhotoPath, extensionFromAsset } from './progress-photo-path';

export const PROGRESS_PHOTOS_BUCKET = 'progress-photos';
// Long enough to cover one viewing session without a visible re-fetch, short
// enough that a copied/shared link goes stale quickly — this bucket is
// private, so a signed URL is the only way to view anything in it anyway.
const SIGNED_URL_TTL_SECONDS = 3600;

export interface ProgressPhoto {
  path: string;
  createdAt: string;
  signedUrl: string;
}

export interface PickedPhotoAsset {
  uri: string;
  mimeType?: string | null;
  fileName?: string | null;
}

async function listProgressPhotos(userId: string): Promise<ProgressPhoto[]> {
  const { data: objects, error } = await supabase.storage
    .from(PROGRESS_PHOTOS_BUCKET)
    .list(userId, { sortBy: { column: 'created_at', order: 'desc' } });
  if (error) {
    throw error;
  }
  if (!objects || objects.length === 0) {
    return [];
  }

  const paths = objects.map((object) => `${userId}/${object.name}`);
  const { data: signed, error: signError } = await supabase.storage
    .from(PROGRESS_PHOTOS_BUCKET)
    .createSignedUrls(paths, SIGNED_URL_TTL_SECONDS);
  if (signError) {
    throw signError;
  }

  return objects.map((object, index) => ({
    path: paths[index],
    createdAt: object.created_at ?? new Date().toISOString(),
    signedUrl: signed?.[index]?.signedUrl ?? '',
  }));
}

/**
 * Deliberately NOT a queued offline mutation (contrast with every other
 * *-mutations.ts in features/) — an upload needs a live round-trip with real
 * file bytes, there's nothing meaningful to show optimistically before the
 * server confirms it, and a long-lived pending mutation surviving an app
 * restart (see query-client.ts's shouldDehydrateMutation) would have no
 * mutationFn to resume with since this never calls setMutationDefaults. Same
 * local-pending-state shape as useCsvExport.
 */
export function useProgressPhotos() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const queryClient = useQueryClient();
  const queryKey = ['progress-photos', userId];

  const query = useQuery({
    queryKey,
    queryFn: () => listProgressPhotos(userId as string),
    enabled: !!userId,
  });

  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<AppError | null>(null);
  const [deletingPath, setDeletingPath] = useState<string | null>(null);

  async function upload(asset: PickedPhotoAsset): Promise<void> {
    if (!userId) {
      setUploadError(new AppError('errors.userNotFound'));
      return;
    }
    setUploadError(null);
    setIsUploading(true);
    try {
      const extension = extensionFromAsset(asset);
      const path = buildProgressPhotoPath(userId, generateUuid(), extension);
      const response = await fetch(asset.uri);
      const blob = await response.blob();
      const { error } = await supabase.storage
        .from(PROGRESS_PHOTOS_BUCKET)
        .upload(path, blob, { contentType: asset.mimeType ?? 'image/jpeg' });
      if (error) {
        throw error;
      }
      await queryClient.invalidateQueries({ queryKey });
      // Not logged: a Supabase storage error can carry this user's own file
      // path/metadata in its payload.
    } catch {
      setUploadError(new AppError('progress.photoUploadError'));
    } finally {
      setIsUploading(false);
    }
  }

  async function remove(path: string): Promise<void> {
    if (!userId) {
      return;
    }
    setDeletingPath(path);
    try {
      const { error } = await supabase.storage.from(PROGRESS_PHOTOS_BUCKET).remove([path]);
      if (error) {
        throw error;
      }
      await queryClient.invalidateQueries({ queryKey });
    } catch {
      setUploadError(new AppError('progress.photoDeleteError'));
    } finally {
      setDeletingPath(null);
    }
  }

  return {
    ...query,
    isUploading,
    uploadError,
    deletingPath,
    upload,
    remove,
  };
}
