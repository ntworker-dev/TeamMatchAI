import AccountTreeOutlinedIcon from '@mui/icons-material/AccountTreeOutlined';
import GridViewOutlinedIcon from '@mui/icons-material/GridViewOutlined';
import SearchOffOutlinedIcon from '@mui/icons-material/SearchOffOutlined';
import TuneOutlinedIcon from '@mui/icons-material/TuneOutlined';
import {
  Alert,
  Box,
  Button,
  Chip,
  Paper,
  Skeleton,
  Typography,
} from '@mui/material';

import type { CandidateCardData, TeamSearchResponse } from '../types/api';
import type { TeamCompatibilityMetrics } from '../utils/teamMetrics';
import { CandidateCard } from './CandidateCard';
import { TeamMindMap } from './TeamMindMap';

interface CandidatesPanelProps {
  searchResult: TeamSearchResponse | null;
  searching: boolean;
  error: string | null;
  selectedByRole: Record<string, CandidateCardData>;
  teamMetrics: TeamCompatibilityMetrics;
  activeView: 'candidates' | 'mindmap';
  onChangeView: (view: 'candidates' | 'mindmap') => void;
  onToggleCandidate: (roleTitle: string, candidate: CandidateCardData) => void;
  onReplaceCandidate: (roleTitle: string, candidate: CandidateCardData) => void;
  onRemoveRole: (roleTitle: string) => void;
}

