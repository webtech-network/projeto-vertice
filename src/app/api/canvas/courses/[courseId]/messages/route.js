import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/roles/guard';
import { parseAudience, resolveRecipients, selectStudentsBySubmission } from '@/lib/messagesRules';
import { applyTemplateVariables, firstName, runLimited } from '@/lib/messageInsights';
import {
  listSubmissions,
  listCourseStudents,
  listCourseRecipients,
  createConversation,
  listConversations,
} from '@/lib/canvasClient';

const CONVERSATIONS_ERROR =
  'Não foi possível carregar as mensagens deste curso. Se o problema persistir, verifique se a Developer Key do Canvas usada por este app tem o escopo de Conversas (Conversations API) habilitado.';

// Backs CourseWorkspaceTabs.jsx's "Mensagens" tab — same
// listConversations(filter: [`course_${courseId}`]) call the old
// mensagens/page.jsx Server Component made, just client-fetchable now. A 401
// here almost always means the Developer Key doesn't have the Conversations
// API scope enabled — caught locally as `loadError` instead of a thrown 502,
// so the tab can show every other course's assignments/students/notes fine
// even when this one call fails.
export async function GET(request, { params }) {
  const { courseId } = await params;
  if (!/^\d+$/.test(String(courseId ?? ''))) {
    return NextResponse.json({ error: 'Curso inválido.' }, { status: 400 });
  }
  const { canvas, error } = await requireRole(request, { action: 'viewMessages', courseId });
  if (error) return error;

  try {
    const conversations = await listConversations(canvas.client, { filter: [`course_${courseId}`] });
    return NextResponse.json({ conversations, loadError: null });
  } catch {
    return NextResponse.json({ conversations: [], loadError: CONVERSATIONS_ERROR });
  }
}

// Canvas requires group_conversation:true once recipients exceeds 100 — but
// this route always sends individual private copies (group_conversation:
// false, see canvasClient.createConversation), so a course with more
// students than that needs several create-conversation calls instead of
// one.
const RECIPIENTS_PER_BATCH = 100;
// Mensagem com {aluno}: uma conversa por destinatário, algumas por vez.
const PERSONALIZED_CONCURRENCY = 5;
const PERSONAL_VARIABLE = /\{aluno\}/;

// Logs only the Canvas status and response body — never the axios error
// object itself, which can carry request headers.
function logCanvasError(step, error) {
  console.error(`[messages] ${step} falhou:`, error?.response?.status, JSON.stringify(error?.response?.data) ?? error?.message);
}

function chunk(array, size) {
  const chunks = [];
  for (let i = 0; i < array.length; i += size) {
    chunks.push(array.slice(i, i + size));
  }
  return chunks;
}

