import { useState } from 'react';
import CheckCircleOutlinedIcon from '@mui/icons-material/CheckCircleOutlined';
import EmailOutlinedIcon from '@mui/icons-material/EmailOutlined';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import LocationOnOutlinedIcon from '@mui/icons-material/LocationOnOutlined';
import OpenInNewOutlinedIcon from '@mui/icons-material/OpenInNewOutlined';
import PersonAddAlt1OutlinedIcon from '@mui/icons-material/PersonAddAlt1Outlined';
import PhoneOutlinedIcon from '@mui/icons-material/PhoneOutlined';
import WorkOutlineOutlinedIcon from '@mui/icons-material/WorkOutlineOutlined';
import {
  Box,
  Button,
  Chip,
  Collapse,
  Divider,
  Link,
  Paper,
  Typography,
} from '@mui/material';

import type { CandidateCardData } from '../types/api';

interface CandidateCardProps {
  candidate: CandidateCardData;
  selected: boolean;
  onToggleSelect: () => void;
}

export function formatYears(years: number): string {
  const abs = Math.abs(years);
  if (!Number.isInteger(abs)) return `${years} года`;
  const mod100 = abs % 100;
  const mod10 = abs % 10;
  if (mod100 >= 11 && mod100 <= 14) return `${years} лет`;
  if (mod10 === 1) return `${years} год`;
  if (mod10 >= 2 && mod10 <= 4) return `${years} года`;
  return `${years} лет`;
}

