import { FunctionsHttpError } from '@supabase/supabase-js';

export async function getEdgeFunctionErrorMessage(error: unknown): Promise<string | null> {
  if (error instanceof FunctionsHttpError) {
    try {
      const body = await error.context.json();
      if (typeof body?.error === 'string') {
        return body.error;
      }
    } catch {
      // тіло не JSON або вже прочитане — падаємо на null нижче
    }
  }
  if (error instanceof Error) {
    return error.message;
  }
  return null;
}
