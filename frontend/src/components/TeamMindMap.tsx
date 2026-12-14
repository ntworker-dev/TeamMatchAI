import { forwardRef, useEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, ReactElement, Ref } from 'react';
import ArrowBackOutlinedIcon from '@mui/icons-material/ArrowBackOutlined';
import CheckOutlinedIcon from '@mui/icons-material/CheckOutlined';
import CloseOutlinedIcon from '@mui/icons-material/CloseOutlined';
import ContentCopyOutlinedIcon from '@mui/icons-material/ContentCopyOutlined';
import DeleteOutlineOutlinedIcon from '@mui/icons-material/DeleteOutlineOutlined';
import DragIndicatorOutlinedIcon from '@mui/icons-material/DragIndicatorOutlined';
import EmailOutlinedIcon from '@mui/icons-material/EmailOutlined';
import LocationOnOutlinedIcon from '@mui/icons-material/LocationOnOutlined';
import OpenInNewOutlinedIcon from '@mui/icons-material/OpenInNewOutlined';
import PhoneOutlinedIcon from '@mui/icons-material/PhoneOutlined';
import RefreshOutlinedIcon from '@mui/icons-material/RefreshOutlined';
import SwapHorizOutlinedIcon from '@mui/icons-material/SwapHorizOutlined';
import WorkOutlineOutlinedIcon from '@mui/icons-material/WorkOutlineOutlined';
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogContent,
  DialogTitle,
  Divider,
  Grow,
  IconButton,
  Link,
  Paper,
  Tooltip,
  Typography,
} from '@mui/material';
import type { TransitionProps } from '@mui/material/transitions';
import { useTheme } from '@mui/material/styles';

import type { CandidateCardData, RoleCandidatesResult } from '../types/api';
import type { TeamCompatibilityMetrics } from '../utils/teamMetrics';
import { formatYears } from './CandidateCard';

interface TeamMindMapProps {
  selectedByRole: Record<string, CandidateCardData>;
  allRoleResults: RoleCandidatesResult[];
  metrics: TeamCompatibilityMetrics;
  onBackToCandidates: () => void;
  onRemoveRole: (roleTitle: string) => void;
  onReplaceCandidate: (roleTitle: string, candidate: CandidateCardData) => void;
}

interface Point {
  x: number;
  y: number;
}

const NODE_HALF_W = 136;
const NODE_HALF_H = 92;

const PopTransition = forwardRef(function PopTransition(
  props: TransitionProps & { children: ReactElement },
  ref: Ref<unknown>
) {
  return <Grow ref={ref} timeout={240} {...props} />;
});

function distPointToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