export function CandidateCard({
  candidate,
  selected,
  onToggleSelect,
}: CandidateCardProps) {
  const [expanded, setExpanded] = useState(false);

  const matchedSet = new Set(candidate.matched_skills.map((s) => s.toLowerCase()));
  const extraSkills = candidate.skills
    .filter((s) => !matchedSet.has(s.toLowerCase()))
    .slice(0, 6);

  const email = candidate.contacts?.email;
  const phone = candidate.contacts?.phone;
  const score = candidate.match_score;

  return (
    <Paper
      variant="outlined"
      sx={(theme) => {
        const isDark = theme.palette.mode === 'dark';
        return {
          p: 2.25,
          display: 'flex',
          flexDirection: 'column',
          gap: 1.5,
          height: '100%',
          minWidth: 0,
          overflow: 'hidden',
          borderRadius: '16px',
          bgcolor: isDark ? '#19191C' : '#FFFFFF',
          borderColor: selected ? 'secondary.main' : 'divider',
          borderWidth: selected ? '1.5px' : '1px',
          boxShadow: selected
            ? '0 0 0 1px rgba(127, 82, 255, 0.35), 0 12px 32px rgba(127, 82, 255, 0.16)'
            : 'none',
          animation: 'tmFadeUp 0.28s cubic-bezier(0.22, 1, 0.36, 1)',
          transition:
            'transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.22s, box-shadow 0.22s',
          '&:hover': {
            transform: 'translateY(-3px)',
            borderColor: selected
              ? 'secondary.main'
              : isDark
                ? 'rgba(255, 255, 255, 0.34)'
                : 'rgba(0, 0, 0, 0.36)',
            boxShadow: isDark
              ? '0 14px 36px rgba(0, 0, 0, 0.7)'
              : '0 10px 26px rgba(0, 0, 0, 0.08)',
          },
        };
      }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: 1.25,
          minWidth: 0,
        }}
      >
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography variant="subtitle2" noWrap title={candidate.full_name}>
            {candidate.full_name}
          </Typography>
          <Typography
            variant="caption"
            color="text.secondary"
            noWrap
            title={candidate.position}
            sx={{ display: 'block', mt: 0.25 }}
          >
            {candidate.position || 'Специалист'}
          </Typography>
        </Box>

        {score !== null && (
          <Chip
            size="small"
            label={`${score}%`}
            sx={{
              height: 24,
              fontSize: 12,
              fontWeight: 700,
              fontVariantNumeric: 'tabular-nums',
              flexShrink: 0,
              borderRadius: '8px',
              bgcolor:
                score >= 75
                  ? 'rgba(33, 215, 137, 0.15)'
                  : score >= 55
                    ? 'rgba(253, 182, 13, 0.15)'
                    : 'rgba(255, 255, 255, 0.08)',
              color:
                score >= 75
                  ? 'success.main'
                  : score >= 55
                    ? 'warning.main'
                    : 'text.secondary',
              border: '1px solid',
              borderColor:
                score >= 75
                  ? 'rgba(33, 215, 137, 0.32)'
                  : score >= 55
                    ? 'rgba(253, 182, 13, 0.32)'
                    : 'divider',
            }}
          />
        )}
      </Box>

      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          gap: 0.5,
          fontSize: 12.5,
          color: 'text.secondary',
        }}
      >
        {candidate.experience_years !== null && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap' }}>
            <WorkOutlineOutlinedIcon sx={{ fontSize: 15, flexShrink: 0 }} />
            <span>Опыт: {formatYears(candidate.experience_years)}</span>
            {candidate.work_modes.length > 0 && (
              <span>· {candidate.work_modes.join(', ')}</span>
            )}
          </Box>
        )}

        {candidate.location && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
            <LocationOnOutlinedIcon sx={{ fontSize: 15, flexShrink: 0 }} />
            <span>{candidate.location}</span>
          </Box>
        )}

        {candidate.salary && (
          <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.primary', mt: 0.25 }}>
            Ожидания: {candidate.salary}
          </Typography>
        )}
      </Box>

      {(candidate.matched_skills.length > 0 || extraSkills.length > 0) && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75, minWidth: 0 }}>
          {candidate.matched_skills.length > 0 && (
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.6, minWidth: 0 }}>
              {candidate.matched_skills.map((skill) => (
                <Chip
                  key={`m-${skill}`}
                  label={skill}
                  size="small"
                  sx={(theme) => ({
                    height: 24,
                    fontSize: 11.5,
                    bgcolor: 'rgba(127, 82, 255, 0.15)',
                    color: theme.palette.mode === 'dark' ? '#C4B5FD' : '#6B57FF',
                    border: '1px solid rgba(127, 82, 255, 0.36)',
                  })}
                />
              ))}
            </Box>
          )}

          {extraSkills.length > 0 && (
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.6, minWidth: 0 }}>
              {extraSkills.map((skill) => (
                <Chip
                  key={`s-${skill}`}
                  label={skill}
                  size="small"
                  sx={{
                    height: 23,
                    fontSize: 11,
                    bgcolor: 'action.hover',
                    color: 'text.secondary',
                    border: '1px solid transparent',
                    '&:hover': {
                      borderColor: 'divider',
                      color: 'text.primary',
                    },
                  }}
                />
              ))}
            </Box>
          )}
        </Box>
      )}

      {(candidate.about || email || phone || candidate.source_url) && (
        <Box>
          <Button
            size="small"
            color="inherit"
            onClick={() => setExpanded((prev) => !prev)}
            endIcon={
              <ExpandMoreIcon
                fontSize="small"
                sx={{
                  transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)',
                  transition: 'transform 0.18s',
                }}
              />
            }
            sx={{ px: 0.75, fontSize: 12, color: 'text.secondary' }}
          >
            {expanded ? 'Скрыть детали' : 'Подробнее и контакты'}
          </Button>

          <Collapse in={expanded}>
            <Divider sx={{ my: 1 }} />
            {candidate.about && (
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ display: 'block', lineHeight: 1.55, mb: 1 }}
              >
                {candidate.about}
              </Typography>
            )}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
              {email && (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                  <EmailOutlinedIcon sx={{ fontSize: 14, color: 'text.secondary' }} />
                  <Typography variant="caption" sx={{ wordBreak: 'break-all' }}>
                    {email}
                  </Typography>
                </Box>
              )}
              {phone && (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                  <PhoneOutlinedIcon sx={{ fontSize: 14, color: 'text.secondary' }} />
                  <Typography variant="caption">{phone}</Typography>
                </Box>
              )}
              {candidate.source_url && (
                <Link
                  href={candidate.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  underline="hover"
                  sx={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 0.5,
                    fontSize: 12,
                    color: 'secondary.light',
                  }}
                >
                  Открыть резюме на hh.ru
                  <OpenInNewOutlinedIcon sx={{ fontSize: 13 }} />
                </Link>
              )}
            </Box>
          </Collapse>
        </Box>
      )}

      <Box sx={{ mt: 'auto', pt: 0.5 }}>
        <Button
          fullWidth
          size="small"
          variant={selected ? 'contained' : 'outlined'}
          color={selected ? 'secondary' : 'inherit'}
          onClick={onToggleSelect}
          startIcon={
            selected ? (
              <CheckCircleOutlinedIcon fontSize="small" />
            ) : (
              <PersonAddAlt1OutlinedIcon fontSize="small" />
            )
          }
          sx={{ py: 0.85 }}
        >
          {selected ? 'Выбран в команду' : 'Выбрать в команду'}
        </Button>
      </Box>
    </Paper>
  );
}