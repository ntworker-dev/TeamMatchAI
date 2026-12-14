import { useState } from 'react';
import AccountTreeOutlinedIcon from '@mui/icons-material/AccountTreeOutlined';
import CheckOutlinedIcon from '@mui/icons-material/CheckOutlined';
import CloseOutlinedIcon from '@mui/icons-material/CloseOutlined';
import ContentCopyOutlinedIcon from '@mui/icons-material/ContentCopyOutlined';
import DeleteOutlineOutlinedIcon from '@mui/icons-material/DeleteOutlineOutlined';
import {
  Box,
  Button,
  Chip,
  Divider,
  Drawer,
  IconButton,
  Paper,
  Typography,
} from '@mui/material';

import type { CandidateCardData, RoleSearchSpec } from '../types/api';
import type { TeamCompatibilityMetrics } from '../utils/teamMetrics';

interface TeamSummaryDrawerProps {
  open: boolean;
  roles: RoleSearchSpec[];
  selectedByRole: Record<string, CandidateCardData>;
  metrics: TeamCompatibilityMetrics;
  onClose: () => void;
  onRemoveRole: (roleTitle: string) => void;
  onOpenMindMap: () => void;
}

export function TeamSummaryDrawer({
  open,
  roles,
  selectedByRole,
  metrics,
  onClose,
  onRemoveRole,
  onOpenMindMap,
}: TeamSummaryDrawerProps) {
  const [copied, setCopied] = useState(false);

  const roleTitles = Array.from(
    new Set([
      ...roles.map((r) => r.role_title),
      ...Object.keys(selectedByRole),
    ])
  );
  const selectedEntries = Object.entries(selectedByRole);

  const handleCopy = async () => {
    const lines = [
      `Собранная команда (TeamMatchAI) — совместимость: ${metrics.overallScore}%`,
      '',
      ...roleTitles.map((title) => {
        const cand = selectedByRole[title];
        if (!cand) return `• ${title}: не выбран`;
        const contact =
          cand.contacts?.email || cand.contacts?.phone || cand.source_url || '—';
        const scorePart = cand.match_score !== null ? ` (${cand.match_score}%)` : '';
        return `• ${title}: ${cand.full_name} — ${cand.position}${scorePart} | Контакт: ${contact}`;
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

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      slotProps={{
        paper: {
          sx: {
            width: { xs: '100%', sm: 420 },
            bgcolor: 'background.paper',
            borderLeft: '1px solid',
            borderColor: 'divider',
          },
        },
      }}
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
        <Box
          sx={{
            px: 2.5,
            py: 2,
            borderBottom: '1px solid',
            borderColor: 'divider',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Box>
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
              Собранная команда
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Выбрано {selectedEntries.length} из {roleTitles.length || 0} ролей
              {selectedEntries.length > 0 ? ` · совместимость ${metrics.overallScore}%` : ''}
            </Typography>
          </Box>
          <IconButton size="small" onClick={onClose}>
            <CloseOutlinedIcon fontSize="small" />
          </IconButton>
        </Box>

        <Box sx={{ flex: 1, overflowY: 'auto', p: 2.5 }}>
          {roleTitles.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              Пока не выбрано ни одного кандидата. Подберите специалистов и нажмите «Выбрать в команду» на нужных карточках.
            </Typography>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {roleTitles.map((title) => {
                const cand = selectedByRole[title];
                return (
                  <Paper
                    key={title}
                    variant="outlined"
                    sx={(theme) => ({
                      p: 1.75,
                      borderRadius: '14px',
                      bgcolor: theme.palette.mode === 'dark' ? '#1E1E22' : '#F8F8FA',
                    })}
                  >
                    <Box
                      sx={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        gap: 1,
                      }}
                    >
                      <Typography
                        variant="caption"
                        sx={(theme) => ({
                          fontWeight: 600,
                          color: theme.palette.mode === 'dark' ? '#C4B5FD' : '#6B57FF',
                        })}
                      >
                        {title}
                      </Typography>
                      {cand && (
                        <IconButton
                          size="small"
                          onClick={() => onRemoveRole(title)}
                          sx={{ mt: -0.5, mr: -0.5 }}
                        >
                          <DeleteOutlineOutlinedIcon fontSize="small" />
                        </IconButton>
                      )}
                    </Box>

                    {cand ? (
                      <Box sx={{ mt: 0.75 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Typography variant="subtitle2">{cand.full_name}</Typography>
                          {cand.match_score !== null && (
                            <Chip
                              size="small"
                              label={`${cand.match_score}%`}
                              sx={{
                                height: 20,
                                fontSize: 11,
                                fontWeight: 700,
                                bgcolor: 'rgba(33, 215, 137, 0.16)',
                                color: 'success.main',
                              }}
                            />
                          )}
                        </Box>
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          sx={{ display: 'block', mt: 0.25 }}
                        >
                          {cand.position}
                          {cand.location ? ` · ${cand.location}` : ''}
                        </Typography>
                        {(cand.contacts?.email || cand.source_url) && (
                          <Typography
                            variant="caption"
                            sx={{ display: 'block', mt: 0.75, color: 'secondary.light' }}
                          >
                            {cand.contacts?.email || cand.source_url}
                          </Typography>
                        )}
                      </Box>
                    ) : (
                      <Typography
                        variant="body2"
                        color="text.secondary"
                        sx={{ mt: 0.5, fontSize: 13 }}
                      >
                        Кандидат ещё не выбран
                      </Typography>
                    )}
                  </Paper>
                );
              })}
            </Box>
          )}
        </Box>

        <Divider />
        <Box sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Button
            fullWidth
            variant="contained"
            color="secondary"
            disabled={selectedEntries.length === 0}
            onClick={() => {
              onClose();
              onOpenMindMap();
            }}
            startIcon={<AccountTreeOutlinedIcon fontSize="small" />}
          >
            Открыть Mind-Map команды
          </Button>
          <Button
            fullWidth
            variant="outlined"
            color="inherit"
            disabled={selectedEntries.length === 0}
            onClick={handleCopy}
            startIcon={
              copied ? (
                <CheckOutlinedIcon fontSize="small" />
              ) : (
                <ContentCopyOutlinedIcon fontSize="small" />
              )
            }
          >
            {copied ? 'Скопировано в буфер' : 'Скопировать состав команды'}
          </Button>
        </Box>
      </Box>
    </Drawer>
  );
}