export function TeamMindMap({
  selectedByRole,
  allRoleResults,
  metrics,
  onBackToCandidates,
  onRemoveRole,
  onReplaceCandidate,
}: TeamMindMapProps) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  const containerRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ width: 920, height: 640 });
  const [offsets, setOffsets] = useState<Record<string, Point>>({});
  const [draggingKey, setDraggingKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [profileModal, setProfileModal] = useState<{
    roleTitle: string;
    candidate: CandidateCardData;
  } | null>(null);
  const [replaceRoleTitle, setReplaceRoleTitle] = useState<string | null>(null);

  const members = useMemo(() => Object.entries(selectedByRole), [selectedByRole]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setSize({
          width: Math.max(rect.width, 680),
          height: Math.max(rect.height, 580),
        });
      }
    };
    update();

    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const positions = useMemo(() => {
    const cx = size.width / 2;
    const cy = size.height / 2 + 12;
    const map: Record<string, Point> = {};

    const centerOff = offsets.__center__ ?? { x: 0, y: 0 };
    map.__center__ = {
      x: Math.min(Math.max(cx + centerOff.x, 130), size.width - 130),
      y: Math.min(Math.max(cy + centerOff.y, 130), size.height - 120),
    };

    const rx = Math.min(Math.max(size.width * 0.33, 210), size.width / 2 - NODE_HALF_W - 24);
    const ry = Math.min(Math.max(size.height * 0.33, 180), size.height / 2 - NODE_HALF_H - 36);

    const count = members.length;
    members.forEach(([roleTitle], idx) => {
      const startAngle = count === 2 ? Math.PI : -Math.PI / 2;
      const angle = startAngle + (2 * Math.PI * idx) / Math.max(count, 1);

      const baseX = cx + rx * Math.cos(angle);
      const baseY = cy + ry * Math.sin(angle);
      const off = offsets[roleTitle] ?? { x: 0, y: 0 };

      map[roleTitle] = {
        x: Math.min(
          Math.max(baseX + off.x, NODE_HALF_W + 18),
          size.width - NODE_HALF_W - 18
        ),
        y: Math.min(
          Math.max(baseY + off.y, NODE_HALF_H + 68),
          size.height - NODE_HALF_H - 18
        ),
      };
    });

    return map;
  }, [members, offsets, size]);

  const startDrag = (key: string) => (e: ReactPointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest('button') || target.closest('[data-clickable-name="true"]')) {
      return;
    }
    e.preventDefault();
    setDraggingKey(key);

    const startX = e.clientX;
    const startY = e.clientY;
    const prevOff = offsets[key] ?? { x: 0, y: 0 };

    const handleMove = (ev: PointerEvent) => {
      setOffsets((curr) => ({
        ...curr,
        [key]: {
          x: prevOff.x + (ev.clientX - startX),
          y: prevOff.y + (ev.clientY - startY),
        },
      }));
    };

    const handleUp = () => {
      setDraggingKey(null);
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  const handleCopy = async () => {
    const lines = [
      `Собранная команда (TeamMatchAI) — совместимость: ${metrics.overallScore}%`,
      '',
      ...members.map(([roleTitle, cand]) => {
        const contact =
          cand.contacts?.email || cand.contacts?.phone || cand.source_url || '—';
        const scorePart = cand.match_score !== null ? ` (${cand.match_score}%)` : '';
        return `• ${roleTitle}: ${cand.full_name} — ${cand.position}${scorePart} | Контакт: ${contact}`;
      }),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const center = positions.__center__;

  const visibleSynergyLinks = useMemo(() => {
    if (!center) return [];
    return metrics.synergyLinks.filter((link) => {
      const pA = positions[link.fromRole];
      const pB = positions[link.toRole];
      if (!pA || !pB) return false;
      return distPointToSegment(center, pA, pB) > 135;
    });
  }, [metrics.synergyLinks, positions, center]);

  const replaceOptions = useMemo(() => {
    if (!replaceRoleTitle) return [];
    const group = allRoleResults.find((g) => g.role_title === replaceRoleTitle);
    return group?.candidates ?? [];
  }, [replaceRoleTitle, allRoleResults]);

  const ringSize = 96;
  const ringRadius = 40;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    ringCircumference - (metrics.overallScore / 100) * ringCircumference;

  return (
    <Box
      ref={containerRef}
      sx={{
        position: 'relative',
        width: '100%',
        height: '100%',
        minHeight: 580,
        overflow: 'auto',
        userSelect: draggingKey ? 'none' : 'auto',
        bgcolor: isDark ? '#000000' : '#F4F4F6',
        backgroundImage: isDark
          ? 'radial-gradient(rgba(255, 255, 255, 0.2) 1.2px, transparent 1.2px)'
          : 'radial-gradient(rgba(0, 0, 0, 0.18) 1.2px, transparent 1.2px)',
        backgroundSize: '20px 20px',
      }}
    >
      {/* Панель управления схемой */}
      <Box
        sx={{
          position: 'sticky',
          top: 14,
          left: 0,
          zIndex: 10,
          px: 2,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 1,
          pointerEvents: 'none',
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, pointerEvents: 'auto' }}>
          <Button
            size="small"
            variant="outlined"
            color="inherit"
            startIcon={<ArrowBackOutlinedIcon fontSize="small" />}
            onClick={onBackToCandidates}
            sx={{
              bgcolor: isDark ? 'rgba(22, 22, 24, 0.92)' : 'rgba(255,255,255,0.92)',
              backdropFilter: 'blur(10px)',
              px: 1.75,
            }}
          >
            К кандидатам
          </Button>

          <Chip
            size="small"
            label="Клик по имени — подробности · карточки можно двигать"
            sx={{
              height: 28,
              fontSize: 11.5,
              borderRadius: 999,
              bgcolor: isDark ? 'rgba(22, 22, 24, 0.85)' : 'rgba(255,255,255,0.9)',
              border: '1px solid',
              borderColor: 'divider',
              color: 'text.secondary',
              display: { xs: 'none', md: 'inline-flex' },
            }}
          />
        </Box>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, pointerEvents: 'auto' }}>
          <Button
            size="small"
            variant="outlined"
            color="inherit"
            startIcon={<RefreshOutlinedIcon fontSize="small" />}
            onClick={() => setOffsets({})}
            sx={{
              bgcolor: isDark ? 'rgba(22, 22, 24, 0.92)' : 'rgba(255,255,255,0.92)',
              backdropFilter: 'blur(10px)',
              px: 1.75,
            }}
          >
            Сбросить схему
          </Button>

          <Button
            size="small"
            variant="contained"
            color="primary"
            startIcon={
              copied ? (
                <CheckOutlinedIcon fontSize="small" />
              ) : (
                <ContentCopyOutlinedIcon fontSize="small" />
              )
            }
            onClick={handleCopy}
            sx={{ px: 2 }}
          >
            {copied ? 'Скопировано' : 'Скопировать состав'}
          </Button>
        </Box>
      </Box>

      {/* Полотно Mind-Map */}
      <Box
        sx={{
          position: 'relative',
          width: size.width,
          height: size.height,
          mt: '-36px',
        }}
      >
        {/* SVG-связи */}
        <Box
          component="svg"
          width={size.width}
          height={size.height}
          sx={{
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
            zIndex: 1,
          }}
        >
          <defs>
            <linearGradient id="jbEdgeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#7F52FF" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.6" />
            </linearGradient>
          </defs>

          {visibleSynergyLinks.map((link) => {
            const pA = positions[link.fromRole];
            const pB = positions[link.toRole];
            if (!pA || !pB) return null;
            return (
              <line
                key={`${link.fromRole}-${link.toRole}`}
                x1={pA.x}
                y1={pA.y}
                x2={pB.x}
                y2={pB.y}
                stroke={isDark ? 'rgba(255, 255, 255, 0.18)' : 'rgba(0, 0, 0, 0.16)'}
                strokeWidth={1.25}
                strokeDasharray="4 6"
              />
            );
          })}

          {members.map(([roleTitle]) => {
            const target = positions[roleTitle];
            if (!target || !center) return null;

            const dx = target.x - center.x;
            const c1x = center.x + dx * 0.45;
            const c1y = center.y;
            const c2x = target.x - dx * 0.45;
            const c2y = target.y;
            const d = `M ${center.x} ${center.y} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${target.x} ${target.y}`;

            return (
              <g key={`edge-${roleTitle}`}>
                <path
                  d={d}
                  fill="none"
                  stroke={isDark ? 'rgba(127, 82, 255, 0.24)' : 'rgba(107, 87, 255, 0.2)'}
                  strokeWidth={2.5}
                />
                <path
                  d={d}
                  fill="none"
                  stroke="url(#jbEdgeGrad)"
                  strokeWidth={1.75}
                  strokeDasharray="6 10"
                  style={{ animation: 'tmDashFlow 2.2s linear infinite' }}
                />
              </g>
            );
          })}
        </Box>

        {/* Бейджи общих навыков на периметре */}
        {visibleSynergyLinks.map((link) => {
          const pA = positions[link.fromRole];
          const pB = positions[link.toRole];
          if (!pA || !pB) return null;
          const mx = (pA.x + pB.x) / 2;
          const my = (pA.y + pB.y) / 2;

          return (
            <Box
              key={`pill-${link.fromRole}-${link.toRole}`}
              sx={{
                position: 'absolute',
                left: mx,
                top: my,
                transform: 'translate(-50%, -50%)',
                zIndex: 2,
                px: 1.1,
                py: 0.3,
                borderRadius: 999,
                fontSize: 10.5,
                fontWeight: 500,
                whiteSpace: 'nowrap',
                color: isDark ? 'rgba(255,255,255,0.78)' : 'text.secondary',
                bgcolor: isDark ? '#121215' : '#FFFFFF',
                border: '1px solid',
                borderColor: 'divider',
                pointerEvents: 'none',
              }}
            >
              {link.sharedSkills.slice(0, 2).join(' · ')}
            </Box>
          );
        })}

        {/* Центральный узел совместимости */}
        {center && (
          <Paper
            onPointerDown={startDrag('__center__')}
            sx={{
              position: 'absolute',
              left: center.x,
              top: center.y,
              transform: 'translate(-50%, -50%)',
              zIndex: 4,
              width: 230,
              p: 2.25,
              borderRadius: '22px',
              cursor: draggingKey === '__center__' ? 'grabbing' : 'grab',
              textAlign: 'center',
              bgcolor: isDark ? '#161619' : '#FFFFFF',
              border: '1.5px solid',
              borderColor: 'rgba(127, 82, 255, 0.55)',
              boxShadow: isDark
                ? '0 0 46px rgba(127, 82, 255, 0.22), 0 18px 42px rgba(0, 0, 0, 0.85)'
                : '0 14px 36px rgba(107, 87, 255, 0.16)',
            }}
          >
            <Box
              sx={{
                position: 'relative',
                width: ringSize,
                height: ringSize,
                mx: 'auto',
                mb: 1,
                display: 'grid',
                placeItems: 'center',
              }}
            >
              <svg width={ringSize} height={ringSize} style={{ transform: 'rotate(-90deg)' }}>
                <circle
                  cx={ringSize / 2}
                  cy={ringSize / 2}
                  r={ringRadius}
                  fill="none"
                  stroke={isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.09)'}
                  strokeWidth={6}
                />
                <circle
                  cx={ringSize / 2}
                  cy={ringSize / 2}
                  r={ringRadius}
                  fill="none"
                  stroke={metrics.overallScore >= 75 ? '#21D789' : '#7F52FF'}
                  strokeWidth={6}
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  style={{ transition: 'stroke-dashoffset 0.6s cubic-bezier(0.22, 1, 0.36, 1)' }}
                />
              </svg>
              <Typography
                sx={{
                  position: 'absolute',
                  fontSize: 22,
                  fontWeight: 700,
                  lineHeight: 1,
                  letterSpacing: '-0.03em',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {metrics.overallScore}%
              </Typography>
            </Box>

            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
              Совместимость команды
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.25 }}>
              {metrics.selectedCount} из {metrics.totalRoles} ролей закрыто
            </Typography>

            <Box
              sx={{
                display: 'flex',
                justifyContent: 'center',
                flexWrap: 'wrap',
                gap: 0.6,
              }}
            >
              <Chip
                size="small"
                label={`Скиллы ${metrics.relevanceScore}%`}
                sx={{ height: 22, fontSize: 11, bgcolor: 'action.hover' }}
              />
              <Chip
                size="small"
                label={`Синергия ${metrics.synergyScore}%`}
                sx={{ height: 22, fontSize: 11, bgcolor: 'action.hover' }}
              />
            </Box>
          </Paper>
        )}

        {/* Карточки участников */}
        {members.map(([roleTitle, cand]) => {
          const pos = positions[roleTitle];
          if (!pos) return null;
          const isDragging = draggingKey === roleTitle;

          return (
            <Paper
              key={roleTitle}
              onPointerDown={startDrag(roleTitle)}
              sx={{
                position: 'absolute',
                left: pos.x,
                top: pos.y,
                transform: 'translate(-50%, -50%)',
                zIndex: isDragging ? 6 : 3,
                width: NODE_HALF_W * 2,
                p: 1.85,
                borderRadius: '16px',
                cursor: isDragging ? 'grabbing' : 'grab',
                bgcolor: isDark ? '#19191C' : '#FFFFFF',
                border: '1px solid',
                borderColor: isDragging
                  ? 'secondary.main'
                  : isDark
                    ? 'rgba(255, 255, 255, 0.16)'
                    : 'rgba(0, 0, 0, 0.14)',
                boxShadow: isDragging
                  ? '0 22px 46px rgba(0, 0, 0, 0.75)'
                  : isDark
                    ? '0 12px 32px rgba(0, 0, 0, 0.65)'
                    : '0 8px 22px rgba(0, 0, 0, 0.08)',
                transition: isDragging ? 'none' : 'border-color 0.2s, box-shadow 0.2s',
                '&:hover': {
                  borderColor: 'secondary.main',
                },
              }}
            >
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 0.75,
                  mb: 0.75,
                }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.4, minWidth: 0 }}>
                  <DragIndicatorOutlinedIcon
                    sx={{ fontSize: 14, color: 'text.secondary', flexShrink: 0 }}
                  />
                  <Typography
                    variant="caption"
                    noWrap
                    title={roleTitle}
                    sx={{
                      fontWeight: 600,
                      color: isDark ? '#C4B5FD' : '#6B57FF',
                      fontSize: 11,
                    }}
                  >
                    {roleTitle}
                  </Typography>
                </Box>

                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flexShrink: 0 }}>
                  {cand.match_score !== null && (
                    <Chip
                      size="small"
                      label={`${cand.match_score}%`}
                      sx={{
                        height: 20,
                        fontSize: 11,
                        fontWeight: 700,
                        fontVariantNumeric: 'tabular-nums',
                        bgcolor: 'rgba(33, 215, 137, 0.15)',
                        color: 'success.main',
                      }}
                    />
                  )}
                  <Tooltip title="Убрать из команды">
                    <IconButton
                      size="small"
                      onClick={() => onRemoveRole(roleTitle)}
                      sx={{ p: 0.35, color: 'text.secondary', '&:hover': { color: 'error.main' } }}
                    >
                      <DeleteOutlineOutlinedIcon sx={{ fontSize: 15 }} />
                    </IconButton>
                  </Tooltip>
                </Box>
              </Box>

              <Typography
                variant="subtitle2"
                noWrap
                title="Нажмите, чтобы посмотреть подробную информацию"
                data-clickable-name="true"
                onClick={() => setProfileModal({ roleTitle, candidate: cand })}
                sx={{
                  cursor: 'pointer',
                  display: 'inline-block',
                  maxWidth: '100%',
                  fontWeight: 700,
                  transition: 'color 0.15s',
                  '&:hover': {
                    color: 'secondary.light',
                    textDecoration: 'underline',
                    textUnderlineOffset: '3px',
                  },
                }}
              >
                {cand.full_name}
              </Typography>

              <Typography
                variant="caption"
                color="text.secondary"
                noWrap
                sx={{ display: 'block', mb: 1 }}
              >
                {cand.position}
                {cand.experience_years !== null ? ` · ${formatYears(cand.experience_years)}` : ''}
              </Typography>

              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mb: 1.25 }}>
                {(cand.matched_skills.length > 0 ? cand.matched_skills : cand.skills)
                  .slice(0, 3)
                  .map((skill) => (
                    <Chip
                      key={skill}
                      label={skill}
                      size="small"
                      sx={{
                        height: 20,
                        fontSize: 10.5,
                        bgcolor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)',
                        color: 'text.primary',
                      }}
                    />
                  ))}
              </Box>

              <Button
                fullWidth
                size="small"
                variant="outlined"
                color="inherit"
                startIcon={<SwapHorizOutlinedIcon sx={{ fontSize: 15 }} />}
                onClick={() => setReplaceRoleTitle(roleTitle)}
                sx={{
                  py: 0.4,
                  fontSize: 12,
                  borderColor: 'divider',
                }}
              >
                Заменить
              </Button>
            </Paper>
          );
        })}
      </Box>

      {/* Модалка: Подробная информация о специалисте */}
      <Dialog
        open={Boolean(profileModal)}
        onClose={() => setProfileModal(null)}
        slots={{ transition: PopTransition }}
        maxWidth="sm"
        fullWidth
        slotProps={{
          paper: {
            sx: {
              borderRadius: '20px',
              bgcolor: isDark ? '#161619' : '#FFFFFF',
              border: '1px solid',
              borderColor: 'divider',
              boxShadow: isDark
                ? '0 24px 64px rgba(0,0,0,0.85), 0 0 0 1px rgba(127,82,255,0.22)'
                : '0 24px 48px rgba(0,0,0,0.16)',
            },
          },
        }}
      >
        {profileModal && (
          <>
            <DialogTitle
              sx={{
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: 2,
                pb: 1.5,
              }}
            >
              <Box sx={{ minWidth: 0 }}>
                <Chip
                  size="small"
                  label={profileModal.roleTitle}
                  sx={{
                    mb: 1,
                    height: 22,
                    fontSize: 11,
                    bgcolor: 'rgba(127, 82, 255, 0.16)',
                    color: isDark ? '#C4B5FD' : '#6B57FF',
                  }}
                />
                <Typography variant="h6" sx={{ lineHeight: 1.2 }}>
                  {profileModal.candidate.full_name}
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
                  {profileModal.candidate.position}
                </Typography>
              </Box>

              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                {profileModal.candidate.match_score !== null && (
                  <Chip
                    label={`Совпадение ${profileModal.candidate.match_score}%`}
                    sx={{
                      fontWeight: 700,
                      fontVariantNumeric: 'tabular-nums',
                      bgcolor: 'rgba(33, 215, 137, 0.16)',
                      color: 'success.main',
                    }}
                  />
                )}
                <IconButton size="small" onClick={() => setProfileModal(null)}>
                  <CloseOutlinedIcon fontSize="small" />
                </IconButton>
              </Box>
            </DialogTitle>

            <Divider />

            <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2.5 }}>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, fontSize: 13.5, color: 'text.secondary' }}>
                {profileModal.candidate.experience_years !== null && (
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                    <WorkOutlineOutlinedIcon fontSize="small" />
                    <span>Опыт: {formatYears(profileModal.candidate.experience_years)}</span>
                  </Box>
                )}
                {profileModal.candidate.location && (
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                    <LocationOnOutlinedIcon fontSize="small" />
                    <span>{profileModal.candidate.location}</span>
                  </Box>
                )}
                {profileModal.candidate.work_modes.length > 0 && (
                  <Chip
                    size="small"
                    variant="outlined"
                    label={profileModal.candidate.work_modes.join(', ')}
                    sx={{ height: 24, fontSize: 12 }}
                  />
                )}
              </Box>

              {profileModal.candidate.salary && (
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  Зарплатные ожидания: {profileModal.candidate.salary}
                </Typography>
              )}

              {profileModal.candidate.about && (
                <Box
                  sx={{
                    p: 1.75,
                    borderRadius: '14px',
                    bgcolor: isDark ? '#101012' : '#F4F4F6',
                    border: '1px solid',
                    borderColor: 'divider',
                  }}
                >
                  <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary', display: 'block', mb: 0.5 }}>
                    О специалисте
                  </Typography>
                  <Typography variant="body2" sx={{ lineHeight: 1.6 }}>
                    {profileModal.candidate.about}
                  </Typography>
                </Box>
              )}

              <Box>
                <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary', display: 'block', mb: 1 }}>
                  Навыки и стек
                </Typography>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
                  {profileModal.candidate.matched_skills.map((skill) => (
                    <Chip
                      key={`pm-${skill}`}
                      size="small"
                      label={skill}
                      sx={{
                        bgcolor: 'rgba(127, 82, 255, 0.16)',
                        color: isDark ? '#C4B5FD' : '#6B57FF',
                        border: '1px solid rgba(127, 82, 255, 0.35)',
                      }}
                    />
                  ))}
                  {profileModal.candidate.skills
                    .filter(
                      (s) =>
                        !profileModal.candidate.matched_skills
                          .map((m) => m.toLowerCase())
                          .includes(s.toLowerCase())
                    )
                    .map((skill) => (
                      <Chip
                        key={`ps-${skill}`}
                        size="small"
                        label={skill}
                        sx={{ bgcolor: 'action.hover', color: 'text.secondary' }}
                      />
                    ))}
                </Box>
              </Box>

              {(profileModal.candidate.contacts?.email ||
                profileModal.candidate.contacts?.phone ||
                profileModal.candidate.source_url) && (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
                  <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary' }}>
                    Контакты
                  </Typography>
                  {profileModal.candidate.contacts?.email && (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <EmailOutlinedIcon fontSize="small" color="action" />
                      <Typography variant="body2">{profileModal.candidate.contacts.email}</Typography>
                    </Box>
                  )}
                  {profileModal.candidate.contacts?.phone && (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <PhoneOutlinedIcon fontSize="small" color="action" />
                      <Typography variant="body2">{profileModal.candidate.contacts.phone}</Typography>
                    </Box>
                  )}
                  {profileModal.candidate.source_url && (
                    <Link
                      href={profileModal.candidate.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      underline="hover"
                      sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, fontSize: 13.5, color: 'secondary.light' }}
                    >
                      Открыть резюме на hh.ru
                      <OpenInNewOutlinedIcon sx={{ fontSize: 15 }} />
                    </Link>
                  )}
                </Box>
              )}

              <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, pt: 1 }}>
                <Button
                  variant="outlined"
                  color="inherit"
                  startIcon={<SwapHorizOutlinedIcon fontSize="small" />}
                  onClick={() => {
                    const role = profileModal.roleTitle;
                    setProfileModal(null);
                    setReplaceRoleTitle(role);
                  }}
                >
                  Заменить участника
                </Button>
                <Button variant="contained" onClick={() => setProfileModal(null)}>
                  Закрыть
                </Button>
              </Box>
            </DialogContent>
          </>
        )}
      </Dialog>

      {/* Модалка: Заменить участника */}
      <Dialog
        open={Boolean(replaceRoleTitle)}
        onClose={() => setReplaceRoleTitle(null)}
        slots={{ transition: PopTransition }}
        maxWidth="sm"
        fullWidth
        slotProps={{
          paper: {
            sx: {
              borderRadius: '20px',
              bgcolor: isDark ? '#161619' : '#FFFFFF',
              border: '1px solid',
              borderColor: 'divider',
            },
          },
        }}
      >
        {replaceRoleTitle && (
          <>
            <DialogTitle
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                pb: 1.5,
              }}
            >
              <Box>
                <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                  Заменить специалиста
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Роль: {replaceRoleTitle}
                </Typography>
              </Box>
              <IconButton size="small" onClick={() => setReplaceRoleTitle(null)}>
                <CloseOutlinedIcon fontSize="small" />
              </IconButton>
            </DialogTitle>
            <Divider />
            <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 1.25, py: 2 }}>
              {replaceOptions.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                  Других кандидатов для этой роли не найдено.
                </Typography>
              ) : (
                replaceOptions.map((option) => {
                  const isCurrent = selectedByRole[replaceRoleTitle]?.id === option.id;
                  return (
                    <Paper
                      key={option.id}
                      variant="outlined"
                      onClick={() => {
                        onReplaceCandidate(replaceRoleTitle, option);
                        setReplaceRoleTitle(null);
                      }}
                      sx={{
                        p: 1.75,
                        borderRadius: '14px',
                        cursor: 'pointer',
                        bgcolor: isDark ? '#1E1E22' : '#F8F8FA',
                        borderColor: isCurrent ? 'secondary.main' : 'divider',
                        transition: 'border-color 0.16s, transform 0.16s',
                        '&:hover': {
                          borderColor: 'secondary.main',
                          transform: 'translateY(-1px)',
                        },
                      }}
                    >
                      <Box
                        sx={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 1,
                          mb: 0.5,
                        }}
                      >
                        <Box sx={{ minWidth: 0 }}>
                          <Typography variant="subtitle2" noWrap>
                            {option.full_name}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {option.position}
                            {option.experience_years !== null
                              ? ` · ${formatYears(option.experience_years)}`
                              : ''}
                            {option.location ? ` · ${option.location}` : ''}
                          </Typography>
                        </Box>

                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexShrink: 0 }}>
                          {option.match_score !== null && (
                            <Chip
                              size="small"
                              label={`${option.match_score}%`}
                              sx={{
                                height: 22,
                                fontWeight: 700,
                                bgcolor: 'rgba(33, 215, 137, 0.15)',
                                color: 'success.main',
                              }}
                            />
                          )}
                          {isCurrent && (
                            <Chip
                              size="small"
                              color="secondary"
                              label="Текущий"
                              sx={{ height: 22, fontSize: 11 }}
                            />
                          )}
                        </Box>
                      </Box>

                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 0.75 }}>
                        {(option.matched_skills.length > 0
                          ? option.matched_skills
                          : option.skills
                        )
                          .slice(0, 5)
                          .map((skill) => (
                            <Chip
                              key={skill}
                              size="small"
                              label={skill}
                              sx={{ height: 20, fontSize: 11, bgcolor: 'action.hover' }}
                            />
                          ))}
                      </Box>
                    </Paper>
                  );
                })
              )}
            </DialogContent>
          </>
        )}
      </Dialog>
    </Box>
  );
}