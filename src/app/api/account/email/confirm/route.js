import { NextResponse } from 'next/server';
import { getSupabaseUser } from '@/lib/supabaseServerClient';
import { createSupabaseAdminClient } from '@/lib/supabaseAdminClient';
import { getAppBaseUrl } from '@/lib/appUrl';
import { readEmailToken } from '@/lib/account/emailToken';
import { changeAccountEmail } from '@/lib/account/changeEmail';

export async function GET(request) {
  const baseUrl = getAppBaseUrl();
  const back = (result) => NextResponse.redirect(new URL(`/perfil?tab=geral&email=${result}`, baseUrl));

  const { user } = await getSupabaseUser();
  if (!user) return NextResponse.redirect(new URL('/login', baseUrl));

  const token = new URL(request.url).searchParams.get('token');
  const data = readEmailToken(token, process.env.SUPABASE_SERVICE_ROLE_KEY);
  // `from` torna o link de uso único: depois da troca ele não confere mais.
  if (!data || data.userId !== user.id || data.from !== user.email) return back('invalido');

  return back(await changeAccountEmail(createSupabaseAdminClient(), user, data.to));
}