// Backs the "Nova mensagem" compose form on the per-course messages screen —
// sends one private copy of the message to each active student in the
// course.
export async function POST(request, { params }) {
  const { courseId } = await params;
  if (!/^\d+$/.test(String(courseId ?? ''))) {
    return NextResponse.json({ error: 'Curso inválido.' }, { status: 400 });
  }
  const requestBody = await request.json().catch(() => null);
  const { subject, body, recipients: requestedRecipients, audience: requestedAudience } = requestBody || {};

  // Dois caminhos: com `recipients` (envio escolhido — qualquer papel com
  // sendMessages neste curso, ex. aluno; os ids são validados contra o Canvas
  // abaixo) ou sem (envio em massa a todos os alunos — só professor/tutor).
  const { canvas, error } = await requireRole(
    request,
    requestedRecipients !== undefined
      ? { action: 'sendMessages', courseId }
      : { action: 'sendMessages', allow: ['teacher', 'ta'], courseId },
  );
  if (error) return error;

  // Validação do corpo só depois da guarda: quem não pode enviar recebe 401/403.
  const parsedAudience = parseAudience(requestedAudience);
  if (!parsedAudience.ok) return NextResponse.json({ error: parsedAudience.error }, { status: 400 });
  if (parsedAudience.audience && requestedRecipients !== undefined) {
    return NextResponse.json({ error: 'Use destinatários ou recorte, não os dois.' }, { status: 400 });
  }

  if (!body || typeof body !== 'string' || !body.trim()) {
    return NextResponse.json({ error: 'O corpo da mensagem é obrigatório.' }, { status: 400 });
  }
  if (subject != null && typeof subject !== 'string') {
    return NextResponse.json({ error: 'Assunto inválido.' }, { status: 400 });
  }

  const client = canvas.client;

  let recipientIds;
  const nameById = new Map();
  if (requestedRecipients !== undefined) {
    // Nunca confia no cliente: cada id precisa estar entre os destinatários que
    // o Canvas permite a este usuário neste curso.
    if (!Array.isArray(requestedRecipients) || requestedRecipients.length === 0) {
      return NextResponse.json({ error: 'Escolha ao menos um destinatário.' }, { status: 400 });
    }
    const [teachersRes, studentsRes] = await Promise.allSettled([
      listCourseRecipients(client, courseId, 'teachers'),
      listCourseRecipients(client, courseId, 'students'),
    ]);
    if (teachersRes.status === 'rejected' && studentsRes.status === 'rejected') {
      logCanvasError('listCourseRecipients', teachersRes.reason || studentsRes.reason);
      return NextResponse.json({ error: 'Falha ao validar os destinatários do curso.' }, { status: 502 });
    }
    const teachers = teachersRes.status === 'fulfilled' ? teachersRes.value : [];
    const students = studentsRes.status === 'fulfilled' ? studentsRes.value : [];
    for (const u of [...teachers, ...students]) nameById.set(String(u.id), u.name);
    const allowedIds = new Set([...teachers, ...students].map((u) => String(u.id)));
    const resolved = resolveRecipients(requestedRecipients, allowedIds);
    if (!resolved.ok) return NextResponse.json({ error: resolved.error }, { status: resolved.status });
    recipientIds = resolved.ids;
  } else {
    let students;
    try {
      students = await listCourseStudents(client, courseId, { states: ['active'] });
    } catch (error) {
      logCanvasError('listCourseStudents', error);
      return NextResponse.json({ error: 'Falha ao carregar os alunos do curso.' }, { status: 502 });
    }

    if (students.length === 0) {
      return NextResponse.json({ error: 'Nenhum aluno ativo encontrado neste curso.' }, { status: 400 });
    }
    // Recorte (quem não entregou / nota abaixo): resolvido aqui, nunca pelo cliente.
    if (parsedAudience.audience) {
      let submissions;
      try {
        submissions = await listSubmissions(client, courseId, parsedAudience.audience.assignmentId);
      } catch (error) {
        logCanvasError('listSubmissions', error);
        return NextResponse.json({ error: 'Falha ao carregar as entregas da atividade.' }, { status: 502 });
      }
      students = selectStudentsBySubmission(students, submissions, parsedAudience.audience);
      if (students.length === 0) {
        return NextResponse.json({ error: 'Nenhum aluno nessa situação.' }, { status: 400 });
      }
    }
    for (const st of students) nameById.set(String(st.id), st.name);
    recipientIds = students.map((s) => String(s.id));
  }

  // {aluno} no texto: uma conversa por destinatário, com o primeiro nome dele.
  if (PERSONAL_VARIABLE.test(body) || PERSONAL_VARIABLE.test(subject || '')) {
    let sent = 0;
    const failed = await runLimited(recipientIds, PERSONALIZED_CONCURRENCY, async (id) => {
      const vars = { aluno: firstName(nameById.get(id)) || 'aluno(a)' };
      try {
        await createConversation(client, {
          recipients: [id],
          subject: applyTemplateVariables(subject?.trim() || '', vars) || undefined,
          body: applyTemplateVariables(body.trim(), vars),
          contextCode: `course_${courseId}`,
        });
        sent += 1;
      } catch (error) {
        logCanvasError('createConversation', error);
        throw error;
      }
    });
    if (sent === 0) return NextResponse.json({ error: 'Falha ao enviar a mensagem.' }, { status: 502 });
    return NextResponse.json({ recipientCount: sent, failedBatches: 0, failedRecipients: failed });
  }

  const batches = chunk(recipientIds, RECIPIENTS_PER_BATCH);

  let sentCount = 0;
  let failedBatches = 0;
  for (const recipients of batches) {
    try {
      await createConversation(client, {
        recipients,
        subject: subject?.trim() || undefined,
        body: body.trim(),
        contextCode: `course_${courseId}`,
      });
      sentCount += recipients.length;
    } catch (error) {
      logCanvasError('createConversation', error);
      failedBatches += 1;
    }
  }

  if (sentCount === 0) {
    return NextResponse.json({ error: 'Falha ao enviar a mensagem.' }, { status: 502 });
  }

  return NextResponse.json({ recipientCount: sentCount, failedBatches });
}
