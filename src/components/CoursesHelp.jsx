'use client';

import {
  ChevronDown,
  ChevronRight,
  ChevronUp,
  CircleCheckBig,
  CircleDashed,
  ClipboardCheck,
  ExternalLink,
  LayoutGrid,
  Layers,
  Mail,
  Map as MapIcon,
  Maximize2,
  Megaphone,
  Search,
  Star,
  X,
} from 'lucide-react';
import { useViewRole } from './ViewRoleProvider';

// Texto do (i) de /courses. Descreve só a tela da visão ativa (switch do
// Topbar), porque Professor e Aluno são telas diferentes (ADR-0034).
export default function CoursesHelp() {
  const { viewRole, canSwitchRole } = useViewRole();
  const switchText = canSwitchRole
    ? 'Você é professor em uns cursos e aluno em outros: o seletor Professor | Aluno, no topo, troca entre as duas telas.'
    : `Sua conta tem um papel só, por isso a visão fica fixa em ${viewRole === 'student' ? 'Aluno' : 'Professor'}.`;

  if (viewRole === 'student') {
    return (
      <>
        <p>Todos os seus cursos de aluno numa tela só. {switchText}</p>
        <p>
          A frase do topo conta as entregas atrasadas, as de hoje e as das próximas duas semanas dos cursos favoritos.
          "Comece por aqui" mostra as três mais urgentes. Os favoritos do Canvas ficam em cima; os outros, em "Outros
          cursos".
        </p>
        <p>
          No mapa, cada curso é uma linha: os 14 próximos dias (cada círculo é uma entrega; a cor diz a situação e o
          tamanho, quantos pontos vale), a barra de notas com a marca de 60% e o mais recente de mensagens, arquivos e
          anotações. Clique em qualquer resumo para abrir aquela seção do curso ao lado da lista. Telas estreitas
          mostram cartões em vez do mapa.
        </p>
        <h4>Ícones e botões</h4>
        <ul className="icon-legend">
          <li>
            <Search size={14} strokeWidth={1.8} aria-hidden="true" /> Buscar curso ou atividade
          </li>
          <li>
            <MapIcon size={14} strokeWidth={1.8} aria-hidden="true" /> Mapa ·{' '}
            <LayoutGrid size={14} strokeWidth={1.8} aria-hidden="true" /> Cartões
          </li>
          <li>
            <Star size={14} strokeWidth={1.8} fill="currentColor" aria-hidden="true" /> Favorito (clique para
            marcar/desmarcar)
          </li>
          <li>
            <ChevronUp size={14} strokeWidth={1.8} aria-hidden="true" />
            <ChevronDown size={14} strokeWidth={1.8} aria-hidden="true" /> Curso anterior / próximo
          </li>
          <li>
            <Maximize2 size={14} strokeWidth={1.8} aria-hidden="true" /> Ampliar o curso aberto
          </li>
          <li>
            <X size={14} strokeWidth={1.8} aria-hidden="true" /> Fechar o curso (Esc)
          </li>
        </ul>
      </>
    );
  }

  return (
    <>
      <p>Os cursos em que você é professor, tutor ou designer. {switchText}</p>
      <p>
        Por padrão só os favoritos do Canvas aparecem — use "Todos" para ver o restante. Pesquise por nome ou código,
        filtre por status de publicação e ordene clicando no cabeçalho das colunas. Clique na seta ou no nome do curso
        para abrir, sem sair da página, as abas do curso (Anotações, Atividades, Notas, Mensagens, Alunos e Arquivos).
      </p>
      <h4>Ícones e botões</h4>
      <ul className="icon-legend">
        <li>
          <ChevronRight size={14} strokeWidth={1.8} aria-hidden="true" /> Abrir o curso na própria lista
        </li>
        <li>
          <Megaphone size={14} strokeWidth={1.8} aria-hidden="true" /> Status de publicação:{' '}
          <CircleCheckBig size={14} strokeWidth={1.8} aria-hidden="true" /> publicado,{' '}
          <CircleDashed size={14} strokeWidth={1.8} aria-hidden="true" /> não publicado
        </li>
        <li>
          <Star size={14} strokeWidth={1.8} fill="currentColor" aria-hidden="true" /> Favorito (clique para
          marcar/desmarcar)
        </li>
        <li>
          <ClipboardCheck size={14} strokeWidth={1.8} aria-hidden="true" /> Pendências: entregas a corrigir
        </li>
        <li>
          <Mail size={14} strokeWidth={1.8} aria-hidden="true" /> Mensagens
        </li>
        <li>
          <Maximize2 size={14} strokeWidth={1.8} aria-hidden="true" /> Abrir página do curso
        </li>
        <li>
          <ExternalLink size={14} strokeWidth={1.8} aria-hidden="true" /> Abrir curso no Canvas
        </li>
        <li>
          <Layers size={14} strokeWidth={1.8} aria-hidden="true" /> Workspaces do curso
        </li>
      </ul>
    </>
  );
}
