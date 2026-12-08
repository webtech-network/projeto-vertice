'use client';

import { useSyncExternalStore } from 'react';

// Curso aberto na tela, quando ele NÃO está na URL: em /courses o curso é
// expandido na própria lista (CourseBrowser → CourseWorkspaceTabs), então o
// Topbar não consegue ler o id por `useParams`. A aba do curso registra aqui o
// id enquanto estiver montada.
let activeCourseId = null;
const listeners = new Set();

function emit() {
  for (const l of listeners) l();
}

export function getActiveCourseId() {
  return activeCourseId;
}

export function setActiveCourseId(courseId) {
  const next = courseId == null ? null : String(courseId);
  if (next === activeCourseId) return;
  activeCourseId = next;
  emit();
}

// Só limpa se o curso registrado ainda for o mesmo (evita apagar o registro de
// um curso recém-aberto quando o anterior desmonta depois).
export function clearActiveCourseId(courseId) {
  if (activeCourseId === String(courseId)) setActiveCourseId(null);
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useActiveCourseId() {
  return useSyncExternalStore(
    subscribe,
    getActiveCourseId,
    () => null,
  );
}
