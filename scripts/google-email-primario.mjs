// Torna o e-mail do Google o principal em quem já tem login com Google (ADR-0031).
//   node scripts/google-email-primario.mjs            # só simula
//   node scripts/google-email-primario.mjs --aplicar  # grava
// Usa NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY (do ambiente ou do .env).
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import { changeAccountEmail } from '../src/lib/account/changeEmail.js';

dotenv.config({ quiet: true });
const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key } = process.env;
if (!url || !key) {
  console.error('Defina NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY.');
  process.exit(1);
}
const apply = process.argv.includes('--aplicar');
const db = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });

const users = [];
for (let page = 1; ; page += 1) {
  const { data, error } = await db.auth.admin.listUsers({ page, perPage: 200 });
  if (error) throw error;
  users.push(...data.users);
  if (data.users.length < 200) break;
}

const taken = new Map(users.map((u) => [u.email?.toLowerCase(), u.id]));
const count = { alterar: 0, em_uso: 0, erro: 0 };
let semEmail = users.filter((u) => u.email?.endsWith('.vertice.invalid')).length;

console.log(`${apply ? 'APLICANDO' : 'SIMULAÇÃO'} em ${url} — ${users.length} contas\n`);
for (const { id } of users) {
  // A listagem pode não trazer as identidades; ler conta a conta.
  const { data, error } = await db.auth.admin.getUserById(id);
  if (error) throw error;
  const { user } = data;
  const google = user.identities?.find((i) => i.provider === 'google')?.identity_data;
  const email = google?.email_verified ? google.email?.toLowerCase() : null;
  if (!email || email === user.email?.toLowerCase()) continue;

  let result = taken.has(email) && taken.get(email) !== id ? 'em_uso' : 'alterar';
  if (apply && result === 'alterar') {
    const changed = await changeAccountEmail(db, user, email);
    result = changed === 'ok' ? 'alterar' : changed;
  }
  count[result] += 1;
  if (result === 'alterar' && user.email?.endsWith('.vertice.invalid')) semEmail -= 1;
  console.log(`${result.padEnd(7)} ${user.email} -> ${email}`);
}

console.log(`\n${apply ? 'Alteradas' : 'A alterar'}: ${count.alterar} | já em uso: ${count.em_uso} | erros: ${count.erro}`);
console.log(`Contas que ${apply ? 'continuam' : 'continuariam'} sem e-mail válido: ${semEmail}`);
