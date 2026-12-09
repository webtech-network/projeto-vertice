import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/roles/guard';
import { addCourseFavorite, removeCourseFavorite } from '@/lib/canvasClient';
import { invalidateUserCanvasCache } from '@/lib/canvasServerCache';

export async function POST(request, { params }) {
  const { courseId } = await params;
  const { user, canvas, error } = await requireRole(request, { action: 'viewCourses', courseId });
  if (error) return error;

  try {
    await addCourseFavorite(canvas.client, courseId);
    invalidateUserCanvasCache(user.id, 'userCourses');
    return NextResponse.json({ is_favorite: true });
  } catch {
    return NextResponse.json({ error: 'Falha ao favoritar o curso.' }, { status: 502 });
  }
}

export async function DELETE(request, { params }) {
  const { courseId } = await params;
  const { user, canvas, error } = await requireRole(request, { action: 'viewCourses', courseId });
  if (error) return error;

  try {
    await removeCourseFavorite(canvas.client, courseId);
    invalidateUserCanvasCache(user.id, 'userCourses');
    return NextResponse.json({ is_favorite: false });
  } catch {
    return NextResponse.json({ error: 'Falha ao desfavoritar o curso.' }, { status: 502 });
  }
}