export function CandidatesPanel({
  searchResult,
  searching,
  error,
  selectedByRole,
  teamMetrics,
  activeView,
  onChangeView,
  onToggleCandidate,
  onReplaceCandidate,
  onRemoveRole,
}: CandidatesPanelProps) {
  const hasSelected = teamMetrics.selectedCount > 0;
  const allRolesSelected =
    teamMetrics.totalRoles > 0 && teamMetrics.selectedCount >= teamMetrics.totalRoles;

  return (
    <Paper
      sx={{
        height: '100%',
        minHeight: 0,
        minWidth: 0,
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        borderRadius: '18px',
        bgcolor: 'background.paper',
        border: '1px solid',
        borderColor: 'divider',
      }}
    >
      {activeView === 'mindmap' && hasSelected ? (
        <TeamMindMap
          selectedByRole={selectedByRole}
          allRoleResults={searchResult?.results ?? []}
          metrics={teamMetrics}
          onBackToCandidates={() => onChangeView('candidates')}
          onReplaceCandidate={onReplaceCandidate}
          onRemoveRole={(roleTitle) => {
            onRemoveRole(roleTitle);
            if (teamMetrics.selectedCount <= 1) {
              onChangeView('candidates');
            }
          }}
        />
      ) : (
        <Box
          sx={{
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            px: { xs: 2, md: 3 },
            py: 2.5,
          }}
        >
          {error && (
            <Alert severity="error" variant="outlined" sx={{ mb: 2, borderRadius: '12px' }}>
              {error}
            </Alert>
          )}

          {searching && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              {[1, 2].map((section) => (
                <Box key={section}>
                  <Skeleton variant="text" width={220} height={28} sx={{ mb: 1.5 }} />
                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: {
                        xs: '1fr',
                        md: 'repeat(3, minmax(0, 1fr))',
                      },
                      gap: 2,
                    }}
                  >
                    {[1, 2, 3].map((card) => (
                      <Skeleton
                        key={card}
                        variant="rounded"
                        height={250}
                        sx={{ borderRadius: '16px' }}
                      />
                    ))}
                  </Box>
                </Box>
              ))}
            </Box>
          )}

          {!searching && !searchResult && !error && (
            <Box
              sx={{
                height: '100%',
                minHeight: 380,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Paper
                variant="outlined"
                sx={(theme) => ({
                  p: 3.5,
                  maxWidth: 460,
                  borderRadius: '18px',
                  bgcolor: theme.palette.mode === 'dark' ? '#19191C' : '#F8F8FA',
                  borderColor: 'divider',
                })}
              >
                <Box
                  sx={{
                    width: 40,
                    height: 40,
                    borderRadius: '12px',
                    bgcolor: 'rgba(127, 82, 255, 0.16)',
                    color: 'secondary.main',
                    display: 'grid',
                    placeItems: 'center',
                    mb: 2,
                  }}
                >
                  <TuneOutlinedIcon fontSize="small" />
                </Box>
                <Typography variant="subtitle1" sx={{ mb: 0.75, fontWeight: 700 }}>
                  Подбор кандидатов и карта команды
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                  Здесь появятся лучшие кандидаты по каждой роли, а после выбора участников откроется интерактивный mind-map собранной команды.
                </Typography>
                <Box
                  sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 0.75,
                    fontSize: 13,
                    color: 'text.secondary',
                  }}
                >
                  <span>1. Опишите задачу и нужных специалистов в чате слева.</span>
                  <span>2. Нажмите «Подобрать кандидатов».</span>
                  <span>3. Выберите участников и нажмите «Создать команду».</span>
                </Box>
              </Paper>
            </Box>
          )}

          {!searching && searchResult && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3.5 }}>
              {/* Шапка с совместимостью и кнопкой «Создать команду» */}
              <Box
                sx={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 1.5,
                }}
              >
                <Box>
                  <Typography variant="h6">Кандидаты по ролям</Typography>
                  <Typography variant="caption" color="text.secondary">
                    Выберите по одному специалисту на каждую роль, чтобы собрать команду
                  </Typography>
                </Box>

                <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
                  {hasSelected && (
                    <Chip
                      size="small"
                      label={`Совместимость: ${teamMetrics.overallScore}%`}
                      sx={(theme) => ({
                        height: 30,
                        fontSize: 12,
                        fontWeight: 600,
                        borderRadius: 999,
                        fontVariantNumeric: 'tabular-nums',
                        bgcolor: 'rgba(127, 82, 255, 0.15)',
                        color: theme.palette.mode === 'dark' ? '#C4B5FD' : '#6B57FF',
                        border: '1px solid rgba(127, 82, 255, 0.35)',
                      })}
                    />
                  )}

                  {hasSelected && (
                    <Button
                      size="small"
                      variant={allRolesSelected ? 'contained' : 'outlined'}
                      color={allRolesSelected ? 'secondary' : 'inherit'}
                      startIcon={<AccountTreeOutlinedIcon fontSize="small" />}
                      onClick={() => onChangeView('mindmap')}
                      sx={{ px: 2 }}
                    >
                      {allRolesSelected ? 'Создать команду' : 'Карта команды'}
                    </Button>
                  )}

                  {!hasSelected && (
                    <Chip
                      size="small"
                      icon={<GridViewOutlinedIcon sx={{ fontSize: '15px !important' }} />}
                      label={`Ролей: ${searchResult.roles_count}`}
                      variant="outlined"
                      sx={{ height: 28, fontSize: 12, borderRadius: 999 }}
                    />
                  )}
                </Box>
              </Box>

              {/* Секции по ролям */}
              {searchResult.results.map((group) => {
                const chosen = selectedByRole[group.role_title];

                return (
                  <Box key={group.role_title} sx={{ minWidth: 0 }}>
                    <Box
                      sx={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 1,
                        mb: 1.5,
                      }}
                    >
                      <Box sx={{ minWidth: 0 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
                          <Typography variant="subtitle1">{group.role_title}</Typography>
                          {chosen && (
                            <Chip
                              size="small"
                              color="secondary"
                              label={`Выбран: ${chosen.full_name}`}
                              sx={{ height: 22, fontSize: 11.5, borderRadius: 999 }}
                            />
                          )}
                        </Box>
                        <Typography variant="caption" color="text.secondary">
                          {group.query_used.hh_query}
                          {group.query_used.min_experience_years !== null
                            ? ` · опыт от ${group.query_used.min_experience_years} лет`
                            : ''}
                          {group.query_used.remote ? ' · удалённо' : ''}
                        </Typography>
                      </Box>
                    </Box>

                    {group.candidates.length === 0 ? (
                      <Paper
                        variant="outlined"
                        sx={{
                          p: 2.5,
                          borderRadius: '14px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 1.5,
                          color: 'text.secondary',
                        }}
                      >
                        <SearchOffOutlinedIcon fontSize="small" />
                        <Typography variant="body2">
                          Подходящих кандидатов не найдено. Уточните или смягчите требования в чате.
                        </Typography>
                      </Paper>
                    ) : (
                      <Box
                        sx={{
                          display: 'grid',
                          gridTemplateColumns: {
                            xs: '1fr',
                            md: 'repeat(2, minmax(0, 1fr))',
                            xl: 'repeat(3, minmax(0, 1fr))',
                          },
                          gap: 2,
                        }}
                      >
                        {group.candidates.map((candidate) => (
                          <CandidateCard
                            key={`${group.role_title}-${candidate.id}`}
                            candidate={candidate}
                            selected={chosen?.id === candidate.id}
                            onToggleSelect={() =>
                              onToggleCandidate(group.role_title, candidate)
                            }
                          />
                        ))}
                      </Box>
                    )}
                  </Box>
                );
              })}
            </Box>
          )}
        </Box>
      )}
    </Paper>
  );
}