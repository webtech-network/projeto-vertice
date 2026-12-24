import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/roles/guard';
import { addCourseFavorite, removeCourseFavorite } from '@/lib/canvasClient';
import { invalidateUserCanvasCache, updateUserCanvasCache } from '@/lib/canvasServerCache';

// Só `is_favorite` muda: corrige a lista de cursos em cache em vez de jogá-la
// fora (rebaixar todos os cursos do Canvas era a parte lenta de abrir
// Mensagens/Painel logo depois). Sem cache válido, invalida como antes.
function setFavoriteInServerCache(userId, courseId, isFavorite) {
  const updated = updateUserCanvasCache(userId, 'userCourses', (value) => ({
    ...value,
    courses: (value?.courses ?? []).map((c) =>
      String(c.id) === String(courseId) ? { ...c, is_favorite: isFavorite } : c,
    ),
  }));
  if (!updated) invalidateUserCanvasCache(userId, 'userCourses');
}

export async function POST(request, { params }) {
  const { courseId } = await params;
  if (!/^\d+$/.test(String(courseId ?? ''))) {
    return NextResponse.json({ error: 'Curso inválido.' }, { status: 400 });
  }
  const { user, canvas, error } = await requireRole(request, { action: 'viewCourses', courseId });
  if (error) return error;

  try {
    await addCourseFavorite(canvas.client, courseId);
    setFavoriteInServerCache(user.id, courseId, true);
    return NextResponse.json({ is_favorite: true });
  } catch {
    return NextResponse.json({ error: 'Falha ao favoritar o curso.' }, { status: 502 });
  }
}

export async function DELETE(request, { params }) {
  const { courseId } = await params;
  if (!/^\d+$/.test(String(courseId ?? ''))) {
    return NextResponse.json({ error: 'Curso inválido.' }, { status: 400 });
  }
  const { user, canvas, error } = await requireRole(request, { action: 'viewCourses', courseId });
  if (error) return error;

  try {
    await removeCourseFavorite(canvas.client, courseId);
    setFavoriteInServerCache(user.id, courseId, false);
    return NextResponse.json({ is_favorite: false });
  } catch {
    return NextResponse.json({ error: 'Falha ao desfavoritar o curso.' }, { status: 502 });
  }
}
